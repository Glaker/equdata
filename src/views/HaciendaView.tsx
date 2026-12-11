import { TituloVista } from '../components/EncabezadoVista';
import { mensajeDeError } from '../errores';
import { useEffect, useState } from 'react';
import {
  Anchor,
  Box,
  Button,
  Group,
  Menu,
  Modal,
  Paper,
  Select,
  Stack,
  Text,
} from '@mantine/core';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import {
  IconArchive,
  IconArrowLeft,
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
  opcionesDeLote,
  opcionesDePotrero,
  opcionesDeVinculo,
  ordenarCaballos,
} from '../busqueda';
import type { CriteriosBusqueda, Orden } from '../busqueda';
import { descripcionArchivados, descripcionHacienda } from '../informes';
import { CATEGORIAS_ADULTO, CATEGORIAS_CRIA, esCaballoActivo } from '../types';
import type { CategoriaCaballo } from '../types';
import { LABEL_CATEGORIA } from '../formato';
import { ALTO_HEADER } from '../navegacion';

/*
  El filo suela de la marca (`suela.4`, el mismo #c08a4a de la separadora del
  header y del pie de las planillas) alrededor de los botones del encabezado.
  Va como borde y NUNCA como relleno, igual que en el resto de la app: el
  suela sobre blanco no llega al piso de contraste de un fondo de botón.

  Se declara una vez porque son cuatro botones —tres en escritorio, el menú y
  el alta en celular— que tienen que verse como un mismo juego.
*/
const BORDE_SUELA = '1px solid var(--mantine-color-suela-4)';

interface Props {
  campoId: string;
  /** Va impreso en el encabezado del informe descargable. */
  nombreCampo: string;
  /**
   * Muestra los ARCHIVADOS (los dados de baja) en vez de la hacienda activa.
   *
   * Es la misma pantalla con otro recorte, como en RodeoControl: el Historial
   * de Bajas era un destino propio del navbar y pasó a ser esto (pedido de
   * Gero, 26/11/2026). Se miran poco, y al lado de la hacienda —con la
   * cantidad escrita en el botón— se sabe que existen sin tener que buscarlos.
   */
  archivo?: boolean;
  /** Pasa de la hacienda a los archivados y vuelta. */
  onCambiarModo: (archivo: boolean) => void;
  onNuevo: () => void;
  onVerFicha: (id: string) => void;
  /** Lleva los animales marcados a Eventos Masivos, ya seleccionados. */
  onLlevarAMasivos: (ids: string[]) => void;
}

