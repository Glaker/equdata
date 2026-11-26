import { useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  Center,
  Group,
  Loader,
  Paper,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
  Title,
  UnstyledButton,
} from '@mantine/core';
import {
  IconAlertTriangle,
  IconChevronRight,
  IconMapPin,
  IconPlus,
  IconSearch,
  IconTag,
} from '@tabler/icons-react';
import dayjs from 'dayjs';
import {
  DIAS_SIN_EVENTOS_LOTE,
  caballosDeLote,
  diasEntreFechas,
  ordenarPorActividad,
  ubicacionDeLote,
  ultimoEventoDeLote,
} from '../../lotes';
import type { EventoDeAnimal, OrdenLotes } from '../../lotes';
import { LABEL_EVENTO, coincideEnCampos } from '../../formato';
import { fechaCorta } from '../../ficha';
import type { Caballo, Lote, TipoEvento } from '../../types';

interface Props {
  lotes: Lote[];
  caballos: Caballo[];
  /** Los eventos del campo, para el "último evento" de cada tarjeta. */
  eventos: EventoDeAnimal[];
  loading: boolean;
  onAbrir: (id: string) => void;
  onNuevo: () => void;
}

/** "hoy" / "ayer" / "hace N días": la distancia en palabras, al lado de la fecha. */
const haceCuanto = (dias: number): string =>
  dias === 0 ? 'hoy' : dias === 1 ? 'ayer' : `hace ${dias} días`;

/**
 * La lista de lotes, en TARJETAS como en RodeoControl (pedido de Gero,
 * 26/11/2026).
 *
 * Cada tarjeta contesta las tres preguntas con las que se entra a esta
 * pantalla: cuántos animales tiene el grupo, dónde está, y hace cuánto que
 * no se lo trabaja. La tarjeta entera abre la ficha; editar y borrar viven
 * adentro de la ficha, igual que la tuerca de configuración de RodeoControl —
 * en la lista eran un menú de tres puntos pegado a una fila que entera abría
 * otra pantalla.
 *
 * Lo que NO se copia: el peso promedio (un haras no pesa los animales todas
 * las semanas, y esta app no tiene PESAJE) y el historial de lotes cerrados
 * (acá un lote no se cierra: se borra, y los animales quedan sin lote).
 */
