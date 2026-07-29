import { useEffect, useState } from 'react';
import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Center,
  Checkbox,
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
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import dayjs from 'dayjs';
import { IconPlus, IconTrash } from '@tabler/icons-react';
import { useAgenda } from '../hooks/useAgenda';
import { useCaballos } from '../hooks/useCaballos';
import { esCaballoActivo } from '../types';
import type { AgendaItem } from '../types';

interface Props {
  campoId: string;
}

type Urgencia = 'vencida' | 'proxima' | 'futura';

const colorUrgencia: Record<Urgencia, string> = {
  vencida: 'red',
  proxima: 'orange',
  futura: 'marino',
};

const labelUrgencia: Record<Urgencia, string> = {
  vencida: 'Vencida',
  proxima: 'Próxima',
  futura: 'Programada',
};

function urgencia(t: AgendaItem): Urgencia {
  const hoy = dayjs().startOf('day');
  const fecha = dayjs(t.fecha_programada + 'T00:00:00');
  const diff = fecha.diff(hoy, 'day');
  if (diff < 0) return 'vencida';
  if (diff <= t.dias_anticipacion) return 'proxima';
  return 'futura';
}

function textoCountdown(t: AgendaItem): string {
  const hoy = dayjs().startOf('day');
  const diff = dayjs(t.fecha_programada + 'T00:00:00').diff(hoy, 'day');
  if (diff === 0) return 'Vence hoy';
  if (diff > 0) return `Vence en ${diff} día${diff === 1 ? '' : 's'}`;
  return `Vencida hace ${Math.abs(diff)} día${Math.abs(diff) === 1 ? '' : 's'}`;
}

