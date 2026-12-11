import EncabezadoVista from '../components/EncabezadoVista';
import { useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Grid,
  Group,
  Paper,
  Stack,
  Tabs,
  Text,
} from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconClipboardPlus, IconHorse, IconX } from '@tabler/icons-react';
import { useCaballos } from '../hooks/useCaballos';
import { useEventos } from '../hooks/useEventos';
import { usePotreros } from '../hooks/usePotreros';
import ListadoCaballos from '../components/ListadoCaballos';
import PanelActividad from '../components/Masivos/PanelActividad';
import {
  CRITERIOS_VACIOS,
  ORDEN_POR_DEFECTO,
  filtrarCaballos,
  ordenarCaballos,
} from '../busqueda';
import type { CriteriosBusqueda, Orden } from '../busqueda';
import { esCaballoActivo } from '../types';
import { ALTO_HEADER } from '../navegacion';

/**
 * El corte entre las DOS COLUMNAS y las dos pestañas.
 *
 * No es el `48em` del AppShell: a 900px el sidebar ya se comió 300px y las dos
 * columnas quedan en ~290px cada una, que es menos de lo que necesita la fila
 * de un animal. Es el mismo `62em` con el que Inicio decide si el panel de
 * tareas arranca plegado, y por el mismo motivo — ahí es donde deja de haber
 * ancho para dos cosas al lado de la otra.
 */
const DOS_COLUMNAS = '(min-width: 62em)';

interface Props {
  campoId: string;
  /**
   * Los animales que vienen marcados de otra pantalla (Hacienda o Lotes).
   *
   * Es la selección INICIAL y no la selección: una vez adentro, Masivos es
   * dueño de lo que está marcado y se puede corregir sin volver. Llega por
   * `key` desde App, así que traer un grupo nuevo remonta la vista y pisa lo
   * que hubiera — que es lo que uno espera de "llevar estos a Masivos".
   */
  seleccionInicial?: string[];
  onVerFicha: (id: string) => void;
}

/**
 * Masivos: registrarle el MISMO evento a muchos animales de una sola vez.
 *
 * El orden de la pantalla es **animales primero, actividad después**, igual que
 * en RodeoControl: es el orden real del corral, y además es el único que deja
 * calcular en vivo lo que depende de la cantidad (el reparto del costo, los
 * descartes). Con la actividad arriba había que completarla, bajar a marcar y
 * volver a subir.
 *
 * La lista es `ListadoCaballos`, el MISMO componente de Hacienda y de Bajas, en
 * modo selección. No hay una segunda implementación del listado ni de los
 * filtros: con dos, el mismo animal se buscaría distinto según la pantalla.
 */
