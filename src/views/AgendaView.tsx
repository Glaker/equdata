import { useEffect, useState } from 'react';
import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Center,
  Checkbox,
  Collapse,
  Group,
  Loader,
  Modal,
  NumberInput,
  Paper,
  Select,
  Stack,
  Text,
  TextInput,
  Textarea,
  Title,
  Tooltip,
  UnstyledButton,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import dayjs from 'dayjs';
import {
  IconChevronDown, IconChevronLeft, IconChevronRight, IconPencil, IconPlus,
  IconSearch, IconTrash, IconX,
} from '@tabler/icons-react';
import { useAgenda } from '../hooks/useAgenda';
import { useCaballos } from '../hooks/useCaballos';
import { useSanidad } from '../hooks/useSanidad';
import SelectorPeriodo from '../components/SelectorPeriodo';
import { etiquetaDeDia } from '../actividad';
import { coincideEnCampos } from '../formato';
import {
  LABEL_SANIDAD, calcularSanidad, soloVencidas, textoAtraso,
} from '../sanidad';
import { MESES, enRango, lunesDeLaSemana, periodoInicial, rangoDePeriodo } from '../periodo';
import classes from './AgendaView.module.css';
import { esquemaTarea, sinError, validar } from '../validaciones';
import type { ErroresCampo } from '../validaciones';
import {
  colorUrgencia,
  esCaballoActivo,
  labelUrgencia,
  textoCountdown,
  urgenciaTarea,
} from '../types';
import type { AgendaItem } from '../types';

interface Props {
  campoId: string;
  /** Abre el modal de alta al montar: atajo "Nueva tarea" desde Inicio. */
  abrirNuevaTarea?: boolean;
  /**
   * Abre la ficha del animal. Mismo gesto que ya aprendió el usuario en el
   * Registro de actividad: el nombre del caballo en la tarea lleva a su
   * ficha, no sólo lo nombra.
   */
  onVerFicha: (caballoId: string) => void;
}

// Igual que en actividad.ts: escritos a mano y no con toLocaleDateString,
// para no depender de qué locale tenga instalado el navegador que abre.
const DIAS_CORTOS = ['DOM', 'LUN', 'MAR', 'MIE', 'JUE', 'VIE', 'SAB'];

