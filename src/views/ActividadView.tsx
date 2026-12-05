import { TituloVista } from '../components/EncabezadoVista';
import Cargando from '../components/Cargando';
import { mensajeDeError } from '../errores';
import { Fragment, useEffect, useState } from 'react';
import {
  Badge,
  Box,
  Button,
  Center,
  Collapse,
  Group,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Table,
  Text,
  TextInput,
} from '@mantine/core';
import dayjs from 'dayjs';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import {
  IconAdjustmentsHorizontal,
  IconCash,
  IconChevronRight,
  IconFileTypePdf,
  IconHorse,
  IconListDetails,
  IconSearch,
  IconStethoscope,
  IconX,
} from '@tabler/icons-react';
import { useActividad } from '../hooks/useActividad';
import type { ActividadItem } from '../hooks/useActividad';
import { useCaballos } from '../hooks/useCaballos';
import ItemLista, { Lista } from '../components/ItemLista';
import Planilla from '../components/Planilla';
import planillaCss from '../components/Planilla.module.css';
import SelectorPeriodo from '../components/SelectorPeriodo';
import { agruparPorDia, coincideActividad, textoDeCarga } from '../actividad';
import { formatoARS } from '../formato';
import { descripcionActividad } from '../informes';
import {
  enRango,
  etiquetaDePeriodo,
  periodoInicial,
  rangoDePeriodo,
  sufijoDeArchivo,
} from '../periodo';
import type { EstadoPeriodo } from '../periodo';

interface Props {
  campoId: string;
  /** Va impreso en el encabezado del informe descargable. */
  nombreCampo: string;
  /**
   * Abre la ficha del animal. Cada fila que tenga animal es clickeable: es el
   * gesto que el usuario ya aprendió en Hacienda, y una fila que no responde
   * al toque se lee como que la app se colgó.
   */
  onVerFicha: (caballoId: string) => void;
  /**
   * Dueño o administrador. El peón y el veterinario no ven la plata
   * (migración 023): sin columna de importe, sin el filtro "Caja" —que para
   * ellos siempre daría vacío— y sin montos en el PDF.
   */
  verPlata: boolean;
}

const colorCategoria: Record<'ALTA' | 'EVENTO' | 'CAJA', string> = {
  ALTA: 'verde',
  EVENTO: 'petroleo',
  CAJA: 'dorado',
};

const iconoCategoria = {
  ALTA: IconHorse,
  EVENTO: IconStethoscope,
  CAJA: IconCash,
};

/**
 * ¿Esta actividad lleva a la ficha de un animal?
 *
 * Pide el nombre además del id: un evento de un caballo borrado conserva el
 * `caballo_id` pero ya no tiene a dónde llevar, y una fila que abre una
 * pantalla vacía es peor que una que no responde.
 */
const llevaALaFicha = (i: ActividadItem): boolean =>
  i.caballoId != null && i.caballoNombre != null;

/** El importe con su signo, o null si la actividad no movió plata. */
const montoDe = (i: ActividadItem): string | null => (i.monto != null
  ? `${i.tipoCaja === 'EGRESO' ? '-' : ''}${formatoARS(Number(i.monto))}`
  : null);

const colorMontoDe = (i: ActividadItem): string =>
  (i.tipoCaja === 'EGRESO' ? 'red.6' : 'verde.7');

/**
 * El ícono de la categoría, en su color.
 *
 * `chico` es el de la tabla: el ícono pelado, sin el círculo de fondo. Un
 * medallón de 38px en cada fila estira la tabla a lo alto y la vuelve a
 * separar justamente en lo que se quería juntar. En el celular, donde cada
 * actividad es una tarjeta, el medallón sí tiene lugar y ancla la fila.
 */
function Medallon({ item, chico }: { item: ActividadItem; chico?: boolean }) {
  const color = item.categoria === 'CAJA'
    ? (item.tipoCaja === 'INGRESO' ? 'verde' : 'red')
    : colorCategoria[item.categoria];
  const Icono = iconoCategoria[item.categoria];

  if (chico) {
    return (
      <Box c={`${color}.7`} style={{ display: 'flex', flexShrink: 0 }}>
        <Icono size={18} />
      </Box>
    );
  }

  return (
    <Badge circle color={color} variant="light" style={{ width: 38, height: 38 }}>
      <Icono size={20} />
    </Badge>
  );
}

/**
 * De a cuántas actividades se muestra.
 *
 * El registro crece para siempre y se lee de arriba hacia abajo: lo que
 * interesa casi siempre es lo último, y pintar cuatro años de historial para
 * que alguien mire las tres primeras filas es la forma más rápida de que la
 * pantalla tarde en abrir con la señal del campo.
 */