function AgendaView({ campoId }: Props) {
  const { tareas, loading, fetchAgenda, addTarea, toggleCompletado, deleteTarea } = useAgenda();
  const { caballos, fetchCaballos } = useCaballos();

  useEffect(() => {
    void fetchAgenda(campoId);
  }, [campoId]);

  useEffect(() => {
    void fetchCaballos(campoId);
  }, [campoId]);

  const [soloPendientes, setSoloPendientes] = useState(true);

  const visibles = (soloPendientes ? tareas.filter((t) => !t.completado) : tareas)
    .slice()
    .sort((a, b) => {
      if (a.completado !== b.completado) return a.completado ? 1 : -1;
      return dayjs(a.fecha_programada + 'T00:00:00').diff(dayjs(b.fecha_programada + 'T00:00:00'));
    });

  const [modalOpened, { open: openModal, close: closeModal }] = useDisclosure();
  const [tForm, setTForm] = useState({
    titulo: '',
    descripcion: '',
    fecha_programada: dayjs().format('YYYY-MM-DD'),
    tipo: '',
    caballo_id: null as string | null,
    dias_anticipacion: '3' as string,
  });
  const [tSaving, setTSaving] = useState(false);

  const handleGuardarTarea = async () => {
    if (tForm.titulo.trim() === '') {
      notifications.show({ message: 'El título es obligatorio.', color: 'red' });
      return;
    }
    if (tForm.fecha_programada === '') {
      notifications.show({ message: 'La fecha es obligatoria.', color: 'red' });
      return;
    }

    setTSaving(true);
    const ok = await addTarea({
      establecimiento_id: campoId,
      titulo: tForm.titulo.trim(),
      descripcion: tForm.descripcion.trim() || undefined,
      fecha_programada: tForm.fecha_programada,
      tipo: tForm.tipo.trim() || undefined,
      caballo_id: tForm.caballo_id,
      dias_anticipacion: Number(tForm.dias_anticipacion) || 3,
    });
    setTSaving(false);

    if (ok) {
      notifications.show({ message: 'Tarea creada', color: 'verde' });
      closeModal();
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
          <Button leftSection={<IconPlus size={16} />} onClick={openModal}>
            Nueva tarea
          </Button>
        </Group>

        <Group>
          <Checkbox
            label="Mostrar solo pendientes"
            checked={soloPendientes}
            onChange={(e) => setSoloPendientes(e.currentTarget.checked)}
          />
        </Group>

        {loading ? (
          <Center py="xl"><Loader /></Center>
        ) : visibles.length === 0 ? (
          <Center py="xl">
            <Text c="dimmed">
              {soloPendientes ? 'No hay tareas pendientes.' : 'No hay tareas cargadas.'}
            </Text>
          </Center>
        ) : (
          <Stack gap="xs">
            {visibles.map((t) => {
              const urg = urgencia(t);
              return (
                <Paper
                  withBorder p="sm" radius="md" key={t.id}
                  style={{ opacity: t.completado ? 0.55 : 1 }}
                >
                  <Group justify="space-between" wrap="nowrap">
                    <Group gap="sm" wrap="nowrap" style={{ flex: 1, minWidth: 0 }}>
                      <Checkbox
                        checked={t.completado}
                        onChange={() => handleToggle(t)}
                      />
                      <Box style={{ minWidth: 0 }}>
                        <Group gap={6}>
                          <Text
                            fw={500} size="sm"
                            td={t.completado ? 'line-through' : undefined}
                          >
                            {t.titulo}
                          </Text>
                          {!t.completado && (
                            <Badge color={colorUrgencia[urg]} variant="light" size="sm">
                              {labelUrgencia[urg]}
                            </Badge>
                          )}
                          {t.tipo && (
                            <Badge color="marino" variant="outline" size="sm">
                              {t.tipo}
                            </Badge>
                          )}
                        </Group>
                        <Text size="xs" c="dimmed">
                          {dayjs(t.fecha_programada + 'T00:00:00').format('DD/MM/YYYY')} · {textoCountdown(t)}
                          {t.caballos?.nombre && ` · ${t.caballos.nombre}`}
                        </Text>
                        {t.descripcion && (
                          <Text size="xs" c="dimmed" mt={2}>{t.descripcion}</Text>
                        )}
                      </Box>
                    </Group>
                    <ActionIcon
                      variant="subtle" color="red" size="sm"
                      onClick={() => handleEliminar(t.id)} aria-label="Eliminar tarea"
                    >
                      <IconTrash size={16} />
                    </ActionIcon>
                  </Group>
                </Paper>
              );
            })}
          </Stack>
        )}
      </Stack>

      <Modal opened={modalOpened} onClose={closeModal} title="Nueva tarea">
        <Stack gap="sm">
          <TextInput
            label="Título" required placeholder="Control veterinario"
            value={tForm.titulo}
            onChange={(e) => {
              const titulo = e.currentTarget.value;
              setTForm((p) => ({ ...p, titulo }));
            }}
          />
          <TextInput
            label="Fecha programada" required type="date"
            value={tForm.fecha_programada}
            onChange={(e) => {
              const fecha_programada = e.currentTarget.value;
              setTForm((p) => ({ ...p, fecha_programada }));
            }}
          />
          <TextInput
            label="Tipo"
            placeholder="Vacunación, Herrado, Control..."
            value={tForm.tipo}
            onChange={(e) => {
              const tipo = e.currentTarget.value;
              setTForm((p) => ({ ...p, tipo }));
            }}
          />
          <Select
            label="Animal (opcional)"
            placeholder="Sin asignar"
            clearable
            data={caballos.filter(esCaballoActivo).map((c) => ({ value: c.id, label: c.nombre }))}
            value={tForm.caballo_id}
            onChange={(v) => setTForm((p) => ({ ...p, caballo_id: v }))}
          />
          <NumberInput
            label="Aviso previo (días)"
            description="Cuántos días antes de la fecha programada la tarea se resalta en naranja para avisarte con anticipación."
            min={0}
            value={Number(tForm.dias_anticipacion)}
            onChange={(v) => setTForm((p) => ({ ...p, dias_anticipacion: String(v ?? 3) }))}
          />
          <Textarea
            label="Descripción"
            placeholder="Notas adicionales..."
            minRows={2} autosize
            value={tForm.descripcion}
            onChange={(e) => {
              const descripcion = e.currentTarget.value;
              setTForm((p) => ({ ...p, descripcion }));
            }}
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