function AgendaView({ campoId, abrirNuevaTarea, onVerFicha }: Props) {
  const {
    tareas, loading, fetchAgenda, addTarea, updateTarea, toggleCompletado, deleteTarea,
  } = useAgenda();
  const { caballos, fetchCaballos } = useCaballos();
  const { eventosSanidad, fetchSanidad } = useSanidad();

  useEffect(() => {
    void fetchAgenda(campoId);
  }, [campoId]);

  useEffect(() => {
    void fetchCaballos(campoId);
  }, [campoId]);

  useEffect(() => {
    void fetchSanidad(campoId);
  }, [campoId]);

  const [soloPendientes, setSoloPendientes] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  // Arranca en "Todas": la agenda sirve para ver lo que VIENE. Si por defecto
  // filtrara al mes, la tarea del 3 del mes que viene desaparecería, que es
  // justo la que hay que tener presente.
  const [periodo, setPeriodo] = useState(() => periodoInicial('todas'));
  // Semana que muestra la tira de días de arriba. Independiente del filtro de
  // período: la tira es un atajo para pararse en un día puntual, no reemplaza
  // "Semana" ni "Todas".
  const [anclaTira, setAnclaTira] = useState(() => lunesDeLaSemana(dayjs()));

  const hoy = dayjs().format('YYYY-MM-DD');
  const diaSeleccionado = periodo.tipo === 'dia' ? periodo.dia : hoy;
  // A qué mes pertenece la semana visible en la tira: decide el jueves, el
  // mismo criterio con el que ISO 8601 resuelve una semana a caballo entre
  // dos meses (o dos años, en la última semana de diciembre).
  const mesDeLaTira = anclaTira.add(3, 'day');
  const rango = rangoDePeriodo(periodo);
  const hayBusqueda = busqueda.trim() !== '';
  const hayFiltro = hayBusqueda || periodo.tipo !== 'todas';

  // Sanidad vencida: se deriva del historial de eventos, no de una tarea que
  // alguien cargó — por eso NO respeta el filtro de período (no tiene una
  // fecha programada propia, es un estado que sigue vigente hasta que se
  // registre el evento) pero SÍ el buscador, por la misma razón que todo lo
  // demás en la app: quien busca "Trueno" espera encontrar todo lo de Trueno,
  // no sólo sus tareas manuales.
  const vencidasSanidad = soloVencidas(
    calcularSanidad(caballos.filter(esCaballoActivo), eventosSanidad),
  ).filter((v) => coincideEnCampos(busqueda, [v.caballoNombre, LABEL_SANIDAD[v.tipo]]));

  // Base antes de período y búsqueda: contra esto se compara "N de M", igual
  // que "Mostrando N de M" en Hacienda — el criterio de abajo ("sólo
  // pendientes") sigue contando, porque es el que decide qué universo se está
  // mirando; período y búsqueda son los que recortan DENTRO de ese universo.
  const baseTareas = soloPendientes ? tareas.filter((t) => !t.completado) : tareas;

  const visibles = baseTareas
    .filter((t) => enRango(t.fecha_programada, rango))
    // El buscador respeta el checkbox de arriba: si está tildado "sólo
    // pendientes", buscar no trae las que ya cumpliste. Para eso se destilda.
    .filter((t) => coincideEnCampos(busqueda, [t.titulo, t.descripcion, t.tipo, t.caballos?.nombre]))
    .slice()
    .sort((a, b) => {
      if (a.completado !== b.completado) return a.completado ? 1 : -1;
      return dayjs(a.fecha_programada + 'T00:00:00').diff(dayjs(b.fecha_programada + 'T00:00:00'));
    });

  const [modalOpened, { open: openModal, close: closeModal }] = useDisclosure();
  // Arranca plegada, mismo criterio que los paneles de alerta de Inicio: la
  // sanidad vencida importa, pero mostrada expandida y siempre arriba de las
  // tareas le gana el primer vistazo al día de hoy — exactamente lo que la
  // campana de notificaciones ya evita agrupando el aviso en uno solo.
  const [sanidadAbierta, { toggle: toggleSanidad }] = useDisclosure(false);

  // Solo al montar: si el usuario llegó desde el atajo de Inicio, que ya
  // aparezca el formulario en vez de obligarlo a buscar el botón.
  useEffect(() => {
    if (abrirNuevaTarea) openModal();
  }, []);

  const [tForm, setTForm] = useState({
    titulo: '',
    descripcion: '',
    fecha_programada: dayjs().format('YYYY-MM-DD'),
    tipo: '',
    caballo_id: null as string | null,
    dias_anticipacion: '3' as string,
  });
  const [tSaving, setTSaving] = useState(false);
  const [tErrores, setTErrores] = useState<ErroresCampo>({});
  // null = alta; con id, el modal edita esa tarea en vez de crear una nueva.
  const [editandoId, setEditandoId] = useState<string | null>(null);

  // Editar un campo borra su error: dejarlo en rojo mientras el usuario lo
  // corrige hace pensar que no se arregla con nada.
  const setCampo = <K extends keyof typeof tForm>(key: K, val: (typeof tForm)[K]) => {
    setTForm((p) => ({ ...p, [key]: val }));
    setTErrores((prev) => sinError(prev, key as string));
  };

  const handleAbrirNueva = () => {
    setEditandoId(null);
    setTErrores({});
    setTForm({
      titulo: '', descripcion: '', fecha_programada: dayjs().format('YYYY-MM-DD'),
      tipo: '', caballo_id: null, dias_anticipacion: '3',
    });
    openModal();
  };

  const handleAbrirEdicion = (t: AgendaItem) => {
    setEditandoId(t.id);
    setTErrores({});
    setTForm({
      titulo: t.titulo,
      descripcion: t.descripcion ?? '',
      fecha_programada: t.fecha_programada,
      tipo: t.tipo ?? '',
      caballo_id: t.caballo_id ?? null,
      dias_anticipacion: String(t.dias_anticipacion ?? 3),
    });
    openModal();
  };

  const handleGuardarTarea = async () => {
    const resultado = validar(esquemaTarea, tForm);
    if (!resultado.ok) {
      setTErrores(resultado.errores);
      notifications.show({ message: 'Revisá los campos marcados.', color: 'red' });
      return;
    }

    setTErrores({});
    setTSaving(true);
    // Los datos ya vienen recortados y con los vacíos en null.
    const payload = {
      establecimiento_id: campoId,
      titulo: resultado.datos.titulo,
      descripcion: resultado.datos.descripcion ?? undefined,
      fecha_programada: resultado.datos.fecha_programada,
      tipo: resultado.datos.tipo ?? undefined,
      caballo_id: resultado.datos.caballo_id,
      dias_anticipacion: resultado.datos.dias_anticipacion,
    };
    const ok = editandoId ? await updateTarea(editandoId, payload) : await addTarea(payload);
    setTSaving(false);

    if (ok) {
      notifications.show({ message: editandoId ? 'Tarea actualizada' : 'Tarea creada', color: 'verde' });
      closeModal();
      setEditandoId(null);
      setTForm({
        titulo: '', descripcion: '', fecha_programada: dayjs().format('YYYY-MM-DD'),
        tipo: '', caballo_id: null, dias_anticipacion: '3',
      });
      void fetchAgenda(campoId);
    }
  };

  const handleToggle = async (t: AgendaItem) => {
    const completando = !t.completado;
    const ok = await toggleCompletado(t.id, completando);
    if (!ok) return;
    void fetchAgenda(campoId);

    // Sólo al completar: con "Mostrar solo pendientes" activo (el default),
    // la tarea desaparece de la lista en el acto y hasta ahora no quedaba
    // ningún aviso ni forma rápida de deshacerlo si fue un toque de más.
    // Al volver a marcarla pendiente no hace falta nada de esto: reaparece
    // sola, que es la dirección "buena" y no confunde a nadie.
    if (completando) {
      // Id propio y no el que devuelve `notifications.show(...)`: el botón
      // de "Deshacer" vive DENTRO del mensaje y necesita el id para poder
      // cerrar la notificación sola, pero a esa altura el valor de retorno
      // todavía no existiría — con un id fijo, no hace falta esperarlo.
      const idAviso = `agenda-completada-${t.id}`;
      notifications.show({
        id: idAviso,
        // Fondo verde OSCURO y no el relleno clarito por defecto de Mantine:
        // el aviso por default se pierde entre las notificaciones comunes, y
        // éste tiene una acción adentro (Deshacer) que hay que poder ver de
        // reojo, no leer con atención.
        styles: {
          root: {
            backgroundColor: 'var(--mantine-color-verde-7)',
            borderColor: 'var(--mantine-color-verde-8)',
          },
        },
        message: (
          <Group justify="space-between" wrap="nowrap" gap="sm">
            <Text size="sm" c="white" fw={600}>Tarea completada</Text>
            <Button
              size="xs"
              variant="white"
              color="verde"
              onClick={async () => {
                await toggleCompletado(t.id, false);
                void fetchAgenda(campoId);
                notifications.hide(idAviso);
              }}
            >
              Deshacer
            </Button>
          </Group>
        ),
        color: 'verde',
        autoClose: 6000,
      });
    }
  };

  const handleEliminar = async (id: string) => {
    const ok = await deleteTarea(id);
    if (ok) {
      notifications.show({ message: 'Tarea eliminada', color: 'verde' });
      void fetchAgenda(campoId);
    }
  };

  return (
    <>
      <Stack gap="md">
        <Group justify="space-between">
          <Title order={4}>Agenda / Tareas</Title>
          <Button leftSection={<IconPlus size={16} />} onClick={handleAbrirNueva}>
            Nueva tarea
          </Button>
        </Group>

        {/* Tira de días: atajo para pararse en un día puntual sin abrir el
            almanaque del selector de período. Clickear un día filtra la
            agenda a ese día ("dia" de EstadoPeriodo); las flechas mueven la
            semana visible sin tocar el filtro. */}
        <Paper
          withBorder radius="md" p={3}
          style={{
            background: 'var(--mantine-color-marino-1)',
            borderColor: 'var(--mantine-color-marino-2)',
          }}
        >
          <Text ta="center" size="xs" fw={700} c="marino.7" tt="capitalize" py={2}>
            {MESES[mesDeLaTira.month()]} {mesDeLaTira.year()}
          </Text>
          <Group gap={4} wrap="nowrap">
            <ActionIcon
              variant="subtle" color="marino"
              onClick={() => setAnclaTira((a) => a.subtract(7, 'day'))}
              aria-label="Semana anterior"
              style={{ flexShrink: 0 }}
            >
              <IconChevronLeft size={18} />
            </ActionIcon>
            <Group gap={4} wrap="nowrap" style={{ flex: 1 }}>
              {Array.from({ length: 7 }, (_, i) => {
                const dia = anclaTira.add(i, 'day');
                const fecha = dia.format('YYYY-MM-DD');
                const activo = fecha === diaSeleccionado;
                return (
                  <Box
                    key={fecha}
                    className={classes.diaCelda}
                    data-activo={activo ? '' : undefined}
                    role="button"
                    tabIndex={0}
                    onClick={() => setPeriodo(periodoInicial('dia', dia))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setPeriodo(periodoInicial('dia', dia));
                      }
                    }}
                    style={{
                      flex: 1,
                      textAlign: 'center',
                      padding: '4px 4px',
                      borderRadius: 6,
                      cursor: 'pointer',
                      background: activo ? 'var(--mantine-color-marino-6)' : undefined,
                    }}
                  >
                    <Text size="xs" fw={600} c={activo ? 'white' : 'marino.7'}>
                      {DIAS_CORTOS[dia.day()]}
                    </Text>
                    <Text size="sm" fw={activo ? 700 : 600} c={activo ? 'white' : undefined}>
                      {dia.format('D')}
                    </Text>
                  </Box>
                );
              })}
            </Group>
            <ActionIcon
              variant="subtle" color="marino"
              onClick={() => setAnclaTira((a) => a.add(7, 'day'))}
              aria-label="Semana siguiente"
              style={{ flexShrink: 0 }}
            >
              <IconChevronRight size={18} />
            </ActionIcon>
          </Group>
        </Paper>

        <TextInput
          placeholder="Buscar tarea, tipo o animal"
          aria-label="Buscar tarea"
          leftSection={<IconSearch size={18} />}
          value={busqueda}
          onChange={(e) => setBusqueda(e.currentTarget.value)}
          rightSection={busqueda !== '' ? (
            <IconX
              size={18}
              role="button"
              aria-label="Borrar búsqueda"
              style={{ cursor: 'pointer' }}
              onClick={() => setBusqueda('')}
            />
          ) : undefined}
        />

        <Group justify="space-between" align="flex-end" wrap="wrap" gap="sm">
          <SelectorPeriodo
            valor={periodo}
            onChange={setPeriodo}
            // 'dia' no se ofrece acá: la tira de días de arriba ya cumple
            // ese rol (elegir un día puntual), y ofrecerlo también acá
            // abriría un segundo campo de fecha diciendo lo mismo.
            opciones={['todas', 'hoy', 'semana']}
          />
          {/* Cajita clickeable entera, en dorado (el acento de marca — la
              barra de arriba y el selector de al lado ya son marino, así
              que este filtro necesita OTRO color para distinguirse). El
              checkbox queda `readOnly`: el toggle lo maneja la cajita
              entera para no duplicar el cambio si tocás justo el
              cuadradito (bubbling + onChange propio a la vez). */}
          <Paper
            withBorder
            radius="md"
            px="xs"
            py={4}
            role="button"
            tabIndex={0}
            onClick={() => setSoloPendientes((v) => !v)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setSoloPendientes((v) => !v);
              }
            }}
            style={{
              cursor: 'pointer',
              background: soloPendientes ? 'var(--mantine-color-dorado-0)' : undefined,
              borderColor: soloPendientes ? 'var(--mantine-color-dorado-4)' : undefined,
            }}
          >
            <Group gap={6} wrap="nowrap">
              <Checkbox
                size="sm"
                color="dorado"
                checked={soloPendientes}
                readOnly
                aria-hidden
                tabIndex={-1}
                style={{ pointerEvents: 'none' }}
              />
              <Text size="sm" fw={600} c={soloPendientes ? 'dorado.8' : 'dimmed'}>
                Mostrar solo tareas pendientes
              </Text>
            </Group>
          </Paper>
        </Group>

        {/* Mismo criterio que "Mostrando N de M" en Hacienda: sin este
            número, entrar con un filtro puesto y ver dos tareas no distingue
            "es todo lo que hay" de "hay más, pero filtrado". */}
        {!loading && baseTareas.length > 0 && (
          <Text size="sm" c="dimmed">
            {hayFiltro
              ? `${visibles.length} de ${baseTareas.length} tareas`
              : `${visibles.length} tarea${visibles.length === 1 ? '' : 's'}`}
          </Text>
        )}

        {/* Sanidad vencida: lo que NADIE se acordó de cargar, al lado de lo
            que alguien sí cargó (las tareas de abajo). Arranca PLEGADA —
            mismo criterio que los paneles de alerta de Inicio y que el
            aviso agregado de la campana: importa, pero mostrada expandida
            de entrada le gana el primer vistazo a las tareas de hoy. */}
        {vencidasSanidad.length > 0 && (
          <Paper
            withBorder radius="md" p="sm"
            style={{
              borderColor: 'var(--mantine-color-red-3)',
              background: 'var(--mantine-color-red-0)',
            }}
          >
            {/* Todo el encabezado es área de toque, no sólo la flecha. */}
            <UnstyledButton onClick={toggleSanidad} aria-expanded={sanidadAbierta} style={{ width: '100%' }}>
              <Group justify="space-between" wrap="nowrap">
                <Group gap="xs" wrap="nowrap">
                  <Badge color="red" circle>{vencidasSanidad.length}</Badge>
                  <Text fw={700} c="red.7">
                    {vencidasSanidad.length === 1
                      ? 'Práctica sanitaria vencida'
                      : 'Prácticas sanitarias vencidas'}
                  </Text>
                </Group>
                {/* Con sólo la flecha no queda claro que el bloque entero se
                    puede tocar para desplegar — el texto lo dice con todas
                    las letras, y cambia solo según el estado. */}
                <Group gap={4} wrap="nowrap" style={{ flexShrink: 0 }}>
                  <Text size="sm" fw={500} c="red.5">
                    {sanidadAbierta ? 'Ocultar detalle' : 'Ver detalle'}
                  </Text>
                  <IconChevronDown
                    size={18}
                    stroke={2}
                    aria-hidden
                    style={{
                      transition: 'transform 150ms ease',
                      transform: sanidadAbierta ? 'rotate(180deg)' : undefined,
                    }}
                  />
                </Group>
              </Group>
            </UnstyledButton>

            <Collapse in={sanidadAbierta}>
              <Stack gap={0} pt="sm">
                {vencidasSanidad.map((v, i) => (
              <Group key={`${v.caballoId}-${v.tipo}`} align="stretch" gap="sm" wrap="nowrap">
                <Stack
                  align="center" gap={4}
                  style={{ flexShrink: 0, paddingTop: 20, width: 12 }}
                >
                  <Box
                    style={{
                      width: 12, height: 12, borderRadius: '50%', flexShrink: 0,
                      background: 'var(--mantine-color-red-6)',
                    }}
                  />
                  {i < vencidasSanidad.length - 1 && (
                    <Box style={{ width: 2, flex: 1, background: 'var(--mantine-color-gray-2)' }} />
                  )}
                </Stack>

                <Paper
                  withBorder radius="md" p="sm" mb={10}
                  onClick={() => onVerFicha(v.caballoId)}
                  style={{
                    flex: 1, minWidth: 0, cursor: 'pointer',
                    // Blanco y no red-0: el contenedor entero ya es red-0
                    // ahora, y con el mismo tono las tarjetas se mezclaban
                    // con el fondo y perdían la forma de tarjeta.
                    background: 'var(--mantine-color-white)',
                    borderLeft: '3px solid var(--mantine-color-red-6)',
                  }}
                >
                  <Group justify="space-between" wrap="nowrap" gap="sm">
                    <Box style={{ minWidth: 0 }}>
                      <Text fw={700} c="marino.6" truncate>{v.caballoNombre}</Text>
                      <Text size="sm" c="dimmed">
                        {LABEL_SANIDAD[v.tipo]} vencida {textoAtraso(v.diasDesde ?? 0)}
                      </Text>
                    </Box>
                    <Badge color="red" variant="light" style={{ flexShrink: 0 }}>
                      Vencida
                    </Badge>
                  </Group>
                </Paper>
              </Group>
                ))}
              </Stack>
            </Collapse>
          </Paper>
        )}

        {loading ? (
          <Center py="xl"><Loader /></Center>
        ) : visibles.length === 0 ? (
          <Center py="xl">
            <Stack align="center" gap="xs">
              {/* "No hay tareas" y "ninguna coincide" no son lo mismo: con el
                  primer mensaje, alguien con un filtro puesto cree que se le
                  borraron. */}
              <Text c="dimmed" ta="center">
                {hayFiltro
                  ? 'Ninguna tarea coincide con la búsqueda.'
                  : soloPendientes
                    ? 'No hay tareas pendientes.'
                    : 'No hay tareas cargadas.'}
              </Text>
              {hayFiltro && (
                <Button
                  variant="light"
                  onClick={() => { setBusqueda(''); setPeriodo(periodoInicial('todas')); }}
                >
                  Limpiar búsqueda
                </Button>
              )}
            </Stack>
          </Center>
        ) : (
          <Stack gap={0}>
            {visibles.map((t, i) => {
              const urg = urgenciaTarea(t);
              // Un encabezado por día ("Hoy", "Martes 18/08/2026") en vez de
              // repetir la fecha en cada fila: mismo criterio que el Registro
              // de actividad, reusando su etiqueta para que "Hoy" y "Ayer"
              // signifiquen lo mismo en toda la app.
              const nuevoDia = i === 0 || visibles[i - 1].fecha_programada !== t.fecha_programada;
              // La línea sólo une tareas del MISMO día: cruzar el encabezado
              // del día siguiente sugeriría que ese día sigue el hilo de éste.
              const siguiente = visibles[i + 1];
              const sigueLaLinea = siguiente?.fecha_programada === t.fecha_programada;
              // Color del punto: la urgencia ya es un semáforo confiable en
              // toda la app. El tipo NO se usa acá porque es texto libre
              // (agenda.tipo) y pintarlo por categoría inventaría una que no
              // existe en la base.
              const colorPunto = t.completado ? 'gray.4' : `${colorUrgencia[urg]}.6`;
              const tinte = !t.completado
                ? (urg === 'vencida' ? 'red' : urg === 'proxima' ? 'orange' : undefined)
                : undefined;

              return (
                <div key={t.id}>
                  {nuevoDia && (
                    <Text fw={700} size="sm" c="dimmed" mt={i === 0 ? 0 : 'md'} mb={6}>
                      {etiquetaDeDia(t.fecha_programada, hoy)}
                    </Text>
                  )}
                  <Group align="stretch" gap="sm" wrap="nowrap">
                    {/* Riel de la línea de tiempo: un punto por tarea, unido
                        al siguiente mientras sea del mismo día. */}
                    <Stack
                      align="center" gap={4}
                      style={{ flexShrink: 0, paddingTop: 20, width: 12 }}
                    >
                      <Box
                        style={{
                          width: 12, height: 12, borderRadius: '50%', flexShrink: 0,
                          background: `var(--mantine-color-${colorPunto.replace('.', '-')})`,
                        }}
                      />
                      {sigueLaLinea && (
                        <Box style={{ width: 2, flex: 1, background: 'var(--mantine-color-gray-2)' }} />
                      )}
                    </Stack>

                    <Paper
                      withBorder radius="md" p="sm" mb={10}
                      style={{
                        flex: 1, minWidth: 0,
                        background: tinte ? `var(--mantine-color-${tinte}-0)` : undefined,
                        borderLeft: tinte ? `3px solid var(--mantine-color-${tinte}-6)` : undefined,
                      }}
                    >
                      <Group wrap="nowrap" gap="sm" align="center">
                        {/* `flexShrink: 0` en el wrapper: sin esto, en una
                            pantalla angosta con un título largo el checkbox
                            se puede comprimir por debajo de 44px — mismo
                            resguardo que ya usa `ItemLista` en su slot
                            `izquierda`. */}
                        <Box style={{ flexShrink: 0 }}>
                          <Tooltip
                            label={t.completado ? 'Marcar como pendiente' : 'Marcar como completada'}
                            openDelay={300}
                          >
                            <Checkbox
                              // 44px reales de área de toque: el input es el
                              // target, el padding alrededor no lo sería.
                              size="2.75rem"
                              radius="sm"
                              color="verde"
                              checked={t.completado}
                              onChange={() => handleToggle(t)}
                              aria-label={t.completado ? 'Marcar como pendiente' : 'Marcar como completada'}
                              classNames={{ input: classes.checkboxInput }}
                            />
                          </Tooltip>
                        </Box>
                        <Box style={{ flex: 1, minWidth: 0 }}>
                          <Group gap={8} wrap="wrap">
                            <Text
                              fw={700}
                              c={t.completado ? 'dimmed' : undefined}
                              td={t.completado ? 'line-through' : undefined}
                            >
                              {t.titulo}
                            </Text>
                            {!t.completado && (
                              <Badge color={colorUrgencia[urg]} variant="light">
                                {labelUrgencia[urg]}
                              </Badge>
                            )}
                            {t.tipo && (
                              <Badge color="marino" variant="outline">{t.tipo}</Badge>
                            )}
                          </Group>
                          <Text size="sm" c="dimmed">
                            {textoCountdown(t)}
                            {t.caballos?.nombre && (
                              <>
                                {' · '}
                                {/* Mismo gesto que el Registro de actividad: el
                                    nombre del animal lleva a su ficha, no sólo
                                    lo nombra. `stopPropagation` no hace falta
                                    acá — a diferencia del checkbox y el
                                    tacho, esta fila no tiene un onClick
                                    propio del que haya que escaparle. */}
                                <Text
                                  component="span"
                                  c="marino.6"
                                  fw={600}
                                  style={{ cursor: 'pointer' }}
                                  onClick={() => onVerFicha(t.caballo_id!)}
                                >
                                  {t.caballos.nombre}
                                </Text>
                              </>
                            )}
                          </Text>
                          {t.descripcion && (
                            <Text size="sm" c="dimmed">{t.descripcion}</Text>
                          )}
                        </Box>
                        <Group gap={4} wrap="nowrap" style={{ flexShrink: 0 }}>
                          <ActionIcon
                            variant="subtle" color="marino"
                            onClick={() => handleAbrirEdicion(t)} aria-label="Editar tarea"
                          >
                            <IconPencil size={20} />
                          </ActionIcon>
                          <ActionIcon
                            variant="subtle" color="red"
                            onClick={() => handleEliminar(t.id)} aria-label="Eliminar tarea"
                          >
                            <IconTrash size={20} />
                          </ActionIcon>
                        </Group>
                      </Group>
                    </Paper>
                  </Group>
                </div>
              );
            })}
          </Stack>
        )}
      </Stack>

      <Modal opened={modalOpened} onClose={closeModal} title={editandoId ? 'Editar tarea' : 'Nueva tarea'}>
        <Stack gap="sm">
          <TextInput
            label="Título" required placeholder="Control veterinario"
            value={tForm.titulo}
            onChange={(e) => setCampo('titulo', e.currentTarget.value)}
            error={tErrores.titulo}
          />
          <TextInput
            label="Fecha programada" required type="date"
            value={tForm.fecha_programada}
            onChange={(e) => setCampo('fecha_programada', e.currentTarget.value)}
            error={tErrores.fecha_programada}
          />
          <TextInput
            label="Tipo"
            placeholder="Vacunación, Herrado, Control..."
            value={tForm.tipo}
            onChange={(e) => setCampo('tipo', e.currentTarget.value)}
            error={tErrores.tipo}
          />
          <Select
            label="Animal (opcional)"
            placeholder="Sin asignar"
            clearable
            data={caballos.filter(esCaballoActivo).map((c) => ({ value: c.id, label: c.nombre }))}
            value={tForm.caballo_id}
            onChange={(v) => setCampo('caballo_id', v)}
            error={tErrores.caballo_id}
          />
          <NumberInput
            label="Aviso previo (días)"
            description="Cuántos días antes de la fecha programada la tarea se resalta en naranja para avisarte con anticipación."
            min={0}
            value={Number(tForm.dias_anticipacion)}
            onChange={(v) => setCampo('dias_anticipacion', String(v ?? 3))}
            error={tErrores.dias_anticipacion}
          />
          <Textarea
            label="Descripción"
            placeholder="Notas adicionales..."
            minRows={2} autosize
            value={tForm.descripcion}
            onChange={(e) => setCampo('descripcion', e.currentTarget.value)}
            error={tErrores.descripcion}
          />
          <Group justify="flex-end" mt="xs">
            <Button variant="default" onClick={closeModal} disabled={tSaving}>Cancelar</Button>
            <Button loading={tSaving} onClick={handleGuardarTarea}>Guardar</Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}

export default AgendaView;