const PASO = 10;

function ActividadView({ campoId, nombreCampo, onVerFicha, verPlata }: Props) {
  const { items, loading, fetchActividad } = useActividad();
  const { caballos, fetchCaballos } = useCaballos();

  // El mismo corte del AppShell: donde la app pasa a barra inferior, también
  // cambia cómo se filtra. Ver el comentario de `ListadoCaballos` sobre por qué
  // se mide en el primer render y no en un efecto.
  const enCelular = useMediaQuery('(max-width: 48em)', false, { getInitialValueInEffect: false });

  useEffect(() => {
    void fetchActividad(campoId, verPlata);
  }, [campoId, verPlata]);

  useEffect(() => {
    void fetchCaballos(campoId);
  }, [campoId]);

  // Arranca en "Todo el historial" y no en el mes actual: el registro se abre
  // para ver qué pasó últimamente, y con el mes puesto los primeros días de
  // cada mes la pantalla aparece casi vacía aunque el campo tenga años
  // cargados. Lo que acota la lista es el "Ver más" de abajo, no un filtro
  // puesto de fábrica.
  const [periodo, setPeriodo] = useState(() => periodoInicial('todas'));
  const [busqueda, setBusqueda] = useState('');
  const [filtroCategoria, setFiltroCategoria] =
    useState<ActividadItem['categoria'] | null>(null);
  const [filtroCaballoId, setFiltroCaballoId] = useState<string | null>(null);
  const [cuantas, setCuantas] = useState(PASO);
  const [filtrosAbiertos, { toggle: alternarFiltros }] = useDisclosure(false);

  const hoy = dayjs().format('YYYY-MM-DD');
  const rango = rangoDePeriodo(periodo);
  const etiquetaPeriodo = etiquetaDePeriodo(periodo);

  const filtrados = items
    .filter((i) => enRango(i.fecha, rango))
    .filter((i) => !filtroCategoria || i.categoria === filtroCategoria)
    .filter((i) => !filtroCaballoId || i.caballoId === filtroCaballoId)
    .filter((i) => coincideActividad(i, busqueda, hoy));

  const enPantalla = filtrados.slice(0, cuantas);
  const restantes = filtrados.length - enPantalla.length;
  // Se agrupa DESPUÉS de recortar: los encabezados son de lo que se está
  // viendo, no de lo que habría si se tocara "Ver más".
  const porDia = agruparPorDia(enPantalla, hoy);

  // Cualquier cambio de recorte vuelve a arrancar de las primeras diez, y por
  // eso ninguno llama al `set` pelado. Sin esto, alguien que abrió sesenta
  // actividades y después filtra por un animal se queda con el "Ver más" ya
  // gastado y no entiende por qué la lista no crece. Si aparece un filtro
  // nuevo, va con su envoltorio igual que estos cuatro.
  const cambiarPeriodo = (p: EstadoPeriodo) => { setPeriodo(p); setCuantas(PASO); };
  const cambiarBusqueda = (t: string) => { setBusqueda(t); setCuantas(PASO); };
  const cambiarCategoria = (c: ActividadItem['categoria'] | null) => {
    setFiltroCategoria(c);
    setCuantas(PASO);
  };
  const cambiarAnimal = (id: string | null) => { setFiltroCaballoId(id); setCuantas(PASO); };

  // El contador es sólo de los dos selects: el buscador está SIEMPRE a la
  // vista, con lo escrito adentro, así que no necesita que nadie le avise que
  // está puesto.
  const filtrosPuestos = (filtroCategoria ? 1 : 0) + (filtroCaballoId ? 1 : 0);
  const hayAlgoAplicado = filtrosPuestos > 0 || busqueda.trim() !== '';
  const limpiarFiltros = () => {
    cambiarCategoria(null);
    cambiarAnimal(null);
    cambiarBusqueda('');
  };

  const [generando, setGenerando] = useState(false);

  const handleDescargar = async () => {
    setGenerando(true);
    try {
      // El informe lleva TODO lo filtrado, no las diez que están pintadas: el
      // "Ver más" es cuánto se dibuja en pantalla, no un recorte de los datos.
      // Un PDF que se corta en diez filas porque nadie tocó el botón sería un
      // informe distinto según cuánto scrolleó el que lo generó.
      //
      // El import de jsPDF es dinámico: la primera vez tarda un poco más.
      const { descargarInformeActividad } = await import('../pdf');
      await descargarInformeActividad(filtrados, {
        campo: nombreCampo,
        sinPlata: !verPlata,
        sufijoArchivo: sufijoDeArchivo(periodo),
        descripcion: descripcionActividad(
          etiquetaPeriodo,
          filtroCategoria ?? 'TODOS',
          caballos.find((c) => c.id === filtroCaballoId)?.nombre ?? null,
          busqueda,
        ),
      });
    } catch (e) {
      notifications.show({
        title: 'No se pudo generar el informe',
        message: mensajeDeError(e),
        color: 'red',
      });
    } finally {
      setGenerando(false);
    }
  };

  const filtros = (
    <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm">
      {/* El nombre del filtro va DENTRO, como placeholder: la fila baja de dos
          alturas a una y los dos filtros quedan alineados con lo de arriba.
          El `aria-label` va igual porque el placeholder desaparece en cuanto se
          elige un valor — sin él, un lector de pantalla anuncia "Eventos" sin
          decir nunca de qué filtro se trata. */}
      <Select
        placeholder="Tipo"
        aria-label="Filtrar por tipo de actividad"
        clearable
        data={[
          { value: 'ALTA', label: 'Altas' },
          { value: 'EVENTO', label: 'Eventos' },
          ...(verPlata ? [{ value: 'CAJA', label: 'Caja' }] : []),
        ]}
        value={filtroCategoria}
        onChange={(v) => cambiarCategoria(v as ActividadItem['categoria'] | null)}
      />
      <Select
        placeholder="Animal"
        aria-label="Filtrar por animal"
        clearable
        // Buscable: un campo con cien animales es una lista imposible de
        // recorrer con el pulgar.
        searchable
        nothingFoundMessage="Ningún animal con ese nombre"
        data={caballos.map((c) => ({ value: c.id, label: c.nombre }))}
        value={filtroCaballoId}
        onChange={cambiarAnimal}
      />
    </SimpleGrid>
  );

  const buscador = (
    <TextInput
      // Dice QUÉ se puede escribir: un buscador que sólo dice "Buscar" no
      // avisa que también entiende una fecha o un día de la semana.
      placeholder={enCelular
        ? 'Buscar animal, actividad o fecha'
        : 'Buscar por animal, actividad, detalle o fecha'}
      aria-label="Buscar en el registro de actividad"
      leftSection={<IconSearch size={18} />}
      value={busqueda}
      onChange={(e) => cambiarBusqueda(e.currentTarget.value)}
      rightSection={busqueda !== '' ? (
        <IconX
          size={18}
          role="button"
          aria-label="Borrar búsqueda"
          style={{ cursor: 'pointer' }}
          onClick={() => cambiarBusqueda('')}
        />
      ) : undefined}
    />
  );

  return (
    <Stack gap="md">
      {/* El botón vive AFUERA de la tarjeta de filtros, arriba y contra el
          borde derecho: es la acción de la pantalla, no un control más del
          recorte. Va en rojo porque es lo que se reconoce como "PDF" — es la
          única excepción al rojo semántico de la app, que en todo lo demás
          significa "esto requiere atención". */}
      <Group gap="md" align="center" justify="space-between">
        <TituloVista titulo="Registro de Actividad" />
        {/* Mismo botón que en Caja y en Hacienda: `variant="default"`. Generar
            un informe es la misma acción en las tres pantallas, así que se ve
            igual en las tres — y el rojo, en esta app, significa "esto requiere
            atención", no "descargá esto". */}
        <Button
          variant="default"
          leftSection={<IconFileTypePdf size={18} />}
          loading={generando}
          disabled={filtrados.length === 0}
          onClick={handleDescargar}
        >
          Generar informe
        </Button>
      </Group>

      <Paper withBorder p={enCelular ? 'sm' : 'md'} radius="md">
        <Stack gap="sm">
          {/* En escritorio comparten la línea: el BUSCADOR a la izquierda, que
              es donde arranca la lectura y lo que más se usa, y el almanaque
              contra el borde derecho. El almanaque tiene ancho fijo, así que
              elegir un día no corre de lugar a lo que tiene al lado. */}
          <Group align="center" gap="sm" wrap={enCelular ? 'wrap' : 'nowrap'}>
            {!enCelular && <Box style={{ flex: 1, minWidth: 0 }}>{buscador}</Box>}
            <SelectorPeriodo
              valor={periodo}
              onChange={cambiarPeriodo}
              calendario
              opciones={['dia', 'semana', 'mes', 'todas']}
            />
          </Group>

          {/* EN CELULAR los dos selects van detrás de un botón: con el almanaque
              y el buscador arriba, empujan la primera actividad fuera de
              pantalla. El botón LLEVA EL CONTADOR, que es lo que hace tolerable
              esconderlos — un filtro activo que no se ve en ningún lado es cómo
              se termina mirando una lista recortada creyendo que es todo lo que
              pasó. */}
          {enCelular ? (
            <>
              {buscador}
              <Button
                variant={filtrosPuestos > 0 ? 'light' : 'default'}
                leftSection={<IconAdjustmentsHorizontal size={18} />}
                onClick={alternarFiltros}
                aria-expanded={filtrosAbiertos}
                px="sm"
              >
                <Group gap={6} wrap="nowrap">
                  <span>Filtros</span>
                  {filtrosPuestos > 0 && (
                    <Badge size="sm" circle variant="filled">{filtrosPuestos}</Badge>
                  )}
                </Group>
              </Button>
              <Collapse in={filtrosAbiertos}>{filtros}</Collapse>
            </>
          ) : (
            filtros
          )}

          {hayAlgoAplicado && (
            <Group justify="flex-end">
              <Button variant="subtle" onClick={limpiarFiltros}>Limpiar filtros</Button>
            </Group>
          )}
        </Stack>
      </Paper>

      {loading ? (
        <Cargando que="la actividad" />
      ) : filtrados.length === 0 ? (
        <Center py="xl">
          <Stack align="center" gap="xs">
            {/* "No pasó nada en este período" y "ninguna coincide con lo que
                buscaste" no son lo mismo: con el primer mensaje, alguien con un
                filtro puesto cree que el mes quedó vacío. */}
            <Text c="dimmed" ta="center">
              {hayAlgoAplicado
                ? 'Ninguna actividad coincide con la búsqueda.'
                : periodo.tipo === 'todas'
                  ? 'Todavía no hay actividad registrada en este campo.'
                  : `Sin actividad en ${etiquetaPeriodo.toLowerCase()}.`}
            </Text>
            {hayAlgoAplicado && (
              <Button variant="light" onClick={limpiarFiltros}>Limpiar filtros</Button>
            )}
          </Stack>
        </Center>
      ) : (
        <>
          {enCelular ? (
            // EN CELULAR sigue siendo una LISTA, una tarjeta por día: cinco
            // columnas en 360px dejan quince caracteres cada una y el detalle
            // —que es justamente lo que se viene a leer— queda cortado en la
            // primera palabra. Una tabla que se scrollea de costado con el
            // pulgar es peor que no tener la tabla.
            porDia.map((grupo) => (
              <Paper key={grupo.fecha} withBorder radius="md" p="sm">
                <Text fw={700} size="sm" c="dimmed" mb="xs">{grupo.etiqueta}</Text>
                <Lista plana>
                  {grupo.items.map((i) => (
                    <ItemLista
                      key={i.id}
                      plano
                      primario={i.titulo}
                      izquierda={<Medallon item={i} />}
                      secundario={i.detalle
                        ? <Text size="sm" c="gray.7">{i.detalle}</Text>
                        : undefined}
                      terciario={textoDeCarga(i.fecha, i.registradoEn)}
                      valor={montoDe(i) ?? undefined}
                      colorValor={colorMontoDe(i)}
                      onClick={llevaALaFicha(i) ? () => onVerFicha(i.caballoId!) : undefined}
                      fin={llevaALaFicha(i)
                        ? <IconChevronRight size={18} style={{ color: 'var(--mantine-color-dimmed)' }} />
                        : undefined}
                    />
                  ))}
                </Lista>
              </Paper>
            ))
          ) : (
            /* EN ESCRITORIO es una TABLA de verdad, con las celdas separadas
               por líneas: es lo que pidió Augusto y es lo que corresponde a
               este contenido —filas todas iguales, cuatro datos por fila, que
               se recorren de arriba abajo—. Los encabezados van UNA vez arriba
               de todo y el día entra como una banda que cruza la tabla, así no
               hay que repetir la cabecera por cada día.

               Es la excepción a "ItemLista es la única forma de listar": acá
               no se listan entidades, se lee una planilla. */
            <Planilla
              titulo={etiquetaPeriodo}
              subtitulo={`${filtrados.length} ${filtrados.length === 1 ? 'actividad' : 'actividades'} · agrupadas por día`}
              icono={<IconListDetails size={20} />}
              /* Por debajo de este ancho las columnas se aplastan y el detalle
                 deja de entrar: antes de eso, la planilla se scrollea de costado
                 DENTRO de su tarjeta y la página nunca se mueve. */
              minWidth={720}
              layout="fixed"
              /* La paridad la marca la vista fila por fila: la banda del día
                 es una fila más para el CSS y contándola el alternado se
                 descoloca justo después de cada encabezado de día. */
              alternadoManual
            >
              <Table.Thead>
                <Table.Tr>
                  <Table.Th w="28%">Actividad</Table.Th>
                  <Table.Th>Detalle</Table.Th>
                  <Table.Th w="17%">Cargado</Table.Th>
                  {verPlata && <Table.Th w="16%" ta="right">Importe</Table.Th>}
                  <Table.Th w={44} aria-label="Ir a la ficha" />
                </Table.Tr>
              </Table.Thead>

              <Table.Tbody>
                {porDia.map((grupo) => (
                  <Fragment key={grupo.fecha}>
                    {/* La banda del día cruza las cinco columnas: separa sin
                        agregar una caja ni repetir la fecha en cada fila. */}
                    <Table.Tr className={planillaCss.banda}>
                      <Table.Td colSpan={verPlata ? 5 : 4}>
                        <Text fw={700} size="sm" c="petroleo.8">{grupo.etiqueta}</Text>
                      </Table.Td>
                    </Table.Tr>

                    {grupo.items.map((i, idx) => {
                      const monto = montoDe(i);
                      const vaALaFicha = llevaALaFicha(i);
                      return (
                        <Table.Tr
                          key={i.id}
                          data-par={idx % 2 === 1}
                          data-clickeable={vaALaFicha || undefined}
                          onClick={vaALaFicha ? () => onVerFicha(i.caballoId!) : undefined}
                        >
                          <Table.Td>
                            <Group gap="xs" wrap="nowrap">
                              <Medallon item={i} chico />
                              <Text fw={600} size="sm" truncate>{i.titulo}</Text>
                            </Group>
                          </Table.Td>
                          {/* El detalle es CONTENIDO y va en gris 7; la hora de
                              carga es un metadato y va en `dimmed`. Los dos en
                              el mismo gris se leían como una sola cosa partida
                              al medio. */}
                          <Table.Td>
                            <Text size="sm" c="gray.7" truncate>{i.detalle ?? ''}</Text>
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm" c="dimmed" truncate>
                              {textoDeCarga(i.fecha, i.registradoEn)}
                            </Text>
                          </Table.Td>
                          {verPlata && (
                            <Table.Td ta="right">
                              <Text fw={700} size="sm" c={monto ? colorMontoDe(i) : undefined}>
                                {monto ?? ''}
                              </Text>
                            </Table.Td>
                          )}
                          <Table.Td>
                            {/* La flecha marca cuáles filas llevan a algún lado:
                                sin ella, un movimiento de caja cargado a mano
                                —que no tiene animal— parece roto cuando no
                                responde al click. */}
                            {vaALaFicha && (
                              <IconChevronRight
                                size={18}
                                style={{ color: 'var(--mantine-color-dimmed)', display: 'block' }}
                              />
                            )}
                          </Table.Td>
                        </Table.Tr>
                      );
                    })}
                  </Fragment>
                ))}
              </Table.Tbody>
            </Planilla>
          )}

          {/* Cuánto se está viendo, SIEMPRE que haya más de una tanda: sin ese
              número, una lista cortada en diez se lee como todo lo que hay.
              Los botones van al final, que es donde termina de leer el que
              quiere seguir. */}
          {filtrados.length > PASO && (
            <Stack align="center" gap="xs" pt="xs">
              <Text size="sm" c="dimmed">
                Mostrando {enPantalla.length} de {filtrados.length} actividades
              </Text>
              {restantes > 0 && (
                <Group gap="sm" justify="center" w={enCelular ? '100%' : undefined}>
                  <Button
                    variant="default"
                    style={enCelular ? { flex: 1 } : undefined}
                    onClick={() => setCuantas((c) => c + PASO)}
                  >
                    Ver {Math.min(PASO, restantes)} más
                  </Button>
                  {/* El de al lado evita los seis toques que hacen falta para
                      llegar al final de un año de historial. Dice cuántas son
                      antes de abrirlas: en un campo cargado pueden ser cientos
                      y el que toca tiene que saber qué está pidiendo. */}
                  <Button
                    variant="light"
                    style={enCelular ? { flex: 1 } : undefined}
                    onClick={() => setCuantas(filtrados.length)}
                  >
                    Ver todas ({filtrados.length})
                  </Button>
                </Group>
              )}
            </Stack>
          )}
        </>
      )}
    </Stack>
  );
}

export default ActividadView;
