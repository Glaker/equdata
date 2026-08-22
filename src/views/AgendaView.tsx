import { useEffect, useState } from 'react';
import {
  ActionIcon,
  Badge,
  Button,
  Center,
  Checkbox,
  Group,
  Loader,
  Modal,
  NumberInput,
  Select,
  Stack,
  Text,
  TextInput,
  Textarea,
  Title,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import dayjs from 'dayjs';
import { IconPencil, IconPlus, IconSearch, IconTrash, IconX } from '@tabler/icons-react';
import { useAgenda } from '../hooks/useAgenda';
import { useCaballos } from '../hooks/useCaballos';
import ItemLista, { Lista } from '../components/ItemLista';
import SelectorPeriodo from '../components/SelectorPeriodo';
import { coincideEnCampos } from '../formato';
import { enRango, periodoInicial, rangoDePeriodo } from '../periodo';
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
}

function AgendaView({ campoId, abrirNuevaTarea }: Props) {
  const { tareas, loading, fetchAgenda, addTarea, updateTarea, toggleCompletado, deleteTarea } = useAgenda();
  const { caballos, fetchCaballos } = useCaballos();

  useEffect(() => {
    void fetchAgenda(campoId);
  }, [campoId]);

  useEffect(() => {
    void fetchCaballos(campoId);
  }, [campoId]);

  const [soloPendientes, setSoloPendientes] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  // Arranca en "Todas": la agenda sirve para ver lo que VIENE. Si por defecto
  // filtrara al mes, la tarea del 3 del mes que viene desaparecería, que es
  // justo la que hay que tener presente.
  const [periodo, setPeriodo] = useState(() => periodoInicial('todas'));

  const rango = rangoDePeriodo(periodo);
  const hayBusqueda = busqueda.trim() !== '';
  const hayFiltro = hayBusqueda || periodo.tipo !== 'todas';

  const visibles = (soloPendientes ? tareas.filter((t) => !t.completado) : tareas)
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
    const ok = await toggleCompletado(t.id, !t.completado);
    if (ok) void fetchAgenda(campoId);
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
            opciones={['todas', 'hoy', 'semana', 'dia']}
          />
          <Checkbox
            size="lg"
            label="Mostrar solo pendientes"
            checked={soloPendientes}
            onChange={(e) => setSoloPendientes(e.currentTarget.checked)}
          />
        </Group>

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
          <Lista>
            {visibles.map((t) => {
              const urg = urgenciaTarea(t);
              return (
                <ItemLista
                  key={t.id}
                  primario={t.titulo}
                  tachado={t.completado}
                  badges={
                    <>
                      {!t.completado && (
                        <Badge color={colorUrgencia[urg]} variant="light">
                          {labelUrgencia[urg]}
                        </Badge>
                      )}
                      {t.tipo && (
                        <Badge color="marino" variant="outline">{t.tipo}</Badge>
                      )}
                    </>
                  }
                  secundario={
                    `${dayjs(t.fecha_programada + 'T00:00:00').format('DD/MM/YYYY')}`
                    + ` · ${textoCountdown(t)}`
                    + (t.caballos?.nombre ? ` · ${t.caballos.nombre}` : '')
                  }
                  terciario={t.descripcion ?? undefined}
                  izquierda={
                    <Checkbox
                      // 44px reales de área de toque: el input es el target,
                      // el padding alrededor no lo sería.
                      size="2.75rem"
                      radius="sm"
                      checked={t.completado}
                      onChange={() => handleToggle(t)}
                      aria-label={t.completado ? 'Marcar como pendiente' : 'Marcar como completada'}
                    />
                  }
                  derecha={
                    <Group gap={4} wrap="nowrap">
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
                  }
                />
              );
            })}
          </Lista>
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
