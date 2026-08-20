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
import { esCaballoActivo } from '../types';
import { ALTO_HEADER } from '../navegacion';

interface Props {
  campoId: string;
  /** Va impreso en el encabezado del informe descargable. */
  nombreCampo: string;
  onNuevo: () => void;
  onVerFicha: (id: string) => void;
}

function HaciendaView({ campoId, nombreCampo, onNuevo, onVerFicha }: Props) {
  const { caballos, loading, fetchCaballos, moverAPotrero } = useCaballos();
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
    >
      Generar Excel
    </Button>
  );

  return (
    <>
      <Stack gap="md">
        {enCelular ? (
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
                  <ActionIcon variant="default" aria-label="Más acciones">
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

            <Group gap="sm" wrap="nowrap">
              {botonSeleccionar}
              {botonExcel}
              <Button leftSection={<IconPlus size={18} />} onClick={onNuevo}>
                Nuevo animal
              </Button>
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

              <Group gap="sm" wrap="nowrap">
                <Button
                  leftSection={<IconMapPin size={18} />}
                  disabled={seleccion.length === 0}
                  onClick={abrirMover}
                >
                  Mover a potrero
                </Button>
                <Button
                  variant="default"
                  leftSection={<IconX size={18} />}
                  onClick={salirDeSeleccion}
                >
                  Cancelar
                </Button>
              </Group>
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