function HaciendaView({
  campoId, nombreCampo, archivo = false, onCambiarModo, onNuevo, onVerFicha,
  onLlevarAMasivos,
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

  // Los dos recortes salen del mismo helper: si algún día se agrega un estado
  // nuevo, la hacienda y el archivo se enteran juntos.
  const activos = caballos.filter(esCaballoActivo);
  const archivados = caballos.filter((c) => !esCaballoActivo(c));
  const base = archivo ? archivados : activos;

  // Primero se filtra y recién después se acomodan los favoritos: así un
  // favorito que no pasa el filtro NO aparece. Un favorito que se saltea el
  // filtro convierte la lista en una mentira. En el archivo no hay favoritos:
  // fijar arriba un animal vendido no le sirve a nadie.
  const visibles = archivo
    ? ordenarCaballos(filtrarCaballos(base, criterios, []), orden)
    : conFavoritosArriba(
      filtrarCaballos(base, criterios, favoritos),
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
        ? opcionesDePotrero(base).find((o) => o.value === criterios.potreroId)?.label ?? null
        : null;
      const nombreLote = criterios.loteId
        ? opcionesDeLote(base).find((o) => o.value === criterios.loteId)?.label ?? null
        : null;
      // El padre y la madre con su nombre, no con la clave del filtro: una
      // planilla que dice "Padre: id:3f2a…" no le sirve a nadie.
      const nombreDe = (vinculo: 'padre' | 'madre') => {
        const clave = criterios[vinculo];
        return clave ? opcionesDeVinculo(base, vinculo).find((o) => o.value === clave)?.label ?? null : null;
      };
      const genealogia = { padre: nombreDe('padre'), madre: nombreDe('madre') };

      await descargarExcelHacienda(visibles, {
        campo: nombreCampo,
        sufijoArchivo: dayjs().format('YYYY-MM-DD'),
        // El archivo se declara SIEMPRE como archivo: una planilla de
        // vendidos que se lee como la hacienda cuenta animales que no están.
        descripcion: archivo
          ? descripcionArchivados(criterios, nombrePotrero, nombreLote, genealogia)
          : descripcionHacienda(criterios, nombrePotrero, nombreLote, genealogia),
        prefijoArchivo: archivo ? 'archivados' : 'hacienda',
      });
    } catch (e) {
      notifications.show({
        title: 'No se pudo generar el Excel',
        message: mensajeDeError(e),
        color: 'red',
      });
    } finally {
      setGenerando(false);
    }
  };

  /*
    El encabezado es el de RodeoControl: el título grande y, del mismo tamaño
    al lado, cuántos animales hay. Antes el conteo iba en una pastilla aparte y
    se leía como un botón.

    El número NO cambia con los filtros: es el tamaño de la hacienda (o del
    archivo). Cuánto muestra el filtro lo dice el "N de M coinciden" de abajo
    — si el número grande bajara al filtrar, nadie sabría cuántos animales
    tiene.
  */
  const titulo = (
    <TituloVista
      titulo={archivo ? 'Archivados' : 'Hacienda Activa'}
      cifra={`${base.length} ${base.length === 1 ? 'animal' : 'animales'}`}
      colorCifra="petroleo.6"
    />
  );

  /*
    Entrar y salir del archivo son el MISMO lugar: "Archivados (N)" en la
    hacienda, "Volver a la hacienda" en el archivo. El dedo que entró sabe
    dónde tocar para salir. La cantidad va escrita en el botón para que se sepa
    que existen sin tener que entrar.
  */
  const botonArchivo = archivo ? (
    <Button
      variant="light"
      leftSection={<IconArrowLeft size={18} />}
      onClick={() => onCambiarModo(false)}
      fullWidth={compacto}
      px={compacto ? 'xs' : undefined}
    >
      Volver a la hacienda
    </Button>
  ) : (
    <Button
      variant="default"
      leftSection={<IconArchive size={18} />}
      onClick={() => onCambiarModo(true)}
      style={{ border: BORDE_SUELA }}
      fullWidth={compacto}
      px={compacto ? 'xs' : undefined}
    >
      Archivados ({archivados.length})
    </Button>
  );

  /*
    En escritorio, el archivo es un LINK al lado del título y no un botón más
    entre las acciones (10/12/2026): no hace nada, te lleva a otra lista, y
    con el mismo recuadro que "Generar Excel" se leía como una acción más. La
    cantidad sigue a la vista. Entrar y salir siguen siendo el mismo lugar: en
    el archivo, ahí mismo dice "Volver a la hacienda". En el celular queda el
    botón de antes: ahí no hay renglón al lado del título.
  */
  const linkArchivo = (
    <Anchor
      component="button"
      type="button"
      onClick={() => onCambiarModo(!archivo)}
      fw={600}
      c="petroleo.6"
      mih={44}
      style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
    >
      {archivo
        ? <><IconArrowLeft size={18} aria-hidden />Volver a la hacienda</>
        : <><IconArchive size={18} aria-hidden />Ver archivados ({archivados.length})</>}
    </Anchor>
  );

  const botonSeleccionar = (
    <Button
      variant="default"
      leftSection={<IconChecklist size={18} />}
      onClick={() => setSeleccionando(true)}
      disabled={activos.length === 0}
      style={{ border: BORDE_SUELA }}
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
      style={{ border: BORDE_SUELA }}
      fullWidth={compacto}
    >
      {compacto ? 'Excel' : 'Generar Excel'}
    </Button>
  );

  const botonNuevo = (
    <Button
      leftSection={<IconPlus size={compacto ? 20 : 18} />}
      onClick={onNuevo}
      size={compacto ? 'lg' : undefined}
      fullWidth={compacto}
      style={{ border: BORDE_SUELA }}
    >
      Nuevo animal
    </Button>
  );

  /** "Opciones": en el celular, lo que no entra suelto en la fila. */
  const menuOpciones = (
    <Menu shadow="md" position="bottom-end" withArrow>
      <Menu.Target>
        <Button
          variant="default"
          fullWidth
          px="xs"
          leftSection={<IconDotsVertical size={18} />}
          style={{ border: BORDE_SUELA }}
        >
          Opciones
        </Button>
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
  );

  return (
    <>
      <Stack gap="md">
        {compacto ? (
          /*
            En el celular no entran cuatro botones al lado del título sin
            achicarlos a íconos: van en su propia fila, de a dos, con el texto
            entero. "Nuevo animal" —LA acción de la pantalla, la que se usa
            todos los días— abajo y a lo ancho. En el archivo no hay alta ni
            selección: queda una sola fila.
          */
          <Stack gap="sm">
            {titulo}
            <Box style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--mantine-spacing-sm)' }}>
              {botonArchivo}
              {archivo ? botonExcel : menuOpciones}
            </Box>
            {!archivo && botonNuevo}
          </Stack>
        ) : (
          <Group justify="space-between" align="center" wrap="wrap" gap="sm">
            <Group gap="lg" align="center" wrap="wrap">
              {titulo}
              {linkArchivo}
            </Group>
            {/* Lo que se LEE a la izquierda, lo que se HACE a la derecha
                (pedido de Gero, 12/09/2026). El alta va al final y es el único
                botón lleno: es la acción de la pantalla, y lo que la distingue
                de las otras es el peso visual. */}
            <Group gap="sm" wrap="wrap">
              {botonExcel}
              {!archivo && botonSeleccionar}
              {!archivo && botonNuevo}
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
        {seleccionando && !archivo && (
          <Paper
            withBorder
            radius="md"
            p="sm"
            bg="petroleo.0"
            style={{
              position: 'sticky',
              top: ALTO_HEADER,
              zIndex: 2,
              borderColor: 'var(--mantine-color-petroleo-2)',
            }}
          >
            <Group justify="space-between" wrap="wrap" gap="sm">
              <Group gap="sm" wrap="nowrap">
                <Text fw={700} c="petroleo.7" style={{ whiteSpace: 'nowrap' }}>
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
                  {/* Con texto y no una X suelta: ningún ícono de acción va solo. */}
                  <Button
                    variant="default"
                    px="sm"
                    onClick={salirDeSeleccion}
                    aria-label="Salir del modo selección"
                  >
                    Salir
                  </Button>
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
          caballos={base}
          visibles={visibles}
          criterios={criterios}
          onCriterios={cambiarCriterios}
          loading={loading}
          conMotivoBaja={archivo}
          vacio={archivo ? {
            titulo: 'No hay animales en el archivo',
            texto: 'Acá quedan guardados los animales que se venden, se mueren o se dan de baja. No se borran nunca: se puede seguir viendo su ficha y todo su historial.',
            icono: <IconArchive size={36} />,
          } : {
            titulo: 'Todavía no cargaste ningún animal',
            texto: 'Acá vas a ver toda la hacienda, con la ficha de cada animal: sus datos, su genealogía y su historial.',
            icono: <IconPlus size={36} />,
            accion: (
              <Button size="lg" leftSection={<IconPlus size={22} />} onClick={onNuevo}>
                Cargar un animal
              </Button>
            ),
          }}
          onVerFicha={onVerFicha}
          orden={orden}
          onOrden={setOrden}
          favoritos={archivo ? undefined : favoritos}
          onAlternarFavorito={archivo ? undefined : alternar}
          seleccion={seleccionando && !archivo ? seleccion : undefined}
          onAlternarSeleccion={seleccionando && !archivo ? alternarSeleccion : undefined}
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
              Cambiar categoría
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
              {seleccion.length === 1 ? 'Mover el animal' : `Mover los ${seleccion.length}`}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}

export default HaciendaView;
