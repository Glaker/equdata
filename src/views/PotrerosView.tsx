import { useEffect, useState } from 'react';
import {
  ActionIcon,
  Badge,
  Button,
  Center,
  Group,
  Loader,
  Modal,
  NumberInput,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconEdit, IconPlus, IconTrash } from '@tabler/icons-react';
import { usePotreros } from '../hooks/usePotreros';
import { useCaballos } from '../hooks/useCaballos';
import { esCaballoActivo } from '../types';
import type { Potrero } from '../types';

interface Props {
  campoId: string;
}

function PotrerosView({ campoId }: Props) {
  const { potreros, loading, fetchPotreros, addPotrero, updatePotrero, deletePotrero } =
    usePotreros();
  const { caballos, fetchCaballos } = useCaballos();

  useEffect(() => {
    void fetchPotreros(campoId);
  }, [campoId]);

  useEffect(() => {
    void fetchCaballos(campoId);
  }, [campoId]);

  const conteoPorPotrero = (potreroId: string) =>
    caballos.filter((c) => esCaballoActivo(c) && c.potrero_id === potreroId).length;

  const [modalOpened, { open: openModal, close: closeModal }] = useDisclosure();
  const [editando, setEditando] = useState<Potrero | null>(null);
  const [pForm, setPForm] = useState({ nombre: '', hectareas: '' as string });
  const [pSaving, setPSaving] = useState(false);

  const abrirCrear = () => {
    setEditando(null);
    setPForm({ nombre: '', hectareas: '' });
    openModal();
  };

  const abrirEditar = (p: Potrero) => {
    setEditando(p);
    setPForm({ nombre: p.nombre, hectareas: p.hectareas != null ? String(p.hectareas) : '' });
    openModal();
  };

  const handleGuardarPotrero = async () => {
    if (pForm.nombre.trim() === '') {
      notifications.show({ message: 'El nombre es obligatorio.', color: 'red' });
      return;
    }

    const hectareas = pForm.hectareas !== '' ? Number(pForm.hectareas) : null;

    setPSaving(true);
    const ok = editando
      ? await updatePotrero(editando.id, pForm.nombre, hectareas)
      : await addPotrero(pForm.nombre, hectareas, campoId);
    setPSaving(false);

    if (ok) {
      notifications.show({
        title: editando ? 'Potrero actualizado' : 'Potrero creado',
        color: 'verde',
      });
      closeModal();
      void fetchPotreros(campoId);
    }
  };

  const [aEliminar, setAEliminar] = useState<Potrero | null>(null);

  const handleConfirmarEliminar = async () => {
    if (!aEliminar) return;
    const ok = await deletePotrero(aEliminar.id);
    if (ok) {
      notifications.show({ title: 'Potrero eliminado', color: 'verde' });
      setAEliminar(null);
      void fetchPotreros(campoId);
      void fetchCaballos(campoId);
    }
  };

  return (
    <>
      <Stack gap="md">
        <Group justify="space-between">
          <Title order={4}>Potreros</Title>
          <Button leftSection={<IconPlus size={16} />} onClick={abrirCrear}>
            Nuevo potrero
          </Button>
        </Group>

        {loading ? (
          <Center py="xl"><Loader /></Center>
        ) : potreros.length === 0 ? (
          <Center py="xl">
            <Text c="dimmed">No hay potreros registrados todavía.</Text>
          </Center>
        ) : (
          <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="sm">
            {potreros.map((p) => (
              <Paper withBorder p="md" radius="md" key={p.id}>
                <Group justify="space-between" mb={4}>
                  <Text fw={500}>{p.nombre}</Text>
                  <Group gap={4}>
                    <ActionIcon
                      variant="subtle"
                      size="sm"
                      onClick={() => abrirEditar(p)}
                      aria-label="Editar potrero"
                    >
                      <IconEdit size={16} />
                    </ActionIcon>
                    <ActionIcon
                      variant="subtle"
                      size="sm"
                      color="red"
                      onClick={() => setAEliminar(p)}
                      aria-label="Eliminar potrero"
                    >
                      <IconTrash size={16} />
                    </ActionIcon>
                  </Group>
                </Group>
                <Text size="sm" c="dimmed">
                  {p.hectareas != null ? `${p.hectareas} ha` : 'Sin hectáreas registradas'}
                </Text>
                <Badge mt="xs" color="marino" variant="light">
                  {conteoPorPotrero(p.id)} animales
                </Badge>
              </Paper>
            ))}
          </SimpleGrid>
        )}
      </Stack>

      <Modal
        opened={modalOpened}
        onClose={closeModal}
        title={editando ? 'Editar potrero' : 'Nuevo potrero'}
      >
        <Stack gap="sm">
          <TextInput
            label="Nombre"
            required
            placeholder="Potrero Norte"
            value={pForm.nombre}
            onChange={(e) => {
              const nombre = e.currentTarget.value;
              setPForm((p) => ({ ...p, nombre }));
            }}
          />
          <NumberInput
            label="Hectáreas"
            placeholder="0"
            min={0}
            value={pForm.hectareas === '' ? '' : Number(pForm.hectareas)}
            onChange={(v) => {
              const hectareas = v === '' ? '' : String(v);
              setPForm((p) => ({ ...p, hectareas }));
            }}
          />
          <Group justify="flex-end" mt="xs">
            <Button variant="default" onClick={closeModal} disabled={pSaving}>
              Cancelar
            </Button>
            <Button loading={pSaving} onClick={handleGuardarPotrero}>
              Guardar
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Modal opened={aEliminar !== null} onClose={() => setAEliminar(null)} title="Eliminar potrero">
        <Stack gap="sm">
          <Text size="sm">
            ¿Eliminar <b>{aEliminar?.nombre}</b>?
            {aEliminar && conteoPorPotrero(aEliminar.id) > 0 && (
              <> Hay {conteoPorPotrero(aEliminar.id)} animales asignados — quedarán sin potrero.</>
            )}
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setAEliminar(null)}>Cancelar</Button>
            <Button color="red" onClick={handleConfirmarEliminar}>Eliminar</Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}

export default PotrerosView;