function MasivosView({ campoId, seleccionInicial, onVerFicha }: Props) {
  const { caballos, loading, fetchCaballos } = useCaballos();
  const { registrarEventoMasivo } = useEventos();
  // Sólo para el destino de un MOVIMIENTO en lote.
  const { potreros, fetchPotreros } = usePotreros();

  const dosColumnas = useMediaQuery(DOS_COLUMNAS, true, {
    getInitialValueInEffect: false,
  });

  const [criterios, setCriterios] = useState<CriteriosBusqueda>(CRITERIOS_VACIOS);
  const [orden, setOrden] = useState<Orden>(ORDEN_POR_DEFECTO);
  const [seleccion, setSeleccion] = useState<string[]>(seleccionInicial ?? []);
  const [tab, setTab] = useState<string | null>('animales');

  useEffect(() => {
    void fetchCaballos(campoId);
    void fetchPotreros(campoId);
  }, [campoId]);

  // Sólo la hacienda activa: registrarle una vacunación a un animal vendido no
  // significa nada, y tenerlo en la lista es una forma de marcarlo sin querer.
  const activos = caballos.filter(esCaballoActivo);
  const visibles = ordenarCaballos(filtrarCaballos(activos, criterios, []), orden);

  /*
    A diferencia de Hacienda, cambiar el filtro NO vacía la selección.

    Allá la selección se arma y se usa en la misma pantalla, y lo marcado tiene
    que ser siempre un subconjunto de lo que se ve. Acá el grupo se arma A
    PROPÓSITO cruzando filtros —las potrancas del Norte más los padrillos del
    Sur— y vaciarlo al cambiar de filtro haría imposible el caso que esta
    pantalla existe para resolver. Lo que reemplaza a esa garantía es el botón
    "Ver sólo los marcados": con él, una selección que quedó escondida atrás de
    un filtro siempre se puede volver a mirar entera antes de confirmar.
  */
  const [soloMarcados, setSoloMarcados] = useState(false);
  const listados = soloMarcados
    ? activos.filter((c) => seleccion.includes(c.id))
    : visibles;

  const alternarSeleccion = (id: string) =>
    setSeleccion((previos) => (previos.includes(id)
      ? previos.filter((otro) => otro !== id)
      : [...previos, id]));

  // La UNIÓN con lo que ya había, no un reemplazo: es lo que permite marcar las
  // potrancas, cambiar el filtro y sumar los padrillos sin perder las primeras.
  const marcarLosDeLaLista = () =>
    setSeleccion((previos) => [...new Set([...previos, ...listados.map((c) => c.id)])]);

  const seleccionados = activos.filter((c) => seleccion.includes(c.id));

  const registrado = (resumen: string) => {
    notifications.show({ title: 'Evento registrado', message: resumen, color: 'verde' });
    setSeleccion([]);
    setSoloMarcados(false);
    void fetchCaballos(campoId);
  };

  const panel = (
    <PanelActividad
      campoId={campoId}
      seleccionados={seleccionados}
      potreros={potreros}
      onRegistrar={registrarEventoMasivo}
      onListo={registrado}
    />
  );

  // Mientras "sólo los marcados" está prendido, la lista en pantalla YA ES la
  // selección: ofrecer "marcar los N" ahí no haría nada.
  const puedeMarcarLista = !soloMarcados && listados.some((c) => !seleccion.includes(c.id));

  const textoConteo = seleccion.length === 0
    ? 'Ninguno marcado'
    : `${seleccion.length} marcado${seleccion.length === 1 ? '' : 's'}`;

  const botonMarcarLista = puedeMarcarLista ? (
    // `px="xs"` en el celular: a media pantalla de 360px, con el margen interno
    // por defecto "Sólo marcados" quedaba cortado adentro del botón.
    <Button
      variant="light"
      onClick={marcarLosDeLaLista}
      fullWidth={!dosColumnas}
      px={dosColumnas ? undefined : 'xs'}
    >
      {dosColumnas ? `Marcar los ${listados.length} de la lista` : `Marcar los ${listados.length}`}
    </Button>
  ) : null;

  const botonSoloMarcados = seleccion.length > 0 ? (
    <Button
      variant={soloMarcados ? 'light' : 'default'}
      onClick={() => setSoloMarcados((v) => !v)}
      fullWidth={!dosColumnas}
      px={dosColumnas ? undefined : 'xs'}
    >
      {soloMarcados ? 'Ver todos' : (dosColumnas ? 'Ver sólo los marcados' : 'Sólo marcados')}
    </Button>
  ) : null;

  const botonLimpiar = seleccion.length > 0 ? (
    <Button
      variant="default"
      leftSection={<IconX size={18} />}
      onClick={() => { setSeleccion([]); setSoloMarcados(false); }}
    >
      Limpiar
    </Button>
  ) : null;

  const barraSeleccion = (
    <Paper
      withBorder
      radius="md"
      p="sm"
      bg="petroleo.0"
      style={{
        position: 'sticky',
        // El header es `position: fixed`: con `top: 0` la barra se le mete por
        // debajo y queda tapada. Mismo motivo que en Hacienda.
        top: ALTO_HEADER,
        zIndex: 2,
        borderColor: 'var(--mantine-color-petroleo-2)',
      }}
    >
      {dosColumnas ? (
        <Group justify="space-between" wrap="wrap" gap="sm">
          <Text fw={700} c="petroleo.7" style={{ whiteSpace: 'nowrap' }}>{textoConteo}</Text>
          {/* `wrap` y no `nowrap`: la columna de la lista mide 7/12 y con los
              tres botones puestos a 62em apenas entran. Un grupo que no se
              parte empuja la página entera hacia afuera. */}
          <Group gap="sm" wrap="wrap" justify="flex-end">
            {botonMarcarLista}
            {botonSoloMarcados}
            {botonLimpiar}
          </Group>
        </Group>
      ) : (
        /*
          En el celular los tres botones NO entran en una línea: puestos en un
          grupo que no se parte, empujaban la página entera más allá de la
          pantalla (el header quedaba cortado y había que scrollear de costado).

          Arriba el conteo y "Limpiar", que es lo que va con el conteo; abajo
          las dos formas de mirar la lista, a medias y con textos cortos. La
          barra es `sticky`: tiene que medir lo mínimo, porque se queda pegada
          arriba mientras se scrollea para seguir marcando.
        */
        <Stack gap="xs">
          <Group justify="space-between" wrap="nowrap" gap="sm" mih={36}>
            <Text fw={700} c="petroleo.7" style={{ whiteSpace: 'nowrap' }}>{textoConteo}</Text>
            {botonLimpiar}
          </Group>
          {(botonMarcarLista || botonSoloMarcados) && (
            <Group gap="xs" wrap="nowrap" grow>
              {botonMarcarLista}
              {botonSoloMarcados}
            </Group>
          )}
        </Stack>
      )}
    </Paper>
  );

  const lista = (
    <Stack gap="md">
      {barraSeleccion}
      <ListadoCaballos
        caballos={activos}
        visibles={listados}
        criterios={criterios}
        onCriterios={setCriterios}
        loading={loading}
        vacio={{
          titulo: 'No hay animales en la hacienda activa',
          texto: 'Cuando cargues animales en Hacienda, se marcan acá para registrarles un evento a todos juntos.',
        }}
        onVerFicha={onVerFicha}
        orden={orden}
        onOrden={setOrden}
        seleccion={seleccion}
        onAlternarSeleccion={alternarSeleccion}
        // Siempre en tarjetas: en escritorio la lista comparte la pantalla con
        // el formulario (7/12) y el renglón de siete columnas no entra.
        enTarjetas
      />
    </Stack>
  );

  return (
    <Stack gap="md">
      <Group justify="space-between" align="center" wrap="wrap" gap="sm">
        <EncabezadoVista
          titulo="Eventos Masivos"
          subtitulo="Marcá los animales y registrales el mismo evento de una sola vez."
        />
        {/* Sólo con las dos columnas. En el celular el conteo ya está DOS
            veces —en la pestaña "Animales (N)" y en la barra de selección—, y
            una tercera copia le roba un renglón al encabezado. */}
        {dosColumnas && seleccion.length > 0 && (
          <Badge size="lg" variant="light" color="petroleo">
            {seleccion.length} marcado{seleccion.length === 1 ? '' : 's'}
          </Badge>
        )}
      </Group>

      {dosColumnas ? (
        <Grid gutter="md" align="flex-start">
          <Grid.Col span={7}>{lista}</Grid.Col>
          {/* La actividad queda pegada arriba mientras se scrollea la lista: en
              cien animales hay que bajar para marcar, y el formulario que se va
              con el scroll deja la acción fuera de alcance justo cuando
              terminaste de armar el grupo. */}
          <Grid.Col span={5}>
            <div style={{ position: 'sticky', top: ALTO_HEADER + 12 }}>{panel}</div>
          </Grid.Col>
        </Grid>
      ) : (
        /*
          Abajo de 62em van dos pestañas y no las dos columnas apiladas: con la
          actividad debajo de una lista de cien animales, nadie la encuentra sin
          scrollear la lista entera. La pestaña de animales lleva el conteo de
          marcados para que la selección no desaparezca al pasar a la otra.
        */
        <Tabs value={tab} onChange={setTab} variant="outline">
          <Tabs.List grow>
            <Tabs.Tab value="animales" leftSection={<IconHorse size={18} />}>
              Animales{seleccion.length > 0 ? ` (${seleccion.length})` : ''}
            </Tabs.Tab>
            <Tabs.Tab value="actividad" leftSection={<IconClipboardPlus size={18} />}>
              Actividad
            </Tabs.Tab>
          </Tabs.List>

          <Tabs.Panel value="animales" pt="md">{lista}</Tabs.Panel>
          <Tabs.Panel value="actividad" pt="md">{panel}</Tabs.Panel>
        </Tabs>
      )}
    </Stack>
  );
}

export default MasivosView;
