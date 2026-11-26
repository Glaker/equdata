import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Badge,
  Box,
  Button,
  Center,
  Checkbox,
  Collapse,
  Group,
  Loader,
  Menu,
  Modal,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Textarea,
  ThemeIcon,
  Title,
  UnstyledButton,
} from '@mantine/core';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import dayjs from 'dayjs';
import {
  IconAlertTriangle, IconCalendar, IconCheck, IconChevronDown, IconChevronRight,
  IconChevronUp, IconClock, IconHorse, IconListCheck, IconPencil, IconPlus,
  IconSearch, IconTrash, IconX,
} from '@tabler/icons-react';
import { useAgenda } from '../hooks/useAgenda';
import { useCaballos } from '../hooks/useCaballos';
import { useSanidad } from '../hooks/useSanidad';
import { coincideEnCampos } from '../formato';
import { fechaCorta } from '../ficha';
import {
  LABEL_SANIDAD, calcularSanidad, soloVencidas, textoAtraso,
} from '../sanidad';
import {
  agruparTareas, describirFecha, fechaDeRapida, pasarUnDia, rapidaDeFecha,
  resumenDelDia,
} from '../agenda';
import type { FechaRapida, TonoFecha } from '../agenda';
import classes from './AgendaView.module.css';
import { esquemaTarea, validar } from '../validaciones';
import type { ErroresCampo } from '../validaciones';
import { esCaballoActivo } from '../types';
import type { AgendaItem } from '../types';

interface Props {
  campoId: string;
  /** Abre el formulario de alta al montar: atajo "Nueva tarea" desde Inicio. */
  abrirNuevaTarea?: boolean;
  /**
   * Abre la ficha del animal. El animal de la tarea es un BOTÓN que lleva a su
   * ficha, no un nombre suelto: mismo gesto que en el Registro de actividad.
   */
  onVerFicha: (caballoId: string) => void;
}

/** De a cuántas se despliegan las hechas. Se miran poco y crecen para siempre. */
const HECHAS_POR_TANDA = 20;

/** Aviso previo de una tarea nueva: el de siempre (ver `urgenciaTarea`). */
const ANTICIPACION_POR_DEFECTO = 3;

const COLOR_TONO: Record<TonoFecha, string> = {
  atrasada: 'red.7', hoy: 'orange.8', normal: 'gray.7',
};
const ICONO_TONO: Record<TonoFecha, typeof IconClock> = {
  atrasada: IconAlertTriangle, hoy: IconClock, normal: IconCalendar,
};

const OPCIONES_FECHA: [Exclude<FechaRapida, 'otra'> | 'otra', string][] = [
  ['hoy', 'Hoy'], ['manana', 'Mañana'], ['semana', 'En una semana'], ['otra', 'Otra fecha'],
];

interface FormTarea {
  titulo: string;
  descripcion: string;
  rapida: FechaRapida;
  /** La fecha elegida en el almanaque cuando `rapida` es "otra". */
  fechaOtra: string;
  sobreAnimal: boolean;
  caballo_id: string | null;
}

const formVacio = (hoy: string): FormTarea => ({
  titulo: '', descripcion: '', rapida: 'hoy', fechaOtra: hoy, sobreAnimal: false, caballo_id: null,
});

/**
 * Agenda: las tareas del campo. Rediseño del 26/11/2026 tomando como base la
 * Agenda de RodeoControl (pedido de Gero).
 *
 * Lo que se viene a preguntar acá es "¿qué tengo atrasado y qué hay hoy?". La
 * versión anterior era una lista plana ordenada por fecha con cuatro filtros
 * arriba (una tira de siete días, el buscador, el selector de período y la
 * casilla de "sólo pendientes"): para contestar había que leer las fechas una
 * por una, y en el celular la primera tarea arrancaba a media pantalla.
 *
 * Ahora: el estado del día en una línea abajo del título, las tareas en
 * secciones por cercanía (`agruparTareas`), cada una con sus acciones con
 * nombre, y las hechas plegadas al final — nunca mezcladas con las
 * pendientes. El buscador aparece recién cuando hay tantas que hace falta.
 */
