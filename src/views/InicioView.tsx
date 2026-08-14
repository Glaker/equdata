import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Badge,
  Button,
  Center,
  Collapse,
  Group,
  Loader,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  ThemeIcon,
  Title,
  UnstyledButton,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import dayjs from 'dayjs';
import {
  IconAlertTriangle,
  IconArrowRight,
  IconCalendarPlus,
  IconChevronDown,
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
  /**
   * Nombre de pila, si ya lo cargó en Mi cuenta. Null hasta entonces: acá NO
   * se cae al email como en el resto de la app — "Buen día,
   * tomas@ejemplo.com" se lee peor que un "Buen día" a secas.
   */
  nombreUsuario: string | null;
  onNavegar: (v: Vista) => void;
  onNuevoAnimal: () => void;
  onNuevaTarea: () => void;
  onVerFicha: (id: string) => void;
}

/**
 * Cuántas filas se muestran de cada bloque antes de mandar a la vista completa.
 * Las que se ven son SIEMPRE las peores (ambas listas vienen ordenadas por
 * urgencia), así que el corte nunca esconde algo más grave que lo mostrado.
 */
const MAX_TAREAS = 3;
const MAX_ACTIVIDAD = 4;
const MAX_SANIDAD = 3;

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
 * Bloque de estado con medallón de color, plegable.
 *
 * El color no es decoración: sale del estado semántico (rojo/naranja = pedime
 * algo, verde = al día, marino = no sabemos), igual que colorEstado() o
 * colorUrgencia().
 *
 * ARRANCA PLEGADO a propósito. Con ocho tareas y diez prácticas vencidas, los
 * dos bloques desplegados medían ~840px en un celular: más de una pantalla
 * entera sólo para las alertas, y había que scrollear dos pantallas y media
 * para llegar a la actividad. Plegados, el dashboard entra casi completo.
 *
 * El costo está asumido: por defecto se ve CUÁNTAS cosas hay pero no cuáles,
 * y ver el detalle cuesta un toque. El titular con el número es lo que decide
 * si vale la pena abrirlo.
 *
 * Cuando no hay nada que mostrar (ninguna tarea urgente, sanidad al día) el
 * bloque NO se pliega: no tiene sentido ofrecer un desplegable que se abre
 * para no mostrar nada.
 */
function BloqueEstado({
  color, icono: Icono, titulo, plegable = true, children,
}: {
  color: string;
  icono: typeof IconHorse;
  titulo: string;
  /** En false queda siempre abierto y sin control. */
  plegable?: boolean;
  children: ReactNode;
}) {
  const [abierto, { toggle }] = useDisclosure(false);
  const desplegado = !plegable || abierto;

  const encabezado = (
    <Group gap="sm" wrap="nowrap" style={{ minHeight: 44 }}>
      <ThemeIcon color={color} variant="light" size={44} radius="xl">
        <Icono size={26} stroke={1.8} />
      </ThemeIcon>
      <Title order={4} style={{ flex: 1, minWidth: 0 }}>{titulo}</Title>
      {plegable && (
        <IconChevronDown
          size={22}
          stroke={2}
          aria-hidden
          style={{
            flexShrink: 0,
            transition: 'transform 150ms ease',
            transform: abierto ? 'rotate(180deg)' : undefined,
          }}
        />
      )}
    </Group>
  );

  return (
    <Paper
      withBorder radius="md" p="md"
      style={{
        borderLeft: `4px solid var(--mantine-color-${color}-6)`,
        backgroundColor: `var(--mantine-color-${color}-0)`,
      }}
    >
      {/*
        Sin gap cuando está plegado. El Collapse cerrado mide 0, pero el gap
        del Stack se aplicaba igual: eran 12px de aire debajo del encabezado
        separándolo de nada. Sacarlo baja el bloque cerrado de 88 a 76px sin
        tocar ni el padding ni el alto de la fila —los 44px del encabezado son
        el mínimo de área de toque y ahí no se recorta.
      */}
      <Stack gap={desplegado ? 'sm' : 0}>
        {plegable ? (
          // Todo el encabezado es el área de toque, no sólo la flecha: con
          // guantes o con la vista cansada, apuntarle a un ícono de 22px es
          // pedir demasiado.
          <UnstyledButton
            onClick={toggle}
            aria-expanded={abierto}
            style={{ width: '100%' }}
          >
            {encabezado}
          </UnstyledButton>
        ) : encabezado}

        <Collapse in={desplegado}>
          <Stack gap="sm">{children}</Stack>
        </Collapse>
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
  campoId, nombreCampo, nombreUsuario, onNavegar, onNuevoAnimal, onNuevaTarea, onVerFicha,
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
  /**
   * Texto de apoyo del bloque de sanidad.
   *
   * SIEMPRE tiene que haber uno cuando el bloque no muestra lista: una tarjeta
   * con un título y nada debajo se lee como que la carga falló. Ese era el
   * caso que faltaba — sin vencidas y con todos los animales con algún
   * registro, no se cumplía ninguna condición y el bloque quedaba vacío.
   *
   * El "Además" sólo aparece cuando hay una lista arriba a la que referirse.
   */
  const apoyoSanidad = (() => {
    const sinRegistroEnPalabras = sinRegistro === 1
      ? '1 animal no tiene ninguna práctica registrada'
      : `${sinRegistro} animales no tienen ninguna práctica registrada`;

    if (nadaCargado) {
      return 'Ningún animal tiene vacunaciones ni desparasitaciones registradas todavía.';
    }
    if (sanidadVencida.length > 0) {
      // Con la lista arriba, el texto sólo suma si hay algo más que decir.
      return sinRegistro > 0 ? `Además, ${sinRegistroEnPalabras}.` : null;
    }
    if (sinRegistro > 0) {
      return `${sinRegistroEnPalabras}. El resto está al día.`;
    }
    return 'Todos los animales activos tienen su vacunación y desparasitación al día.';
  })();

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
        <Title order={2} c="white">
          {saludoSegunHora()}{nombreUsuario ? `, ${nombreUsuario}` : ''}
        </Title>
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
        // Sin tareas urgentes adentro sólo hay una línea de texto tranquilizadora:
        // esconderla detrás de un toque no ahorra nada y deja al usuario sin
        // saber si la app cargó bien.
        plegable={urgentes.length > 0}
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
          // Igual que arriba: con la sanidad al día el contenido es una línea
          // sola, y con "sin historial" ni siquiera eso.
          plegable={sanidadVencida.length > 0}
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
                animales vencidos sería falso. El texto se arma arriba, en
                apoyoSanidad, para que ningún estado quede sin mensaje. */}
            {apoyoSanidad && <TextoApoyo>{apoyoSanidad}</TextoApoyo>}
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
