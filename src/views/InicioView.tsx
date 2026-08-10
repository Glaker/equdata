import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Badge,
  Button,
  Center,
  Group,
  Loader,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  ThemeIcon,
  Title,
} from '@mantine/core';
import dayjs from 'dayjs';
import {
  IconAlertTriangle,
  IconArrowRight,
  IconCalendarPlus,
  IconCircleCheck,
  IconHorse,
  IconPlus,
  IconStethoscope,
} from '@tabler/icons-react';
import { useAgenda } from '../hooks/useAgenda';
import { useCaballos } from '../hooks/useCaballos';
import { useActividad } from '../hooks/useActividad';
import { useSanidad } from '../hooks/useSanidad';
import ItemLista, { Lista } from '../components/ItemLista';
import { formatoARS } from '../formato';
import {
  LABEL_SANIDAD,
  animalesSinRegistro,
  calcularSanidad,
  soloVencidas,
  textoAtraso,
} from '../sanidad';
import {
  colorUrgencia,
  esCaballoActivo,
  labelUrgencia,
  textoCountdown,
  urgenciaTarea,
} from '../types';
import { NAV_ACENTO } from '../navegacion';
import type { Vista } from '../navegacion';

interface Props {
  campoId: string;
  nombreCampo: string;
  onNavegar: (v: Vista) => void;
  onNuevoAnimal: () => void;
  onNuevaTarea: () => void;
  onVerFicha: (id: string) => void;
}

/** Cuántas filas se muestran de cada bloque antes de mandar a la vista completa. */
const MAX_TAREAS = 4;
const MAX_ACTIVIDAD = 4;
const MAX_SANIDAD = 4;

function saludoSegunHora(): string {
  const hora = new Date().getHours();
  if (hora < 13) return 'Buen día';
  if (hora < 20) return 'Buenas tardes';
  return 'Buenas noches';
}

function fechaLarga(): string {
  const texto = new Date().toLocaleDateString('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/**
 * Texto secundario sobre fondo teñido.
 *
 * `c="dimmed"` (gris 6) NO se usa acá: sobre un fondo de color apenas más
 * oscuro que el blanco queda por debajo del piso de 4.5:1. Gris 7 sobre
 * cualquiera de los tintes -0 pasa cómodo.
 */
function TextoApoyo({ children }: { children: ReactNode }) {
  return <Text size="sm" c="gray.7">{children}</Text>;
}

/**
 * Bloque de estado con medallón de color. El color no es decoración: sale del
 * estado semántico (rojo/naranja = pedime algo, verde = al día, marino = no
 * sabemos), igual que colorEstado() o colorUrgencia().
 *
 * Local a esta vista hasta que una segunda pantalla necesite lo mismo.
 */
function BloqueEstado({
  color, icono: Icono, titulo, children,
}: {
  color: string;
  icono: typeof IconHorse;
  titulo: string;
  children: ReactNode;
}) {
  return (
    <Paper
      withBorder radius="md" p="md"
      style={{
        borderLeft: `4px solid var(--mantine-color-${color}-6)`,
        backgroundColor: `var(--mantine-color-${color}-0)`,
      }}
    >
      <Stack gap="sm">
        <Group gap="sm" wrap="nowrap">
          <ThemeIcon color={color} variant="light" size={44} radius="xl">
            <Icono size={26} stroke={1.8} />
          </ThemeIcon>
          <Title order={4}>{titulo}</Title>
        </Group>
        {children}
      </Stack>
    </Paper>
  );
}

/**
 * Tarjeta de resumen clickeable. Local a esta vista a propósito: hasta que
 * una segunda pantalla necesite el mismo bloque no se generaliza.
 */
function TarjetaResumen({
  titulo, valor, detalle, icono: Icono, onClick,
}: {
  titulo: string;
  valor: string;
  detalle: string;
  icono: typeof IconHorse;
  onClick: () => void;
}) {
  return (
    <Paper
      withBorder radius="md" p="md"
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); }
      }}
      style={{
        cursor: 'pointer',
        backgroundColor: 'var(--mantine-color-marino-0)',
      }}
    >
      <Group wrap="nowrap" gap="md">
        <ThemeIcon color="marino" variant="light" size={52} radius="xl">
          <Icono size={30} stroke={1.6} />
        </ThemeIcon>
        <div style={{ flex: 1, minWidth: 0 }}>
          <TextoApoyo>{titulo}</TextoApoyo>
          <Title order={2} c="marino.7">{valor}</Title>
          <TextoApoyo>{detalle}</TextoApoyo>
        </div>
        <IconArrowRight size={20} stroke={1.6} />
      </Group>
    </Paper>
  );
}

/**
 * Pantalla de Inicio. Responde una sola pregunta: "¿qué tengo que hacer hoy?".
 * Lo urgente arriba, las acciones que más se repiten a un toque, y recién
 * después el resumen del campo. No trae datos propios: compone los hooks que
 * ya alimentan Agenda, Hacienda, Caja y Actividad.
 */