function AgendaView({ campoId, abrirNuevaTarea, onVerFicha }: Props) {
  const {
    tareas, loading, fetchAgenda, addTarea, updateTarea, toggleCompletado, deleteTarea,
  } = useAgenda();
  const { caballos, fetchCaballos } = useCaballos();
  const { eventosSanidad, fetchSanidad } = useSanidad();

  useEffect(() => {
    void fetchAgenda(campoId);
    void fetchCaballos(campoId);
    void fetchSanidad(campoId);
  }, [campoId]);

  // Mismo corte que el AppShell: en el celular el formulario va a pantalla
  // completa, como en RodeoControl — en una ventana chica el teclado tapa la
  // mitad y el botón de guardar queda abajo de todo.
  const enCelular = useMediaQuery('(max-width: 48em)', false, { getInitialValueInEffect: false });

  const hoy = dayjs().format('YYYY-MM-DD');
  const [busqueda, setBusqueda] = useState('');
  const [hechasVisibles, setHechasVisibles] = useState(0);
  const [aBorrar, setABorrar] = useState<AgendaItem | null>(null);
  const [borrando, setBorrando] = useState(false);
  // Arranca plegada: la sanidad vencida importa, pero desplegada y siempre
  // arriba le gana el primer vistazo a las tareas de hoy.
  const [sanidadAbierta, { toggle: toggleSanidad }] = useDisclosure(false);

  // Editor (alta y edición)
  const [editorAbierto, { open: abrirEditor, close: cerrarEditor }] = useDisclosure();
  const [editando, setEditando] = useState<AgendaItem | null>(null);
  const [form, setForm] = useState<FormTarea>(() => formVacio(hoy));
  const [errores, setErrores] = useState<ErroresCampo>({});
  const [guardando, setGuardando] = useState(false);

  const fechaElegida = form.rapida === 'otra' ? form.fechaOtra : fechaDeRapida(form.rapida, hoy);

  const abrirNueva = () => {
    setEditando(null);
    setForm(formVacio(hoy));
    setErrores({});
    abrirEditor();
  };

  const abrirEdicion = (t: AgendaItem) => {
    setEditando(t);
    setForm({
      titulo: t.titulo,
      descripcion: t.descripcion ?? '',
      rapida: rapidaDeFecha(t.fecha_programada, hoy),
      fechaOtra: t.fecha_programada,
      sobreAnimal: !!t.caballo_id,
      caballo_id: t.caballo_id ?? null,
    });
    setErrores({});
    abrirEditor();
  };

  // Llegada desde el atajo "Nueva tarea" de Inicio: el formulario ya abierto.
  useEffect(() => {
    if (abrirNuevaTarea) abrirNueva();
  }, []);

  const setCampo = <K extends keyof FormTarea>(campo: K, valor: FormTarea[K]) => {
    setForm((p) => ({ ...p, [campo]: valor }));
    // Editar un campo borra su error: dejar el rojo puesto mientras se
    // corrige hace pensar que no se arregla con nada.
    setErrores((p) => {
      const { [campo]: _, ...resto } = p;
      void _;
      return resto;
    });
  };

  // ── Lo que se muestra ──
  const coincide = (t: AgendaItem) =>
    coincideEnCampos(busqueda, [t.titulo, t.descripcion, t.tipo, t.caballos?.nombre]);

  const pendientes = tareas.filter((t) => !t.completado);
  const grupos = agruparTareas(pendientes.filter(coincide), hoy);
  const hechas = tareas
    .filter((t) => t.completado && coincide(t))
    .sort((a, b) => b.fecha_programada.localeCompare(a.fecha_programada));
  // El resumen NO depende del buscador: es "cómo estoy hoy".
  const resumen = resumenDelDia(pendientes, hoy);
  const hayBusqueda = busqueda.trim() !== '';
  // Con pocas tareas el buscador es un control más que no hace falta: se lee
  // la lista entera de un vistazo. Si hay algo escrito, se queda.
  const mostrarBuscador = tareas.length > 8 || hayBusqueda;
  const ningunaCoincide = hayBusqueda && Object.values(grupos).every((g) => g.length === 0);

  // Sanidad vencida: lo que NADIE se acordó de cargar, al lado de lo que
  // alguien sí cargó. Se deriva del historial de eventos y no tiene fecha
  // programada propia; respeta el buscador como todo lo demás.
  const vencidasSanidad = soloVencidas(
    calcularSanidad(caballos.filter(esCaballoActivo), eventosSanidad),
  ).filter((v) => coincideEnCampos(busqueda, [v.caballoNombre, LABEL_SANIDAD[v.tipo]]));

  // ── Acciones ──
  const payloadDe = (t: AgendaItem, cambios: Partial<{ fecha_programada: string }> = {}) => ({
    establecimiento_id: campoId,
    titulo: t.titulo,
    descripcion: t.descripcion ?? undefined,
    fecha_programada: cambios.fecha_programada ?? t.fecha_programada,
    tipo: t.tipo ?? undefined,
    caballo_id: t.caballo_id ?? null,
    dias_anticipacion: t.dias_anticipacion,
  });

  /** "hoy", "mañana", "el Jue 27/11": para los avisos. */
  const paraCuando = (fecha: string) => {
    const { texto } = describirFecha(fecha, hoy);
    return texto === 'Hoy' || texto === 'Mañana' ? texto.toLowerCase() : `el ${texto}`;
  };

  const tildar = async (t: AgendaItem, completado: boolean) => {
    const ok = await toggleCompletado(t.id, completado);
    if (!ok) return;
    void fetchAgenda(campoId);

    // Sólo al completar: la tarea sale de su sección en el acto, y un toque de
    // más no puede costar ir a buscarla a "Hechas". Al volverla a pendiente no
    // hace falta: reaparece sola, que es la dirección que no confunde.
    if (completado) {
      // Id propio: el "Deshacer" vive DENTRO del mensaje y necesita el id para
      // cerrar el aviso, que todavía no existiría si se esperara al retorno.
      const idAviso = `agenda-completada-${t.id}`;
      notifications.show({
        id: idAviso,
        // Verde OSCURO y no el relleno clarito por defecto: este aviso tiene
        // una acción adentro y hay que poder verlo de reojo.
        styles: {
          root: {
            backgroundColor: 'var(--mantine-color-verde-7)',
            borderColor: 'var(--mantine-color-verde-8)',
          },
        },
        message: (
          <Group justify="space-between" wrap="nowrap" gap="sm">
            <Text size="sm" c="white" fw={600} lineClamp={2}>Hecha: {t.titulo}</Text>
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

  const pasarAManana = async (t: AgendaItem) => {
    const nueva = pasarUnDia(t.fecha_programada, hoy);
    const ok = await updateTarea(t.id, payloadDe(t, { fecha_programada: nueva }));
    if (!ok) return;
    notifications.show({ message: `"${t.titulo}" pasó para ${paraCuando(nueva)}.`, color: 'verde' });
    void fetchAgenda(campoId);
  };

  const confirmarBorrado = async () => {
    if (!aBorrar) return;
    setBorrando(true);
    const ok = await deleteTarea(aBorrar.id);
    setBorrando(false);
    if (!ok) return;
    notifications.show({ message: `Se borró "${aBorrar.titulo}".`, color: 'verde' });
    setABorrar(null);
    void fetchAgenda(campoId);
  };

  const guardar = async () => {
    const r = validar(esquemaTarea, {
      titulo: form.titulo,
      descripcion: form.descripcion,
      fecha_programada: fechaElegida,
      // El tipo y el aviso previo ya no se piden (ver el formulario), pero una
      // tarea vieja que los tenía los CONSERVA al editarla: borrarlos en
      // silencio sería perder un dato que alguien cargó.
      tipo: editando?.tipo ?? '',
      caballo_id: form.sobreAnimal ? form.caballo_id : null,
      dias_anticipacion: String(editando?.dias_anticipacion ?? ANTICIPACION_POR_DEFECTO),
    });
    // Eligió "Un animal" pero no cuál: guardarla sin animal sería contradecir
    // lo que marcó.
    const sinAnimal: ErroresCampo = form.sobreAnimal && !form.caballo_id
      ? { caballo_id: 'Elegí el animal, o marcá "No".' }
      : {};
    if (!r.ok || Object.keys(sinAnimal).length > 0) {
      setErrores({ ...(r.ok ? {} : r.errores), ...sinAnimal });
      return;
    }

    setGuardando(true);
    const payload = {
      establecimiento_id: campoId,
      titulo: r.datos.titulo,
      descripcion: r.datos.descripcion ?? undefined,
      fecha_programada: r.datos.fecha_programada,
      tipo: r.datos.tipo ?? undefined,
      caballo_id: r.datos.caballo_id,
      dias_anticipacion: r.datos.dias_anticipacion,
    };
    const ok = editando ? await updateTarea(editando.id, payload) : await addTarea(payload);
    setGuardando(false);
    if (!ok) return;

    notifications.show({
      message: editando ? 'Tarea guardada.' : `Tarea anotada para ${paraCuando(r.datos.fecha_programada)}.`,
      color: 'verde',
    });
    cerrarEditor();
    void fetchAgenda(campoId);
  };

  // ── Piezas ──
  // Funciones que devuelven JSX y NO componentes declarados acá adentro: un
  // componente definido dentro del render es un tipo nuevo en cada render, y
  // React lo desmonta y lo vuelve a montar — un menú "Opciones" abierto se
  // cerraría solo con cualquier actualización.

  const fechaEnPalabras = (fecha: string) => {
    const { texto, tono } = describirFecha(fecha, hoy);
    const Icono = ICONO_TONO[tono];
    return (
      <Group gap={6} wrap="nowrap" c={COLOR_TONO[tono]}>
        <Icono size={16} style={{ flexShrink: 0 }} />
        <Text size="sm" fw={tono === 'normal' ? 500 : 700}>{texto}</Text>
      </Group>
    );
  };

  /** Las acciones de una tarea, con su nombre escrito: nada de íconos sueltos. */
  const opciones = (t: AgendaItem) => {
    const yaVaTarde = t.fecha_programada <= hoy;
    return (
      <Menu position="bottom-end" shadow="md" withArrow>
        <Menu.Target>
          <Button size="sm" variant="subtle" color="gray" rightSection={<IconChevronDown size={16} />}>
            Opciones
          </Button>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item leftSection={<IconClock size={18} />} onClick={() => void pasarAManana(t)}>
            {yaVaTarde ? 'Pasar a mañana' : 'Pasar un día más tarde'}
          </Menu.Item>
          <Menu.Item leftSection={<IconPencil size={18} />} onClick={() => abrirEdicion(t)}>
            Cambiar fecha o editar
          </Menu.Item>
          <Menu.Divider />
          <Menu.Item color="red" leftSection={<IconTrash size={18} />} onClick={() => setABorrar(t)}>
            Borrar
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
    );
  };

  const tareaCard = (t: AgendaItem) => {
    const { tono } = describirFecha(t.fecha_programada, hoy);
    // El borde de color dice lo mismo que la fecha en palabras —nunca va solo—
    // y hace que lo atrasado se encuentre bajando rápido por la lista.
    const borde = tono === 'atrasada'
      ? 'var(--mantine-color-red-6)'
      : tono === 'hoy' ? 'var(--mantine-color-orange-6)' : undefined;
    return (
      <Paper key={t.id} withBorder radius="md" p="sm" style={borde ? { borderLeft: `4px solid ${borde}` } : undefined}>
        <Group align="flex-start" wrap="nowrap" gap="sm">
          {/* 44px reales de área de toque: el input es el blanco, el padding
              alrededor no lo sería. `flexShrink: 0` para que un título largo
              no lo comprima. */}
          <Box style={{ flexShrink: 0 }}>
            <Checkbox
              size="2.75rem"
              radius="sm"
              color="verde"
              checked={false}
              onChange={() => void tildar(t, true)}
              aria-label={`Marcar como hecha: ${t.titulo}`}
              classNames={{ input: classes.checkboxInput }}
            />
          </Box>
          <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
            <Text fw={700} lh={1.3} style={{ overflowWrap: 'anywhere' }}>{t.titulo}</Text>
            {fechaEnPalabras(t.fecha_programada)}
            {t.descripcion && (
              <Text size="sm" c="gray.7" style={{ whiteSpace: 'pre-wrap' }}>{t.descripcion}</Text>
            )}
            {/* Las tareas viejas pueden traer un tipo escrito a mano: se
                muestra para no perderlo, pero el formulario ya no lo pide. */}
            {t.tipo && (
              <Badge color="marino" variant="outline" style={{ textTransform: 'none', alignSelf: 'flex-start' }}>
                {t.tipo}
              </Badge>
            )}
            <Group gap="xs" justify="space-between" mt={4} wrap="wrap">
              {t.caballos?.nombre && t.caballo_id ? (
                <Button
                  size="sm"
                  variant="light"
                  leftSection={<IconHorse size={16} />}
                  rightSection={<IconChevronRight size={14} />}
                  onClick={() => onVerFicha(t.caballo_id!)}
                >
                  {t.caballos.nombre}
                </Button>
              ) : <span />}
              {opciones(t)}
            </Group>
          </Stack>
        </Group>
      </Paper>
    );
  };

  const seccion = (titulo: string, lista: AgendaItem[], color: string, icono: ReactNode) => {
    if (lista.length === 0) return null;
    return (
      <Stack gap="xs">
        <Group gap="xs" mt="xs">
          <ThemeIcon size={32} radius="md" variant="light" color={color}>{icono}</ThemeIcon>
          <Text fw={700}>{titulo}</Text>
          <Text size="sm" c="gray.7">({lista.length})</Text>
        </Group>
        {lista.map(tareaCard)}
      </Stack>
    );
  };

  const botonNueva = (
    <Button
      size="md"
      leftSection={<IconPlus size={20} />}
      onClick={abrirNueva}
      fullWidth={enCelular}
    >
      Nueva tarea
    </Button>
  );

  // ── Pantalla ──
  return (
    <>
      {/* Con ancho máximo: en un monitor ancho cada tarjeta medía 1600px y
          "Opciones" quedaba a un metro del título que acompaña. Una tarea se
          lee de un vistazo, como una lista, no como una planilla. */}
      <Stack gap="md" maw={960}>
        <Group justify="space-between" align="center" wrap="wrap" gap="sm">
          <Stack gap={2}>
            <Title order={2} fz={{ base: '1.6rem', md: '2rem' }} lh={1.1}>Agenda</Title>
            <Text c="gray.7">{loading && tareas.length === 0 ? 'Cargando…' : resumen}</Text>
          </Stack>
          {!enCelular && botonNueva}
        </Group>
        {enCelular && botonNueva}

        {/* Sanidad vencida, plegada: importa, pero desplegada de entrada le
            gana el primer vistazo a las tareas de hoy. Todo el encabezado es
            área de toque, y dice con palabras qué pasa al tocarlo. */}
        {vencidasSanidad.length > 0 && (
          <Paper
            withBorder radius="md" p="sm"
            style={{ borderColor: 'var(--mantine-color-red-3)', background: 'var(--mantine-color-red-0)' }}
          >
            <UnstyledButton onClick={toggleSanidad} aria-expanded={sanidadAbierta} style={{ width: '100%' }}>
              <Group justify="space-between" wrap="nowrap">
                <Group gap="xs" wrap="nowrap">
                  <Badge color="red" circle>{vencidasSanidad.length}</Badge>
                  <Text fw={700} c="red.8">
                    {vencidasSanidad.length === 1 ? 'Práctica sanitaria vencida' : 'Prácticas sanitarias vencidas'}
                  </Text>
                </Group>
                <Group gap={4} wrap="nowrap" style={{ flexShrink: 0 }}>
                  <Text size="sm" fw={500} c="red.8">{sanidadAbierta ? 'Ocultar' : 'Ver detalle'}</Text>
                  <IconChevronDown
                    size={18}
                    aria-hidden
                    style={{ transition: 'transform 150ms ease', transform: sanidadAbierta ? 'rotate(180deg)' : undefined }}
                  />
                </Group>
              </Group>
            </UnstyledButton>
            <Collapse in={sanidadAbierta}>
              <Stack gap="xs" pt="sm">
                {vencidasSanidad.map((v) => (
                  <UnstyledButton
                    key={`${v.caballoId}-${v.tipo}`}
                    onClick={() => onVerFicha(v.caballoId)}
                    style={{
                      background: 'var(--mantine-color-white)',
                      border: '1px solid var(--mantine-color-gray-3)',
                      borderLeft: '3px solid var(--mantine-color-red-6)',
                      borderRadius: 'var(--mantine-radius-md)',
                      padding: 'var(--mantine-spacing-sm)',
                      minHeight: 48,
                    }}
                  >
                    <Group justify="space-between" wrap="nowrap" gap="sm">
                      <Box style={{ minWidth: 0 }}>
                        <Text fw={700} c="marino.6" truncate>{v.caballoNombre}</Text>
                        <Text size="sm" c="gray.7">
                          {LABEL_SANIDAD[v.tipo]} vencida {textoAtraso(v.diasDesde ?? 0)}
                        </Text>
                      </Box>
                      <IconChevronRight size={18} color="var(--mantine-color-gray-6)" style={{ flexShrink: 0 }} />
                    </Group>
                  </UnstyledButton>
                ))}
              </Stack>
            </Collapse>
          </Paper>
        )}

        {mostrarBuscador && (
          <TextInput
            aria-label="Buscar tarea o animal"
            placeholder="Buscar tarea o animal"
            leftSection={<IconSearch size={18} />}
            value={busqueda}
            onChange={(e) => setBusqueda(e.currentTarget.value)}
            rightSection={hayBusqueda ? (
              <IconX
                size={18}
                role="button"
                aria-label="Borrar búsqueda"
                style={{ cursor: 'pointer' }}
                onClick={() => setBusqueda('')}
              />
            ) : undefined}
          />
        )}

        {loading && tareas.length === 0 ? (
          <Center py="xl">
            <Stack align="center" gap="xs">
              <Loader />
              <Text size="sm" c="dimmed">Cargando las tareas…</Text>
            </Stack>
          </Center>
        ) : pendientes.length === 0 && !hayBusqueda ? (
          /* "Estás al día" y no "No hay tareas": sin pendientes es una buena
             noticia, y el texto dice cómo anotar la próxima. */
          <Paper withBorder radius="md" p="xl">
            <Stack align="center" gap="xs">
              <ThemeIcon size={56} radius="xl" color="verde" variant="light"><IconCheck size={28} /></ThemeIcon>
              <Text fw={700} size="lg">Estás al día</Text>
              <Text size="sm" c="gray.7" ta="center">
                No tenés tareas pendientes. Con "Nueva tarea" anotás algo para hacer después.
              </Text>
            </Stack>
          </Paper>
        ) : (
          <Stack gap="sm">
            {seccion('Atrasadas', grupos.atrasadas, 'red', <IconAlertTriangle size={18} />)}
            {seccion('Hoy', grupos.hoy, 'orange', <IconClock size={18} />)}
            {seccion('Mañana', grupos.manana, 'marino', <IconCalendar size={18} />)}
            {seccion('Esta semana', grupos.semana, 'marino', <IconCalendar size={18} />)}
            {seccion('Más adelante', grupos.masAdelante, 'gray', <IconCalendar size={18} />)}
            {ningunaCoincide && (
              <Paper withBorder radius="md" p="md">
                <Stack align="center" gap="xs">
                  <Text c="gray.7" ta="center">Ninguna tarea pendiente coincide con "{busqueda.trim()}".</Text>
                  <Button variant="light" onClick={() => setBusqueda('')}>Ver todas</Button>
                </Stack>
              </Paper>
            )}
          </Stack>
        )}

        {/* Las hechas, plegadas al final: siempre a un toque y nunca mezcladas
            con las pendientes. Reemplaza a la casilla "Mostrar sólo
            pendientes", que al destildarla metía lo hecho en el medio. */}
        {hechas.length > 0 && (
          <Stack gap="xs" mt="xs">
            <Button
              variant="default"
              fullWidth
              justify="space-between"
              leftSection={<IconListCheck size={18} />}
              rightSection={hechasVisibles > 0 ? <IconChevronUp size={18} /> : <IconChevronDown size={18} />}
              onClick={() => setHechasVisibles((v) => (v > 0 ? 0 : HECHAS_POR_TANDA))}
              aria-expanded={hechasVisibles > 0}
            >
              Hechas ({hechas.length})
            </Button>
            {hechas.slice(0, hechasVisibles).map((t) => (
              /* Sin `opacity`: lo hecho se distingue por la casilla tildada,
                 el tachado y el fondo gris, nunca bajando el contraste. */
              <Paper key={t.id} withBorder radius="md" p="sm" bg="gray.0">
                <Group align="center" wrap="nowrap" gap="sm">
                  <Box style={{ flexShrink: 0 }}>
                    <Checkbox
                      size="2.75rem"
                      radius="sm"
                      color="verde"
                      checked
                      onChange={() => void tildar(t, false)}
                      aria-label={`Volver a pendiente: ${t.titulo}`}
                      classNames={{ input: classes.checkboxInput }}
                    />
                  </Box>
                  <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
                    <Text fw={700} c="gray.7" td="line-through" style={{ overflowWrap: 'anywhere' }}>{t.titulo}</Text>
                    <Text size="sm" c="gray.7">
                      Era para el {fechaCorta(t.fecha_programada)}
                      {t.caballos?.nombre ? ` · ${t.caballos.nombre}` : ''}
                    </Text>
                  </Stack>
                  <Button
                    size="sm"
                    variant="subtle"
                    color="red"
                    leftSection={<IconTrash size={16} />}
                    onClick={() => setABorrar(t)}
                    style={{ flexShrink: 0 }}
                  >
                    Borrar
                  </Button>
                </Group>
              </Paper>
            ))}
            {hechasVisibles > 0 && hechasVisibles < hechas.length && (
              <Button variant="subtle" color="gray" onClick={() => setHechasVisibles((v) => v + HECHAS_POR_TANDA)}>
                Ver {Math.min(HECHAS_POR_TANDA, hechas.length - hechasVisibles)} más
              </Button>
            )}
          </Stack>
        )}
      </Stack>

      {/* Borrar pide confirmación: es definitivo, y el botón estaba a 4px del
          de editar. Los botones dicen qué hacen, no "Sí" / "No". */}
      <Modal
        opened={aBorrar !== null}
        onClose={() => setABorrar(null)}
        title={<Text fw={700}>Borrar la tarea</Text>}
        centered
        size="sm"
      >
        <Stack>
          <Text size="sm">
            Se borra <strong>"{aBorrar?.titulo}"</strong> de la agenda. No se puede recuperar.
          </Text>
          <Group grow mt="sm">
            <Button variant="default" onClick={() => setABorrar(null)} disabled={borrando}>Cancelar</Button>
            {/* "Sí, borrar" (regla 1.2 de la skill de diseño): el título ya dice
                qué se borra, y "Borrar la tarea" no entraba en media ventana de
                360px. */}
            <Button color="red.9" loading={borrando} onClick={() => void confirmarBorrado()}>
              Sí, borrar
            </Button>
          </Group>
        </Stack>
      </Modal>

      {/* Alta y edición. A pantalla completa en el celular, y no se cierra
          tocando afuera si ya hay algo escrito: un toque de más en el fondo
          perdía el formulario entero. */}
      <Modal
        opened={editorAbierto}
        onClose={cerrarEditor}
        closeOnClickOutside={!form.titulo.trim()}
        fullScreen={enCelular}
        centered
        title={<Text fw={700} size="lg">{editando ? 'Editar tarea' : 'Nueva tarea'}</Text>}
      >
        <Stack gap="md">
          <TextInput
            label="¿Qué hay que hacer?"
            placeholder="Ej: Vacunar las potrancas"
            required
            data-autofocus
            value={form.titulo}
            onChange={(e) => setCampo('titulo', e.currentTarget.value)}
            error={errores.titulo}
          />

          {/* La fecha en cuatro botones: la mayoría de las tareas son para
              hoy, mañana o la semana que viene, y elegir eso en un almanaque
              son tres toques. El almanaque aparece sólo con "Otra fecha". */}
          <Stack gap={6}>
            <Text size="sm" fw={500}>¿Para cuándo?</Text>
            <SimpleGrid cols={2} spacing="xs">
              {OPCIONES_FECHA.map(([valor, etiqueta]) => (
                <Button
                  key={valor}
                  variant={form.rapida === valor ? 'filled' : 'default'}
                  onClick={() => setCampo('rapida', valor)}
                  aria-pressed={form.rapida === valor}
                >
                  {etiqueta}
                </Button>
              ))}
            </SimpleGrid>
            {form.rapida === 'otra' ? (
              <TextInput
                aria-label="Fecha"
                type="date"
                value={form.fechaOtra}
                onChange={(e) => setCampo('fechaOtra', e.currentTarget.value)}
                error={errores.fecha_programada}
              />
            ) : (
              <Text size="sm" c="gray.7">
                {describirFecha(fechaElegida, hoy).texto} · {fechaCorta(fechaElegida)}
              </Text>
            )}
          </Stack>

          <Stack gap={6}>
            <Text size="sm" fw={500}>¿Es sobre un animal?</Text>
            <SimpleGrid cols={2} spacing="xs">
              <Button
                variant={!form.sobreAnimal ? 'filled' : 'default'}
                onClick={() => { setCampo('sobreAnimal', false); setCampo('caballo_id', null); }}
                aria-pressed={!form.sobreAnimal}
              >
                No
              </Button>
              <Button
                variant={form.sobreAnimal ? 'filled' : 'default'}
                onClick={() => setCampo('sobreAnimal', true)}
                aria-pressed={form.sobreAnimal}
              >
                Sí, un animal
              </Button>
            </SimpleGrid>
            {form.sobreAnimal && (
              <Select
                label="¿Qué animal?"
                placeholder="Escribí el nombre"
                searchable
                // Los activos, más el que ya tenía la tarea aunque se haya dado
                // de baja: si no, editar la tarea le borraría el animal.
                data={caballos
                  .filter((c) => esCaballoActivo(c) || c.id === form.caballo_id)
                  .map((c) => ({ value: c.id, label: c.nombre }))}
                value={form.caballo_id}
                onChange={(v) => setCampo('caballo_id', v)}
                nothingFoundMessage="Ningún animal con ese nombre"
                error={errores.caballo_id}
              />
            )}
          </Stack>

          <Textarea
            label="Detalle (opcional)"
            placeholder="Lo que haga falta recordar"
            minRows={2}
            autosize
            maxRows={6}
            value={form.descripcion}
            onChange={(e) => setCampo('descripcion', e.currentTarget.value)}
            error={errores.descripcion}
          />

          <Button size="md" fullWidth loading={guardando} onClick={() => void guardar()}>
            Guardar tarea
          </Button>
        </Stack>
      </Modal>
    </>
  );
}

export default AgendaView;
