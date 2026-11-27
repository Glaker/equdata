import EncabezadoVista from '../EncabezadoVista';
import { useMemo, useState } from 'react';
import {
  Badge,
  Box,
  Button,
  Card,
  ColorSwatch,
  Group,
  Paper,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
  UnstyledButton,
} from '@mantine/core';
import {
  IconAlertTriangle,
  IconChevronRight,
  IconMap,
  IconPlus,
  IconSearch,
  IconTractor,
  IconUsersGroup,
} from '@tabler/icons-react';
import { coincideEnCampos, fechaArgentina } from '../../formato';
import { hexDeColor } from '../../geo';
import {
  DIAS_SIN_LABORES,
  LABEL_ACTIVIDAD,
  cabezasPorPotrero,
  cargaAnimal,
  diasDesde,
  ocupacionDelPotrero,
  textoAntiguedad,
  textoCarga,
  tropaDelPotrero,
  ultimaLaborPorPotrero,
} from '../../potrero';
import type { Caballo, Labor, Potrero } from '../../types';

interface Props {
  potreros: Potrero[];
  caballos: Caballo[];
  labores: Labor[];
  onAbrirPotrero: (potrero: Potrero) => void;
  onNuevoPotrero: () => void;
  onVerMapa: () => void;
}

type Orden = 'RECIENTE' | 'VIEJO';

/** dd/mm/aaaa. La fecha de una labor es un DATE, así que no se corre por zona. */
const formatoFecha = (iso: string): string => {
  const [anio, mes, dia] = iso.split('T')[0].split('-');
  return `${dia}/${mes}/${anio}`;
};

/**
 * La lista de potreros del campo.
 *
 * Cada potrero es una tarjeta y la tarjeta ENTERA es un solo control: tocarla
 * en cualquier punto abre su ficha. La flecha de la punta derecha es lo único
 * que lo anuncia — sin ella el click queda escondido.
 */