function VistaLotesActivos({
  lotes, caballos, eventos, loading, onAbrir, onNuevo,
}: Props) {
  const [busqueda, setBusqueda] = useState('');
  const [orden, setOrden] = useState<OrdenLotes>('RECIENTE');
  const hoy = dayjs().format('YYYY-MM-DD');

  const datos = useMemo(() => lotes.map((lote) => {
    const propios = caballosDeLote(caballos, lote.id);
    const ultimo = ultimoEventoDeLote(propios, eventos);
    return {
      lote,
      nombre: lote.nombre,
      cabezas: propios.length,
      ubicacion: ubicacionDeLote(propios),
      ultimo,
      ultimaFecha: ultimo?.fecha ?? null,
      dias: ultimo ? diasEntreFechas(ultimo.fecha, hoy) : null,
    };
  }), [lotes, caballos, eventos, hoy]);

  // El buscador se comporta igual que en el resto de la app: por comienzo de
  // palabra, sin tildes ni mayúsculas.
  const visibles = ordenarPorActividad(
    datos.filter((d) => coincideEnCampos(busqueda, [d.nombre, d.lote.descripcion])),
    orden,
  );

  const botonNuevo = (ancho?: boolean) => (
    <Button
      size="md"
      leftSection={<IconPlus size={20} />}
      onClick={onNuevo}
      fullWidth={ancho}
    >
      Nuevo lote
    </Button>
  );

  return (
    <Stack gap="md">
      {/* Mismo encabezado que Hacienda: el título grande y la cantidad al lado,
          del mismo tamaño. */}
      <Group justify="space-between" align="center" wrap="wrap" gap="sm">
        <Stack gap={4}>
          <Group gap="xs" align="baseline" wrap="wrap" style={{ rowGap: 4 }}>
            <Title order={2} fz={{ base: '1.6rem', md: '2rem' }} lh={1.1}>Lotes / Grupos</Title>
            <Text fw={700} fz={{ base: '1.6rem', md: '2rem' }} lh={1.1} c="grape.7">
              {lotes.length}
            </Text>
          </Group>
          <Text size="sm" c="dimmed">
            Grupos de manejo. Un lote puede estar repartido en varios potreros.
          </Text>
        </Stack>
        <Group visibleFrom="sm">{botonNuevo()}</Group>
      </Group>
      {/* En el celular, abajo del título y a lo ancho: apretado al lado no
          entra, y es LA acción de la pantalla. */}
      <Stack hiddenFrom="sm">{botonNuevo(true)}</Stack>

      {/* Buscar y ordenar cero lotes no tiene sentido: la barra sólo aparece
          cuando hay algo que filtrar. Los dos controles van en la misma caja
          porque son los dos que gobiernan la grilla de abajo. */}
      {lotes.length > 0 && (
        <Paper withBorder radius="md" p="sm" bg="gray.0">
          <Group gap="sm" wrap="wrap" align="center">
            <TextInput
              aria-label="Buscar lote por nombre"
              placeholder="Buscar lote por nombre"
              leftSection={<IconSearch size={18} />}
              value={busqueda}
              onChange={(e) => setBusqueda(e.currentTarget.value)}
              style={{ flex: 1, minWidth: 200 }}
            />
            {/* SegmentedControl y no un Select: las dos opciones quedan a la
                vista y se cambia con un toque. En el celular baja a su propia
                línea y ocupa todo el ancho. */}
            <SegmentedControl
              aria-label="Ordenar por actividad"
              w={{ base: '100%', sm: 'auto' }}
              value={orden}
              onChange={(v) => setOrden(v as OrdenLotes)}
              data={[
                { value: 'RECIENTE', label: 'Más reciente' },
                { value: 'VIEJO', label: 'Menos reciente' },
              ]}
            />
          </Group>
        </Paper>
      )}

      {loading && lotes.length === 0 ? (
        <Center py="xl">
          <Stack align="center" gap="xs">
            <Loader />
            <Text size="sm" c="dimmed">Cargando los lotes…</Text>
          </Stack>
        </Center>
      ) : lotes.length === 0 ? (
        /* El vacío explica para qué sirve la pantalla en vez de decir "no hay
           nada": nadie llega sabiendo qué es un lote acá adentro. */
        <Paper withBorder radius="md" p="xl">
          <Stack align="center" gap="md" maw={520} mx="auto">
            <ThemeIcon size={72} radius="100%" variant="light" color="grape">
              <IconTag size={36} />
            </ThemeIcon>
            <Text fw={700} size="lg" ta="center">Todavía no creaste ningún lote</Text>
            <Button size="lg" leftSection={<IconPlus size={22} />} onClick={onNuevo}>
              Crear mi primer lote
            </Button>
            <Text c="gray.7" size="sm" ta="center">
              Un lote es un grupo de manejo —"Potrancas 2026", "Los que entran a
              doma"—. Se arma una vez y después se le registran eventos a todos
              juntos, sin ir animal por animal.
            </Text>
          </Stack>
        </Paper>
      ) : (
        <>
          <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="md">
            {visibles.map(({ lote, cabezas, ubicacion, ultimo, dias }) => {
              // Un lote sin animales no está "abandonado": todavía no se armó.
              // Avisarle que no tiene eventos hace 40 días es ruido.
              const sinActividad = cabezas > 0
                && (dias === null || dias > DIAS_SIN_EVENTOS_LOTE);
              return (
                <UnstyledButton
                  key={lote.id}
                  onClick={() => onAbrir(lote.id)}
                  style={{ display: 'block', height: '100%' }}
                  aria-label={`Abrir el lote ${lote.nombre}`}
                >
                  <Card withBorder radius="md" padding="lg" h="100%" shadow="xs">
                    <Stack gap="sm" h="100%">
                      <Group justify="space-between" wrap="nowrap" align="flex-start">
                        <Group gap="xs" wrap="nowrap" style={{ minWidth: 0 }}>
                          <IconTag size={22} color="var(--mantine-color-grape-6)" style={{ flexShrink: 0 }} />
                          <Text fw={700} size="xl" lh={1.2} style={{ overflowWrap: 'anywhere' }}>
                            {lote.nombre}
                          </Text>
                        </Group>
                        {/* La flecha anuncia que la tarjeta entera abre algo. */}
                        <IconChevronRight size={24} color="var(--mantine-color-grape-7)" style={{ flexShrink: 0 }} />
                      </Group>

                      {lote.descripcion && (
                        <Text size="sm" c="dimmed" lineClamp={2}>{lote.descripcion}</Text>
                      )}

                      {/* Potrero y cabezas comparten renglón: son dos datos
                          cortos y juntos ahorran una fila de alto. */}
                      <Group justify="space-between" wrap="nowrap" gap="xs">
                        <Group gap={6} wrap="nowrap" style={{ minWidth: 0 }}>
                          <IconMapPin size={18} color="var(--mantine-color-gray-6)" style={{ flexShrink: 0 }} />
                          <Text size="md" truncate c={ubicacion ? undefined : 'dimmed'}>
                            {cabezas === 0 ? 'Sin animales' : (ubicacion ?? 'Sin potrero asignado')}
                          </Text>
                        </Group>
                        {/* Sin pastilla en un lote vacío: "0 animales" se lee
                            como un error de carga, y el renglón ya dice "Sin
                            animales". Misma regla que "Sin registro" vs "0
                            días" en el potrero. */}
                        {cabezas > 0 && (
                          <Badge color="grape" variant="filled" size="lg" style={{ flexShrink: 0 }}>
                            {cabezas === 1 ? '1 animal' : `${cabezas} animales`}
                          </Badge>
                        )}
                      </Group>

                      {/* El último evento, abajo de todo. Fondo teñido =
                          significado: naranja sólo cuando hay que atenderlo, y
                          SIEMPRE con el texto que lo dice — nunca sólo color. */}
                      <Paper
                        mt="auto"
                        p="xs"
                        radius="md"
                        bg={sinActividad ? 'orange.0' : 'gray.0'}
                        style={sinActividad ? { border: '1px solid var(--mantine-color-orange-4)' } : undefined}
                      >
                        {cabezas === 0 ? (
                          <Text size="sm" c="gray.7">Todavía no se armó: agregale animales desde su ficha.</Text>
                        ) : sinActividad ? (
                          <Group gap={6} wrap="nowrap">
                            <IconAlertTriangle size={18} color="var(--mantine-color-orange-7)" style={{ flexShrink: 0 }} />
                            <Text size="sm" fw={700} c="orange.9">
                              {dias === null
                                ? 'Nunca se registró un evento en este lote'
                                : `Sin eventos ${haceCuanto(dias)}`}
                            </Text>
                          </Group>
                        ) : (
                          <Stack gap={0}>
                            <Text size="sm" c="gray.7">Último evento</Text>
                            <Text size="sm" fw={600}>
                              {LABEL_EVENTO[ultimo!.etiqueta as TipoEvento] ?? ultimo!.etiqueta}
                              {' · '}{fechaCorta(ultimo!.fecha)} ({haceCuanto(dias!)})
                            </Text>
                          </Stack>
                        )}
                      </Paper>
                    </Stack>
                  </Card>
                </UnstyledButton>
              );
            })}

            {/* El alta, SIEMPRE al final de la grilla: el atajo para crear
                estando ya mirando la lista. Con texto, no un "+" suelto. */}
            {busqueda.trim() === '' && (
              <UnstyledButton onClick={onNuevo} style={{ display: 'block', minHeight: 160 }}>
                <Card
                  radius="md"
                  padding="lg"
                  h="100%"
                  style={{
                    border: '2px dashed var(--mantine-color-grape-3)',
                    background: 'transparent',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Stack align="center" gap="xs">
                    <ThemeIcon color="grape" radius="xl" size={56}>
                      <IconPlus size={32} />
                    </ThemeIcon>
                    <Text fw={700} c="grape.8">Nuevo lote</Text>
                  </Stack>
                </Card>
              </UnstyledButton>
            )}
          </SimpleGrid>

          {visibles.length === 0 && (
            <Text c="dimmed" ta="center" mt="md">
              Ningún lote se llama así. Probá con otra palabra.
            </Text>
          )}
        </>
      )}
    </Stack>
  );
}

export default VistaLotesActivos;
