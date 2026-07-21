import { useEffect } from 'react';
import { Badge, Button, Center, Group, Loader, Paper, SimpleGrid, Stack, Table, Text, Title } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { useCaballos } from '../hooks/useCaballos';
import { esCaballoActivo } from '../types';

interface Props {
  campoId: string;
  onNuevo: () => void;
  onVerFicha: (id: string) => void;
}

function HaciendaView({ campoId, onNuevo, onVerFicha }: Props) {
  const { caballos, loading, fetchCaballos } = useCaballos();

  useEffect(() => {
    void fetchCaballos(campoId);
  }, [campoId]);

  const activos = caballos.filter(esCaballoActivo);

  return (
    <Stack gap="md">
      <SimpleGrid cols={{ base: 2, sm: 3 }} spacing="sm">
        <Paper withBorder p="md" radius="md">
          <Text size="xs" c="dimmed">Hacienda activa</Text>
          <Title order={3}>{activos.length}</Title>
        </Paper>
        <Paper withBorder p="md" radius="md">
          <Text size="xs" c="dimmed">Machos</Text>
          <Title order={3}>{activos.filter((c) => c.sexo === 'MACHO').length}</Title>
        </Paper>
        <Paper withBorder p="md" radius="md">
          <Text size="xs" c="dimmed">Hembras</Text>
          <Title order={3}>{activos.filter((c) => c.sexo === 'HEMBRA').length}</Title>
        </Paper>
      </SimpleGrid>

      <Group justify="space-between" mb="sm">
        <Title order={4}>Animales</Title>
        <Button
          size="sm"
          leftSection={<IconPlus size={16} />}
          onClick={onNuevo}
        >
          Nuevo animal
        </Button>
      </Group>

      {loading ? (
        <Center py="xl"><Loader /></Center>
      ) : activos.length === 0 ? (
        <Center py="xl">
          <Stack align="center" gap="xs">
            <Text c="dimmed">No hay animales registrados todavía.</Text>
          </Stack>
        </Center>
      ) : (
        <Table striped highlightOnHover withTableBorder withColumnBorders>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Nombre</Table.Th>
              <Table.Th>Categoría</Table.Th>
              <Table.Th>Generación</Table.Th>
              <Table.Th>Padre</Table.Th>
              <Table.Th>Madre</Table.Th>
              <Table.Th>Estado</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {activos.map((c) => (
              <Table.Tr
                key={c.id}
                style={{ cursor: 'pointer' }}
                onClick={() => onVerFicha(c.id)}
              >
                <Table.Td fw={500}>{c.nombre}</Table.Td>
                <Table.Td>{c.categoria}</Table.Td>
                <Table.Td>{c.generacion ?? '—'}</Table.Td>
                <Table.Td>{c.padre?.nombre ?? '—'}</Table.Td>
                <Table.Td>{c.madre?.nombre ?? '—'}</Table.Td>
                <Table.Td>
                  <Badge color="verde" variant="light">{c.estado}</Badge>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}
    </Stack>
  );
}

export default HaciendaView;