function InicioView({
  campoId, nombreCampo, onNavegar, onNuevoAnimal, onNuevaTarea, onVerFicha,
}: Props) {
  const { tareas, fetchAgenda } = useAgenda();
  const { caballos, fetchCaballos } = useCaballos();
  const { items, fetchActividad } = useActividad();
  const { eventosSanidad, fetchSanidad } = useSanidad();

  // Un solo gate de carga para toda la pantalla: cuatro loaders parpadeando
  // en bloques distintos se leen como que la app está rota.
  const [listo, setListo] = useState(false);

  // No hace falta resetear `listo` al cambiar de campo: App monta esta vista
  // con key={campoId}, así que cambiar de establecimiento la remonta entera.
  useEffect(() => {
    let cancelado = false;
    void Promise.all([
      fetchAgenda(campoId),
      fetchCaballos(campoId),
      fetchActividad(campoId),
      fetchSanidad(campoId),
    ]).then(() => {
      if (!cancelado) setListo(true);
    });
    return () => { cancelado = true; };
  }, [campoId]);

  if (!listo) {
    return <Center py="xl"><Loader /></Center>;
  }

  const pendientes = tareas.filter((t) => !t.completado);
  const urgentes = pendientes
    .filter((t) => urgenciaTarea(t) !== 'futura')
    .sort((a, b) => a.fecha_programada.localeCompare(b.fecha_programada));
  const vencidas = urgentes.filter((t) => urgenciaTarea(t) === 'vencida').length;
  const masAdelante = pendientes.length - urgentes.length;

  const colorAtencion = vencidas > 0 ? 'red' : urgentes.length > 0 ? 'orange' : 'verde';

  const activos = caballos.filter(esCaballoActivo);
  const machos = activos.filter((c) => c.sexo === 'MACHO').length;
  const hembras = activos.filter((c) => c.sexo === 'HEMBRA').length;

  // Sólo sobre hacienda activa: a un animal vendido o muerto no le
  // corresponde vacuna.
  const sanidad = calcularSanidad(activos, eventosSanidad);
  const sanidadVencida = soloVencidas(sanidad);
  const sinRegistro = animalesSinRegistro(sanidad);

  // "Sanidad al día" con cero historial cargado sería mentira: ahí el estado
  // es neutro (no sabemos), no verde (está bien).
  const nadaCargado = activos.length > 0 && sinRegistro === activos.length;
  const colorSanidad = sanidadVencida.length > 0
    ? 'orange'
    : nadaCargado ? 'marino' : 'verde';
  const tituloSanidad = sanidadVencida.length > 0
    ? `${sanidadVencida.length} ${sanidadVencida.length === 1 ? 'práctica sanitaria vencida' : 'prácticas sanitarias vencidas'}`
    : nadaCargado ? 'Sin historial sanitario' : 'Sanidad al día';

  const recientes = items.slice(0, MAX_ACTIVIDAD);

  return (
    <Stack gap="lg">
      {/* Banda marino con filo dorado: ancla la vista, repite el lenguaje del
          header y del nav, y evita que la pantalla arranque en blanco.
          El gradiente va de marino 8 a 6 —los dos tonos oscuros— para que el
          blanco encima quede muy por encima del piso de 4.5:1. */}
      <Paper
        radius="md" p="lg"
        style={{
          background:
            'linear-gradient(135deg, var(--mantine-color-marino-8), var(--mantine-color-marino-6))',
          borderTop: `3px solid ${NAV_ACENTO}`,
        }}
      >
        <Title order={2} c="white">{saludoSegunHora()}</Title>
        {/* Sobre marino nunca `dimmed`: el mínimo es rgba(255,255,255,0.82). */}
        <Text size="md" style={{ color: 'rgba(255,255,255,0.82)' }}>
          {nombreCampo} · {fechaLarga()}
        </Text>
      </Paper>

      {/* Lo urgente primero: es el motivo por el que alguien abre la app. */}
      <BloqueEstado
        color={colorAtencion}
        icono={urgentes.length > 0 ? IconAlertTriangle : IconCircleCheck}
        titulo={urgentes.length === 0
          ? 'No hay tareas urgentes'
          : `${urgentes.length} ${urgentes.length === 1 ? 'tarea necesita' : 'tareas necesitan'} atención`}
      >
        <>
          {urgentes.length === 0 ? (
            // Nunca un "sin datos" genérico: si hay tareas cargadas más
            // adelante hay que decirlo, o el usuario cree que se perdieron.
            <Text size="md" c="gray.7">
              {masAdelante > 0
                ? `Tenés ${masAdelante} ${masAdelante === 1 ? 'tarea programada' : 'tareas programadas'} para más adelante.`
                : 'No tenés tareas pendientes cargadas.'}
            </Text>
          ) : (
            <>
              <Lista>
                {urgentes.slice(0, MAX_TAREAS).map((t) => {
                  const urg = urgenciaTarea(t);
                  return (
                    <ItemLista
                      key={t.id}
                      primario={t.titulo}
                      badges={
                        <Badge color={colorUrgencia[urg]} variant="light">
                          {labelUrgencia[urg]}
                        </Badge>
                      }
                      secundario={
                        `${dayjs(t.fecha_programada + 'T00:00:00').format('DD/MM/YYYY')}`
                        + ` · ${textoCountdown(t)}`
                        + (t.caballos?.nombre ? ` · ${t.caballos.nombre}` : '')
                      }
                      onClick={() => onNavegar('agenda')}
                    />
                  );
                })}
              </Lista>
              {urgentes.length > MAX_TAREAS && (
                <TextoApoyo>y {urgentes.length - MAX_TAREAS} más.</TextoApoyo>
              )}
            </>
          )}

          <Button
            variant="white"
            color="marino"
            rightSection={<IconArrowRight size={18} />}
            onClick={() => onNavegar('agenda')}
            style={{ alignSelf: 'flex-start' }}
          >
            Ver toda la agenda
          </Button>
        </>
      </BloqueEstado>

      {/* Lo que la agenda no ve: nadie cargó la tarea, pero el historial
          muestra que la práctica venció igual. Sin animales activos el
          bloque no tiene nada que decir y no se dibuja. */}
      {activos.length > 0 && (
        <BloqueEstado
          color={colorSanidad}
          icono={IconStethoscope}
          titulo={tituloSanidad}
        >
          <>
            {sanidadVencida.length > 0 && (
              <>
                <Lista>
                  {sanidadVencida.slice(0, MAX_SANIDAD).map((s) => (
                    <ItemLista
                      key={`${s.caballoId}-${s.tipo}`}
                      primario={s.caballoNombre}
                      badges={
                        <Badge color="orange" variant="light">
                          {LABEL_SANIDAD[s.tipo]}
                        </Badge>
                      }
                      secundario={
                        `Última: ${dayjs(s.ultimaFecha + 'T00:00:00').format('DD/MM/YYYY')}`
                        + ` · vencida ${textoAtraso(s.diasDesde!)}`
                      }
                      onClick={() => onVerFicha(s.caballoId)}
                    />
                  ))}
                </Lista>
                {sanidadVencida.length > MAX_SANIDAD && (
                  <TextoApoyo>y {sanidadVencida.length - MAX_SANIDAD} más.</TextoApoyo>
                )}
              </>
            )}

            {/* Nunca contar "sin registro" como "vencido": un campo que recién
                empieza no tiene historial cargado, y decirle que tiene 40
                animales vencidos sería falso. */}
            {sinRegistro > 0 && (
              <TextoApoyo>
                {sinRegistro === activos.length
                  ? 'Ningún animal tiene vacunaciones ni desparasitaciones registradas todavía.'
                  : `Además, ${sinRegistro} ${sinRegistro === 1 ? 'animal no tiene' : 'animales no tienen'}`
                    + ' ninguna práctica registrada.'}
              </TextoApoyo>
            )}
          </>
        </BloqueEstado>
      )}

      {/* Las dos altas que más se repiten, sin pasar por el menú. */}
      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
        <Button
          fullWidth size="lg"
          leftSection={<IconPlus size={22} />}
          onClick={onNuevoAnimal}
        >
          Nuevo animal
        </Button>
        {/* `light` en vez de `default`: el gris blancuzco del default se
            perdía contra el lienzo. Mismo color de marca, otro peso. */}
        <Button
          fullWidth size="lg"
          variant="light" color="marino"
          leftSection={<IconCalendarPlus size={22} />}
          onClick={onNuevaTarea}
        >
          Nueva tarea
        </Button>
      </SimpleGrid>

      {/* Una sola tarjeta: el total de tareas pendientes que vivía acá
          repetía el bloque de atención de arriba y competía con él. */}
      <TarjetaResumen
        titulo="Hacienda activa"
        valor={String(activos.length)}
        detalle={`${machos} ${machos === 1 ? 'macho' : 'machos'} · ${hembras} ${hembras === 1 ? 'hembra' : 'hembras'}`}
        icono={IconHorse}
        onClick={() => onNavegar('hacienda')}
      />

      <Stack gap="sm">
        <Group justify="space-between">
          <Title order={4}>Última actividad</Title>
          <Button
            variant="subtle"
            rightSection={<IconArrowRight size={18} />}
            onClick={() => onNavegar('actividad')}
          >
            Ver todo
          </Button>
        </Group>

        {recientes.length === 0 ? (
          <Text c="dimmed">Todavía no se registró actividad en este campo.</Text>
        ) : (
          <Lista>
            {recientes.map((i) => (
              <ItemLista
                key={i.id}
                primario={i.titulo}
                secundario={
                  dayjs(i.fecha + 'T00:00:00').format('DD/MM/YYYY')
                  + (i.detalle ? ` · ${i.detalle}` : '')
                }
                valor={i.monto != null
                  ? `${i.tipoCaja === 'EGRESO' ? '-' : ''}${formatoARS(Number(i.monto))}`
                  : undefined}
                colorValor={i.tipoCaja === 'EGRESO' ? 'red.7' : 'verde.7'}
                onClick={i.caballoId ? () => onVerFicha(i.caballoId!) : undefined}
              />
            ))}
          </Lista>
        )}
      </Stack>
    </Stack>
  );
}

export default InicioView;
