import { useEffect, useState } from 'react';
import {
  ActionIcon,
  Button,
  Group,
  Menu,
  Modal,
  Paper,
  Select,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import {
  IconChecklist,
  IconDotsVertical,
  IconFileTypeXls,
  IconArrowsExchange,
  IconChevronDown,
  IconClipboardPlus,
  IconMapPin,
  IconPlus,
  IconX,
} from '@tabler/icons-react';
import dayjs from 'dayjs';
import { useCaballos } from '../hooks/useCaballos';
import { useFavoritos } from '../hooks/useFavoritos';
import { usePotreros } from '../hooks/usePotreros';
import ListadoCaballos from '../components/ListadoCaballos';
import {
  CRITERIOS_VACIOS,
  ORDEN_POR_DEFECTO,
  SIN_POTRERO,
  conFavoritosArriba,
  filtrarCaballos,
  opcionesDePotrero,
} from '../busqueda';
import type { CriteriosBusqueda, Orden } from '../busqueda';
import { descripcionHacienda } from '../informes';
import { CATEGORIAS_ADULTO, CATEGORIAS_CRIA, esCaballoActivo } from '../types';
import type { CategoriaCaballo } from '../types';
import { LABEL_CATEGORIA } from '../formato';
import { ALTO_HEADER } from '../navegacion';

/*
  El filo dorado de la marca (`dorado.4`, el mismo #D4AF37 de la separadora del
  header y del pie de las planillas) alrededor de los botones del encabezado.
  Va como borde y NUNCA como relleno, igual que en el resto de la app: el
  dorado sobre blanco no llega al piso de contraste de un fondo de botón.

  Se declara una vez porque son cuatro botones —tres en escritorio, el menú y
  el alta en celular— que tienen que verse como un mismo juego.
*/
const BORDE_DORADO = '1px solid var(--mantine-color-dorado-4)';

interface Props {
  campoId: string;
  /** Va impreso en el encabezado del informe descargable. */
  nombreCampo: string;
  onNuevo: () => void;
  onVerFicha: (id: string) => void;
  /** Lleva los animales marcados a Eventos Masivos, ya seleccionados. */
  onLlevarAMasivos: (ids: string[]) => void;
}

function HaciendaView({
  campoId, nombreCampo, onNuevo, onVerFicha, onLlevarAMasivos,
}: Props) {
  const {
    caballos, loading, fetchCaballos, moverAPotrero, cambiarCategoria,
  } = useCaballos();
  const { favoritos, alternar } = useFavoritos(campoId);
  // Los potreros del campo, no los que salen de la lista de animales: para
  // MOVER hace falta poder elegir uno que todavía está vacío, y
  // `opcionesDePotrero` sólo devuelve los que ya tienen hacienda adentro.
  const { potreros, fetchPotreros } = usePotreros();

  // El mismo corte del AppShell, medido en el primer render para que el
  // encabezado no se dibuje una vez en escritorio y salte a la versión de
  // celular. Ver el comentario de `ListadoCaballos` sobre por qué no va en un
  // efecto.
  const enCelular = useMediaQuery('(max-width: 48em)', false, { getInitialValueInEffect: false });
  /*
    Encabezado y barra de selección COMPACTOS hasta 62em, no hasta 48em.

    Entre esos dos cortes la app ya muestra el sidebar (300px) y a la vista le
    quedan 430-660px. Ahí "Seleccionar · Nuevo animal · Generar Excel" y los
    cuatro botones de la selección iban en grupos que no se parten, y la página
    entera llegaba a ~1080px de ancho (medido a 774px de ventana). Es el mismo
    62em con el que la lista pasa a tarjetas.
  */
  const compacto = useMediaQuery('(max-width: 62em)', false, { getInitialValueInEffect: false });

  // Los criterios y el orden viven acá y no dentro del listado porque el
  // informe necesita exactamente la lista que se está viendo: si el filtrado
  // quedara encerrado en el componente, el botón de PDF no tendría de dónde
  // sacarla.
  const [criterios, setCriterios] = useState<CriteriosBusqueda>(CRITERIOS_VACIOS);
  const [orden, setOrden] = useState<Orden>(ORDEN_POR_DEFECTO);
  const [generando, setGenerando] = useState(false);

  useEffect(() => {
    void fetchCaballos(campoId);
  }, [campoId]);

  useEffect(() => {
    void fetchPotreros(campoId);
  }, [campoId]);

  // El historial de bajas vive en su propia vista (BajasView): acá sólo entra
  // la hacienda activa, sin conmutador.
  const activos = caballos.filter(esCaballoActivo);

  // Primero se filtra y recién después se acomodan los favoritos: así un
  // favorito que no pasa el filtro NO aparece. Un favorito que se saltea el
  // filtro convierte la lista en una mentira.
  const visibles = conFavoritosArriba(
    filtrarCaballos(activos, criterios, favoritos),
    favoritos,
    orden,
  );

  // -------------------------------------------------------------------------
  // Selección para acciones en lote
  // -------------------------------------------------------------------------
  /*
    Modo explícito, encendido por un botón, y no checkboxes permanentes.

    Con la casilla siempre puesta, cada toque en la lista pasa a ser ambiguo
    (¿abro la ficha o marco?) y se rompe el gesto que el usuario ya tiene
    aprendido de Hacienda y del Registro de actividad. Con el modo apagado —el
    caso normal— la vista se comporta exactamente igual que antes.

    `seleccionando` es aparte de `seleccion.length > 0` a propósito: al entrar
    al modo todavía no hay nadie marcado, y ahí es justamente cuando hay que
    mostrar las casillas vacías.
  */
  const [seleccionando, setSeleccionando] = useState(false);
  const [seleccion, setSeleccion] = useState<string[]>([]);
  const [moviendo, { open: abrirMover, close: cerrarMover }] = useDisclosure();
  const [recategorizando, {
    open: abrirRecategorizar, close: cerrarRecategorizar,
  }] = useDisclosure();
  const [categoriaDestino, setCategoriaDestino] = useState<CategoriaCaballo | null>(null);
  const [guardandoCategoria, setGuardandoCategoria] = useState(false);
  const [destino, setDestino] = useState<string | null>(null);
  const [guardandoMovida, setGuardandoMovida] = useState(false);

  const salirDeSeleccion = () => {
    setSeleccionando(false);
    setSeleccion([]);
  };

  /*
    Cambiar el recorte VACÍA la selección.

    Sin esto, alguien que marca ocho del potrero Norte, después filtra por el
    Sur y marca dos más, termina moviendo diez animales creyendo que mueve dos:
    los ocho primeros ya no están en pantalla y no hay forma de revisarlos antes
    de confirmar. La barra dice el número correcto, pero un número que no se
    puede contra-verificar mirando la lista no alcanza.

    Lo que se pierde es acumular selección entre filtros distintos, que es un
    caso raro; lo que se gana es que lo marcado sea SIEMPRE un subconjunto de lo
    que se está viendo.
  */
  const cambiarCriterios = (nuevos: CriteriosBusqueda) => {
    setCriterios(nuevos);
    setSeleccion([]);
  };

  const alternarSeleccion = (id: string) =>
    setSeleccion((previos) => (previos.includes(id)
      ? previos.filter((otro) => otro !== id)
      : [...previos, id]));

  // Todo lo FILTRADO, no todo el campo: es lo que hace útil a la selección —
  // filtrás "Potrero Norte + Potrillo" y marcás los ocho de una. Marcar
  // animales que no estás viendo sería marcar a ciegas.
  const seleccionarTodo = () => setSeleccion(visibles.map((c) => c.id));

  const opcionesDestino = [
    ...potreros.map((p) => ({ value: p.id, label: p.nombre })),
    // El mismo centinela que usa el filtro: mover "a ningún potrero" es una
    // operación real (un animal que sale del campo a un tercero).
    { value: SIN_POTRERO, label: 'Sin potrero' },
  ];

  const confirmarMovida = async () => {
    if (!destino) return;

    setGuardandoMovida(true);
    const ok = await moverAPotrero(
      seleccion,
      destino === SIN_POTRERO ? null : destino,
    );
    setGuardandoMovida(false);
    if (!ok) return;

    const nombreDestino = destino === SIN_POTRERO
      ? 'sin potrero'
      : potreros.find((p) => p.id === destino)?.nombre ?? 'el potrero elegido';

    notifications.show({
      message: seleccion.length === 1
        ? `1 animal movido a ${nombreDestino}`
        : `${seleccion.length} animales movidos a ${nombreDestino}`,
      color: 'verde',
    });

    cerrarMover();
    setDestino(null);
    salirDeSeleccion();
    void fetchCaballos(campoId);
  };

  const confirmarRecategorizar = async () => {
    if (!categoriaDestino) return;

    setGuardandoCategoria(true);
    const ok = await cambiarCategoria(seleccion, categoriaDestino);
    setGuardandoCategoria(false);
    if (!ok) return;

    notifications.show({
      message: seleccion.length === 1
        ? `1 animal pasa a ${LABEL_CATEGORIA[categoriaDestino]}`
        : `${seleccion.length} animales pasan a ${LABEL_CATEGORIA[categoriaDestino]}`,
      color: 'verde',
    });

    cerrarRecategorizar();
    setCategoriaDestino(null);
    salirDeSeleccion();
    void fetchCaballos(campoId);
  };

  const handleDescargar = async () => {
    setGenerando(true);
    try {
      // El import es dinámico: la librería de Excel pesa y no tiene por qué
      // viajar en el bundle de alguien que nunca exporta. La primera vez tarda
      // un poco más.
      const { descargarExcelHacienda } = await import('../excel');
      const nombrePotrero = criterios.potreroId
        ? opcionesDePotrero(activos).find((o) => o.value === criterios.potreroId)?.label ?? null
        : null;

      await descargarExcelHacienda(visibles, {
        campo: nombreCampo,
        sufijoArchivo: dayjs().format('YYYY-MM-DD'),
        descripcion: descripcionHacienda(criterios, nombrePotrero),
      });
    } catch (e) {
      notifications.show({
        title: 'No se pudo generar el Excel',
        message: e instanceof Error ? e.message : 'Probá de nuevo en un momento.',
        color: 'red',
      });
    } finally {
      setGenerando(false);
    }
  };

  /*
    El conteo va al lado del título y no en tarjetas aparte.
    Antes eran tres cajas (hacienda activa, machos, hembras) que ocupaban
    una franja entera de pantalla para tres números que se miran una vez.
    El único que se consulta seguido —cuántos animales hay— entra en la
    misma línea; el desglose por sexo se obtiene filtrando, que además dice
    cuáles son y no sólo cuántos.

    El número NO cambia con los filtros: es el tamaño del campo. Cuánto
    muestra el filtro lo dice el "N de M coinciden" de la tarjeta de abajo.
  */
  const pastillaConteo = (
    <Paper
      withBorder
      radius="md"
      px={enCelular ? 'sm' : 'md'}
      py={6}
      bg="marino.0"
      style={{ borderColor: 'var(--mantine-color-marino-2)', flexShrink: 0 }}
    >
      <Text
        size={enCelular ? 'md' : 'lg'}
        fw={700}
        c="marino.7"
        style={{ whiteSpace: 'nowrap' }}
      >
        {activos.length} {activos.length === 1 ? 'animal' : 'animales'}
      </Text>
    </Paper>
  );

  const botonSeleccionar = (
    <Button
      variant="default"
      leftSection={<IconChecklist size={18} />}
      onClick={() => setSeleccionando(true)}
      disabled={activos.length === 0}
      style={{ border: BORDE_DORADO }}
    >
      Seleccionar
    </Button>
  );

  const botonExcel = (
    <Button
      variant="default"
      leftSection={<IconFileTypeXls size={18} />}
      loading={generando}
      disabled={visibles.length === 0}
      onClick={handleDescargar}
      style={{ border: BORDE_DORADO }}
    >
      Generar Excel
    </Button>
  );

  return (
    <>
      <Stack gap="md">
        {compacto ? (
          /*
            En 360px el título, el conteo y dos botones no entran en una línea:
            se partían en varios renglones con anchos distintos y "Generar
            Excel" terminaba con el mismo peso visual que el alta, cuando uno se
            usa todos los días y el otro cada tanto desde la oficina.

            Acá el alta va sola y a ancho completo —es LA acción de la
            pantalla— y lo demás se va a un menú, que además es donde van a
            caer las acciones que se agreguen más adelante.
          */
          <Stack gap="sm">
            <Group justify="space-between" wrap="nowrap" gap="sm">
              <Group gap="sm" align="center" wrap="nowrap" style={{ minWidth: 0 }}>
                <Title order={4} style={{ whiteSpace: 'nowrap' }}>Hacienda Activa</Title>
                {pastillaConteo}
              </Group>

              <Menu shadow="md" position="bottom-end" withArrow>
                <Menu.Target>
                  <ActionIcon
                    variant="default"
                    aria-label="Más acciones"
                    style={{ border: BORDE_DORADO }}
                  >
                    <IconDotsVertical size={20} />
                  </ActionIcon>
                </Menu.Target>
                <Menu.Dropdown>
                  <Menu.Item
                    leftSection={<IconChecklist size={18} />}
                    onClick={() => setSeleccionando(true)}
                    disabled={activos.length === 0}
                  >
                    Seleccionar animales
                  </Menu.Item>
                  <Menu.Item
                    leftSection={<IconFileTypeXls size={18} />}
                    onClick={handleDescargar}
                    disabled={visibles.length === 0}
                  >
                    Generar Excel
                  </Menu.Item>
                </Menu.Dropdown>
              </Menu>
            </Group>

            <Button
              fullWidth
              size="lg"
              leftSection={<IconPlus size={20} />}
              onClick={onNuevo}
              style={{ border: BORDE_DORADO }}
            >
              Nuevo animal
            </Button>
          </Stack>
        ) : (
          <Group justify="space-between" align="center" wrap="wrap" gap="sm">
            {/* El conteo pegado al título, no centrado en la pantalla: es parte
                de lo que el título dice —cuántos animales tiene ESTA hacienda—,
                así que se lee de corrido en vez de obligar a cruzar la
                pantalla. */}
            <Group gap="sm" align="center" wrap="nowrap">
              <Title order={3}>Hacienda Activa</Title>
              {pastillaConteo}
            </Group>

            {/* Las tres acciones juntas contra el borde derecho (pedido de
                Gero, 12/09/2026): la izquierda queda para lo que se LEE
                —título y conteo— y la derecha para lo que se HACE, en vez de
                tener una acción de cada lado de la pantalla.

                El alta va en el MEDIO y sigue siendo el único botón lleno: es
                LA acción de la pantalla —la que se usa todos los días— y lo
                que la distingue de las otras dos es el peso visual, no el
                lugar. Con las tres en `variant="default"` la fila se leería
                como tres opciones equivalentes. */}
            <Group gap="sm" wrap="nowrap">
              {botonSeleccionar}
              <Button
                leftSection={<IconPlus size={18} />}
                onClick={onNuevo}
                style={{ border: BORDE_DORADO }}
              >
                Nuevo animal
              </Button>
              {botonExcel}
            </Group>
          </Group>
        )}

        {/*
          Barra del modo selección. Pegada arriba mientras se scrollea: en una
          lista de cien animales hay que bajar para elegir, y una barra que se
          va con el scroll deja la acción fuera de alcance justo cuando
          terminaste de marcar.

          `top` es el alto del header porque el header es fijo: con `top: 0` la
          barra se le mete por debajo y queda tapada.
        */}
        {seleccionando && (
          <Paper
            withBorder
            radius="md"
            p="sm"
            bg="marino.0"
            style={{
              position: 'sticky',
              top: ALTO_HEADER,
              zIndex: 2,
              borderColor: 'var(--mantine-color-marino-2)',
            }}
          >
            <Group justify="space-between" wrap="wrap" gap="sm">
              <Group gap="sm" wrap="nowrap">
                <Text fw={700} c="marino.7" style={{ whiteSpace: 'nowrap' }}>
                  {seleccion.length === 0
                    ? 'Ninguno seleccionado'
                    : `${seleccion.length} seleccionado${seleccion.length === 1 ? '' : 's'}`}
                </Text>
                {/* Sólo si hay algo más que marcar: con todos marcados el botón
                    no haría nada y se lee como que no responde. */}
                {seleccion.length < visibles.length && visibles.length > 0 && (
                  <Button variant="subtle" onClick={seleccionarTodo}>
                    Seleccionar los {visibles.length}
                  </Button>
                )}
              </Group>

              {/*
                En celular las tres acciones van adentro de un menú y no en la
                barra. Con cuatro botones sueltos, en 360px se parten en cuatro
                renglones de anchos distintos y la barra —que es `sticky` y se
                queda pegada arriba— se come media pantalla justo mientras se
                scrollea para seguir marcando. El menú deja la barra en una
                línea: el conteo, "Acciones" y la X de salir.
              */}
              {compacto ? (
                <Group gap="xs" wrap="nowrap">
                  <Menu shadow="md" position="bottom-end" withArrow>
                    <Menu.Target>
                      <Button
                        variant="filled"
                        disabled={seleccion.length === 0}
                        rightSection={<IconChevronDown size={16} />}
                      >
                        Acciones
                      </Button>
                    </Menu.Target>
                    <Menu.Dropdown>
                      <Menu.Item
                        leftSection={<IconMapPin size={18} />}
                        onClick={abrirMover}
                      >
                        Mover a potrero
                      </Menu.Item>
                      <Menu.Item
                        leftSection={<IconArrowsExchange size={18} />}
                        onClick={abrirRecategorizar}
                      >
                        Cambiar categoría
                      </Menu.Item>
                      <Menu.Item
                        leftSection={<IconClipboardPlus size={18} />}
                        onClick={() => {
                          onLlevarAMasivos(seleccion);
                          salirDeSeleccion();
                        }}
                      >
                        Llevar a Masivos
                      </Menu.Item>
                    </Menu.Dropdown>
                  </Menu>
                  <ActionIcon
                    variant="default"
                    onClick={salirDeSeleccion}
                    aria-label="Salir del modo selección"
                  >
                    <IconX size={20} />
                  </ActionIcon>
                </Group>
              ) : (
              // `wrap` y no `nowrap`: los cuatro miden ~680px y justo arriba de
              // 62em a la vista le quedan ~660. Partidos en dos renglones se
              // leen bien; sin partirse, empujaban la página afuera.
              <Group gap="sm" wrap="wrap" justify="flex-end">
                <Button
                  leftSection={<IconMapPin size={18} />}
                  disabled={seleccion.length === 0}
                  onClick={abrirMover}
                >
                  Mover a potrero
                </Button>
                <Button
                  variant="default"
                  leftSection={<IconArrowsExchange size={18} />}
                  disabled={seleccion.length === 0}
                  onClick={abrirRecategorizar}
                >
                  Cambiar categoría
                </Button>
                {/*
                  La tercera acción del lote. Registrar el evento se hace en
                  Eventos Masivos y no acá: la pantalla necesita el grupo y la
                  actividad a la vista al mismo tiempo —el reparto del costo y
                  los descartes se recalculan mientras se marca—, y eso adentro
                  de un modal termina apretado.

                  La acción NO se sacó de Hacienda, cambió de destino: acá se
                  arma el grupo con los filtros que ya están, y de acá se lo
                  lleva marcado. Lo que se pierde es el modal en el lugar; lo
                  que se gana es que el mismo grupo se pueda corregir sin volver
                  a empezar.
                */}
                <Button
                  variant="default"
                  leftSection={<IconClipboardPlus size={18} />}
                  disabled={seleccion.length === 0}
                  onClick={() => {
                    onLlevarAMasivos(seleccion);
                    salirDeSeleccion();
                  }}
                >
                  Llevar a Masivos
                </Button>
                <Button
                  variant="default"
                  leftSection={<IconX size={18} />}
                  onClick={salirDeSeleccion}
                >
                  Cancelar
                </Button>
              </Group>
              )}
            </Group>
          </Paper>
        )}

        <ListadoCaballos
          caballos={activos}
          visibles={visibles}
          criterios={criterios}
          onCriterios={cambiarCriterios}
          loading={loading}
          textoSinAnimales="No hay animales registrados todavía."
          onVerFicha={onVerFicha}
          orden={orden}
          onOrden={setOrden}
          favoritos={favoritos}
          onAlternarFavorito={alternar}
          seleccion={seleccionando ? seleccion : undefined}
          onAlternarSeleccion={seleccionando ? alternarSeleccion : undefined}
        />
      </Stack>

      <Modal
        opened={recategorizando}
        onClose={cerrarRecategorizar}
        title="Cambiar de categoría"
        centered
        fullScreen={enCelular}
      >
        <Stack gap="sm">
          <Text>
            {seleccion.length === 1
              ? 'Vas a cambiar 1 animal.'
              : `Vas a cambiar ${seleccion.length} animales.`}
          </Text>

          {/* Agrupadas igual que en el alta: ocho opciones planas obligan a
              leerlas todas para encontrar la que se busca. */}
          <Select
            label="Categoría destino"
            required
            placeholder="Elegí una categoría"
            data={[
              { group: 'Adultos', items: CATEGORIAS_ADULTO.map((c) => ({
                value: c, label: LABEL_CATEGORIA[c],
              })) },
              { group: 'Cría', items: CATEGORIAS_CRIA.map((c) => ({
                value: c, label: LABEL_CATEGORIA[c],
              })) },
            ]}
            value={categoriaDestino}
            onChange={(v) => setCategoriaDestino(v as CategoriaCaballo | null)}
          />

          {/* En lote NO hay evento de por medio, y eso hay que decirlo: para
              una cría el camino que deja rastro es registrarle el destete o la
              doma en su ficha. Acá se cambia la etiqueta y nada más. */}
          <Text size="sm" c="dimmed">
            El cambio en lote no queda en el historial de ningún animal. Para una
            cría, lo que corresponde es registrarle el evento (destete, doma) en
            su ficha.
          </Text>

          <Group justify="flex-end" mt="xs">
            <Button
              variant="default"
              onClick={cerrarRecategorizar}
              disabled={guardandoCategoria}
            >
              Cancelar
            </Button>
            <Button
              loading={guardandoCategoria}
              disabled={!categoriaDestino}
              onClick={confirmarRecategorizar}
            >
              Cambiar
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Modal
        opened={moviendo}
        onClose={cerrarMover}
        title="Mover a un potrero"
        centered
        fullScreen={enCelular}
      >
        <Stack gap="sm">
          <Text>
            {seleccion.length === 1
              ? 'Vas a mover 1 animal.'
              : `Vas a mover ${seleccion.length} animales.`}
          </Text>

          <Select
            label="Potrero destino"
            required
            placeholder="Elegí un potrero"
            data={opcionesDestino}
            value={destino}
            onChange={setDestino}
            searchable={opcionesDestino.length > 8}
            nothingFoundMessage="Ningún potrero con ese nombre"
          />

          {potreros.length === 0 && (
            <Text size="sm" c="gray.7">
              Todavía no hay potreros cargados en este campo. Se crean desde
              Potreros y Mapa.
            </Text>
          )}

          {/* Que el contador de días se reinicie no es obvio, y es justamente lo
              que después se mira en la ficha para decidir una rotación. */}
          <Text size="sm" c="dimmed">
            Los días en el potrero vuelven a contar desde hoy para los animales
            que cambien de potrero.
          </Text>

          <Group justify="flex-end" mt="xs">
            <Button variant="default" onClick={cerrarMover} disabled={guardandoMovida}>
              Cancelar
            </Button>
            <Button
              loading={guardandoMovida}
              disabled={!destino}
              onClick={confirmarMovida}
            >
              Mover
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}

export default HaciendaView;
