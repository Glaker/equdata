import { useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Center,
  Group,
  Loader,
  Paper,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { useCaballos } from '../hooks/useCaballos';
import { colorEstado, esCaballoActivo } from '../types';

interface Props {
  campoId: string;
  onNuevo: () => void;
  onVerFicha: (id: string) => void;
}

type Listado = 'activos' | 'bajas';

function HaciendaView({ campoId, onNuevo, onVerFicha }: Props) {
  const { caballos, loading, fetchCaballos } = useCaballos();
  const [listado, setListado] = useState<Listado>('activos');

  useEffect(() => {
    void fetchCaballos(campoId);
  }, [campoId]);

  // Las métricas se calculan SIEMPRE sobre la hacienda activa,
  // sin importar qué listado esté visible.
  const activos = caballos.filter(esCaballoActivo);
  const bajas = caballos.filter((c) => !esCaballoActivo(c));

  const visibles = listado === 'activos' ? activos : bajas;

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

      <SegmentedControl
        value={listado}
        onChange={(v) => setListado(v as Listado)}
        data={[
          { value: 'activos', label: `Hacienda activa (${activos.length})` },
          { value: 'bajas', label: `Historial de bajas (${bajas.length})` },
        ]}
        style={{ alignSelf: 'flex-start' }}
      />

      {loading ? (
        <Center py="xl"><Loader /></Center>
      ) : visibles.length === 0 ? (
        <Center py="xl">
          <Stack align="center" gap="xs">
            <Text c="dimmed">
              {listado === 'activos'
                ? 'No hay animales registrados todavía.'
                : 'No hay animales dados de baja.'}
            </Text>
          </Stack>
        </Center>
      ) : (
        <Table.ScrollContainer minWidth={760}>
          <Table striped highlightOnHover withTableBorder withColumnBorders>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Nombre</Table.Th>
                <Table.Th>Categoría</Table.Th>
                <Table.Th>Generación</Table.Th>
                <Table.Th>Potrero</Table.Th>
                <Table.Th>Padre</Table.Th>
                <Table.Th>Madre</Table.Th>
                <Table.Th>Estado</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {visibles.map((c) => (
                <Table.Tr
                  key={c.id}
                  style={{ cursor: 'pointer' }}
                  onClick={() => onVerFicha(c.id)}
                >
                  <Table.Td fw={500}>{c.nombre}</Table.Td>
                  <Table.Td>{c.categoria}</Table.Td>
                  <Table.Td>{c.generacion ?? '—'}</Table.Td>
                  <Table.Td>{c.potrero?.nombre ?? '—'}</Table.Td>
                  <Table.Td>{c.padre?.nombre ?? '—'}</Table.Td>
                  <Table.Td>{c.madre?.nombre ?? '—'}</Table.Td>
                  <Table.Td>
                    <Badge color={colorEstado(c.estado)} variant="light">
                      {c.estado}
                    </Badge>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
    </Stack>
  );
}

export default HaciendaView;