function VistaPotreros({
  potreros,
  caballos,
  labores,
  onAbrirPotrero,
  onNuevoPotrero,
  onVerMapa,
}: Props) {
  const [busqueda, setBusqueda] = useState('');
  const [orden, setOrden] = useState<Orden>('RECIENTE');

  // Las dos agregaciones caras, en una sola pasada cada una: recorrer la lista
  // entera una vez por tarjeta se paga en cada render de la grilla, y un campo
  // con tres campañas encima tiene cientos de labores.
  const ultimas = useMemo(() => ultimaLaborPorPotrero(labores), [labores]);
  const cabezas = useMemo(() => cabezasPorPotrero(caballos), [caballos]);

  const datos = useMemo(
    () =>
      potreros.map((potrero) => {
        const enElPotrero = tropaDelPotrero(caballos, potrero.id);
        const ultima = ultimas[potrero.id] ?? null;
        return {
          potrero,
          cabezas: cabezas[potrero.id] ?? 0,
          carga: cargaAnimal(cabezas[potrero.id] ?? 0, potrero.hectareas),
          ocupacion: ocupacionDelPotrero(enElPotrero),
          ultima,
          diasLabor: ultima ? diasDesde(ultima.fecha) : null,
        };
      }),
    [potreros, caballos, cabezas, ultimas],
  );

  const filtrados = useMemo(() => {
    // Mismo buscador que Hacienda, Agenda y Caja: por comienzo de palabra y sin
    // tildes. Se aprende una vez y sirve en toda la app.
    const coinciden = datos.filter((d) =>
      coincideEnCampos(busqueda, [d.potrero.nombre, d.potrero.cultivo_actual]),
    );
    // Ordenar por actividad es ordenar por la antigüedad de la última labor. El
    // potrero donde nunca se hizo nada cuenta como el MÁS VIEJO de todos y no
    // como el más nuevo: "sin labores nunca" es más viejo que "hace un año", no
    // más reciente que "hoy".
    return coinciden.sort((a, b) => {
      const da = a.diasLabor ?? Number.POSITIVE_INFINITY;
      const db = b.diasLabor ?? Number.POSITIVE_INFINITY;
      return orden === 'RECIENTE' ? da - db : db - da;
    });
  }, [datos, busqueda, orden]);

  const totalHectareas = datos.reduce((s, d) => s + (Number(d.potrero.hectareas) || 0), 0);
  const totalCabezas = datos.reduce((s, d) => s + d.cabezas, 0);
  const sembrados = potreros.filter((p) => p.estado === 'SEMBRADO').length;

  /* Los dos botones del encabezado, declarados UNA vez y ubicados distinto según
     el ancho. Escritos dos veces se le cambia el handler a uno y el otro queda
     viejo sin que nada avise. */
  const btnNuevo = (ancho = false) => (
    <Button fullWidth={ancho} leftSection={<IconPlus size={18} />} onClick={onNuevoPotrero}>
      Nuevo potrero
    </Button>
  );

  const btnMapa = (ancho = false) => (
    <Button
      variant="default"
      fullWidth={ancho}
      leftSection={<IconMap size={18} />}
      onClick={onVerMapa}
    >
      Ver mapa del campo
    </Button>
  );

  /**
   * Las tres cifras que se preguntan de un vistazo, arriba de todo.
   *
   * NO cambian con el buscador, misma regla que las tarjetas de conteo de
   * Hacienda: si el número grande baja al filtrar, nadie sabe cuántas hectáreas
   * tiene el campo.
   */
  const indicador = (rotulo: string, valor: string, fuerte = false) => (
    <Paper withBorder radius="md" px="xs" py={6} bg={fuerte ? 'verde.1' : 'verde.0'} style={{ minWidth: 0 }}>
      {/* Rótulo arriba y cifra abajo: así las tres entran en una fila también
          en el celular. Apiladas de a una, se comían media pantalla antes del
          primer potrero. */}
      <Stack gap={0} align="center">
        <Text size="sm" fw={600} c="verde.9">{rotulo}</Text>
        <Text fw={800} c="verde.9" style={{ fontSize: 24, lineHeight: 1.15, whiteSpace: 'nowrap' }}>{valor}</Text>
      </Stack>
    </Paper>
  );

  return (
    <Stack gap="md">
      <EncabezadoVista
        titulo="Potreros"
        cifra={potreros.length}
        colorCifra="verde.7"
        acciones={(
          <Group gap="sm" visibleFrom="sm">
            {btnMapa()}
            {btnNuevo()}
          </Group>
        )}
      />

      {/* Mobile: cada botón en su renglón y al ancho completo. Apretados contra
          el título no entran, y el alta va primero porque es la que se usa. */}
      <Stack gap="xs" hiddenFrom="sm">
        {btnNuevo(true)}
        {btnMapa(true)}
      </Stack>

      {/* El del medio va un tono más oscuro: tres tarjetas pegadas del mismo
          color se leen como un solo bloque. */}
      <SimpleGrid cols={3} spacing="xs">
        {indicador('Hectáreas', totalHectareas > 0 ? String(totalHectareas) : '—')}
        {indicador('Sembrados', `${sembrados} de ${potreros.length}`, true)}
        {indicador('Animales', String(totalCabezas))}
      </SimpleGrid>

      {/* Buscador y orden en la misma caja: son los dos controles que gobiernan
          la grilla de abajo, y encerrados se leen como un bloque en vez de dos
          cosas sueltas flotando sobre las tarjetas. */}
      <Paper withBorder radius="md" p="sm">
        <Group align="center" gap="sm" wrap="wrap">
          {/* Sin `label`: la lupa más el placeholder ya dicen qué es. El
              `aria-label` queda porque el placeholder desaparece al tipear. */}
          <TextInput
            aria-label="Buscar potrero por nombre o cultivo"
            placeholder="Buscar potrero por nombre o cultivo"
            style={{ flex: '1 1 240px' }}
            leftSection={<IconSearch size={18} />}
            value={busqueda}
            onChange={(e) => setBusqueda(e.currentTarget.value)}
          />
          <SegmentedControl
            w={{ base: '100%', sm: 'auto' }}
            aria-label="Ordenar por última labor"
            value={orden}
            onChange={(v) => setOrden(v as Orden)}
            data={[
              { value: 'RECIENTE', label: 'Más reciente' },
              { value: 'VIEJO', label: 'Menos reciente' },
            ]}
          />
        </Group>
      </Paper>

      <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="sm">
        {filtrados.map(({ potrero, cabezas: cab, carga, ocupacion, ultima, diasLabor }) => {
          const sinLabores = diasLabor == null || diasLabor > DIAS_SIN_LABORES;
          const hectareas = Number(potrero.hectareas) || 0;
          return (
            <UnstyledButton
              key={potrero.id}
              onClick={() => onAbrirPotrero(potrero)}
              style={{ display: 'block', height: '100%' }}
            >
              <Card withBorder padding="md" radius="md" h="100%">
                <Stack gap="xs" style={{ height: '100%' }}>
                  <Group justify="space-between" wrap="nowrap" align="flex-start">
                    <Group gap="xs" wrap="nowrap" style={{ minWidth: 0 }}>
                      {/* El mismo color con el que se pinta en el mapa: es lo
                          que ata la tarjeta al polígono. */}
                      <ColorSwatch
                        color={hexDeColor(potrero.color)}
                        size={16}
                        withShadow={false}
                      />
                      <Text fw={700} size="lg" truncate>{potrero.nombre}</Text>
                    </Group>
                    <IconChevronRight size={22} color="var(--mantine-color-verde-7)" />
                  </Group>

                  <Group gap="xs" wrap="wrap">
                    {potrero.estado === 'SEMBRADO' ? (
                      <Badge color="verde" variant="filled">Sembrado</Badge>
                    ) : (
                      <Badge color="gray" variant="outline">En descanso</Badge>
                    )}
                    <Badge color="gray" variant="outline">
                      {hectareas > 0 ? `${hectareas} ha` : 'Sin medir'}
                    </Badge>
                    {potrero.cultivo_actual && (
                      <Badge color="dorado" variant="light">{potrero.cultivo_actual}</Badge>
                    )}
                  </Group>

                  <Group justify="space-between" wrap="nowrap">
                    <Text size="sm" c="dimmed" fw={600}>Carga animal</Text>
                    {cab === 0 ? (
                      <Text size="sm" c="dimmed">Sin animales</Text>
                    ) : carga != null ? (
                      <Text size="lg" fw={800}>{textoCarga(carga)}</Text>
                    ) : (
                      // Sin hectáreas la división no se puede hacer, así que va
                      // el conteo crudo — que sí es cierto — y no una carga
                      // inventada.
                      <Text size="lg" fw={800}>{cab} animales</Text>
                    )}
                  </Group>
                  {cab > 0 && carga != null && (
                    <Text size="sm" c="dimmed" mt={-8}>
                      {cab} {cab === 1 ? 'animal' : 'animales'} sobre {hectareas} ha
                    </Text>
                  )}
                  {cab > 0 && carga == null && (
                    <Text size="sm" c="dimmed" mt={-8}>
                      Sin hectáreas cargadas no se puede calcular la carga
                    </Text>
                  )}

                  {/* Hace cuánto que el potrero viene pastoreado. Va con los
                      animales y no en el pie con la labor porque es un dato de
                      la hacienda, no del cultivo. Si de ninguno se puede saber
                      la fecha, la línea no aparece — nunca un cero. */}
                  {cab > 0 && ocupacion && (
                    <Group gap={6} wrap="nowrap" mt={-4}>
                      <IconUsersGroup size={16} color="var(--mantine-color-gray-6)" />
                      <Text size="sm">
                        Con animales {textoAntiguedad(ocupacion.dias)}
                        {ocupacion.dias > 1 && (
                          <Text span size="sm" c="dimmed">
                            {' '}· desde el {formatoFecha(fechaArgentina(ocupacion.desde))}
                          </Text>
                        )}
                      </Text>
                    </Group>
                  )}

                  {/* El aviso es TEXTO + color y nunca sólo color: el que no
                      distingue el naranja tiene que poder leer qué pasa. */}
                  <Paper
                    bg={sinLabores ? 'orange.0' : 'gray.0'}
                    p="xs"
                    radius="md"
                    mt="auto"
                    withBorder={sinLabores}
                    style={
                      sinLabores
                        ? { borderColor: 'var(--mantine-color-orange-4)' }
                        : undefined
                    }
                  >
                    {sinLabores ? (
                      <Group gap={6} wrap="nowrap">
                        <IconAlertTriangle size={18} color="var(--mantine-color-orange-6)" />
                        <Text size="sm" fw={700} c="orange.6">
                          {diasLabor == null
                            ? 'Nunca se registró una labor acá'
                            : `Sin labores hace ${diasLabor} días`}
                        </Text>
                      </Group>
                    ) : (
                      <Stack gap={2}>
                        <Text size="sm" c="dimmed">ÚLTIMA LABOR</Text>
                        <Text size="sm">
                          {LABEL_ACTIVIDAD[ultima!.actividad]} ·{' '}
                          {formatoFecha(ultima!.fecha)} ({textoAntiguedad(diasLabor!)})
                        </Text>
                      </Stack>
                    )}
                  </Paper>
                </Stack>
              </Card>
            </UnstyledButton>
          );
        })}

        {/* El alta, SIEMPRE la última de la grilla: es el atajo para crear
            estando ya mirando la lista, sin volver al botón del encabezado. El
            `aria-label` y el `title` son lo único que lo nombran — no sacarlos. */}
        {potreros.length > 0 && (
          <Box
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 160,
            }}
          >
            <UnstyledButton
              onClick={onNuevoPotrero}
              aria-label="Crear un potrero nuevo"
              title="Crear un potrero nuevo"
              style={{ display: 'inline-flex', borderRadius: '50%' }}
            >
              <ThemeIcon color="verde" radius="xl" size={64}>
                <IconPlus size={38} />
              </ThemeIcon>
            </UnstyledButton>
          </Box>
        )}
      </SimpleGrid>

      {/* El vacío distingue los dos casos, igual que Hacienda: "no hay
          potreros" y "ninguno coincide" son cosas distintas y la salida de cada
          una también. */}
      {potreros.length === 0 && (
        <Paper withBorder radius="md" p="lg">
          <Stack gap={4} align="center">
            <ThemeIcon variant="light" color="gray" size={54} radius="xl">
              <IconTractor size={30} />
            </ThemeIcon>
            <Text fw={700} ta="center" mt="xs">Todavía no hay potreros cargados</Text>
            <Text c="dimmed" ta="center">
              Creá el primero con <b>Nuevo potrero</b>, o dibujalo directo en el mapa.
            </Text>
            <Group mt="sm">{btnNuevo()}</Group>
          </Stack>
        </Paper>
      )}
      {potreros.length > 0 && filtrados.length === 0 && (
        <Paper withBorder radius="md" p="lg">
          <Stack gap={4} align="center">
            <ThemeIcon variant="light" color="gray" size={54} radius="xl">
              <IconSearch size={30} />
            </ThemeIcon>
            <Text fw={700} ta="center" mt="xs">Ningún potrero se llama así</Text>
            <Button mt="sm" variant="light" color="gray" onClick={() => setBusqueda('')}>
              Limpiar búsqueda
            </Button>
          </Stack>
        </Paper>
      )}
    </Stack>
  );
}

export default VistaPotreros;
