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
  Text,
  Title,
} from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { useCaballos } from '../hooks/useCaballos';
import ItemLista, { Lista } from '../components/ItemLista';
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
          <Text size="sm" c="dimmed">Hacienda activa</Text>
          <Title order={3}>{activos.length}</Title>
        </Paper>
        <Paper withBorder p="md" radius="md">
          <Text size="sm" c="dimmed">Machos</Text>
          <Title order={3}>{activos.filter((c) => c.sexo === 'MACHO').length}</Title>
        </Paper>
        <Paper withBorder p="md" radius="md">
          <Text size="sm" c="dimmed">Hembras</Text>
          <Title order={3}>{activos.filter((c) => c.sexo === 'HEMBRA').length}</Title>
        </Paper>
      </SimpleGrid>

      <Group justify="space-between" mb="sm">
        <Title order={4}>Animales</Title>
        <Button
          leftSection={<IconPlus size={18} />}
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
        <Lista>
          {/* Lo esencial de un vistazo: nombre, categoría y estado.
              Genealogía y generación viven en la ficha. */}
          {visibles.map((c) => (
            <ItemLista
              key={c.id}
              primario={c.nombre}
              badges={
                <Badge color={colorEstado(c.estado)} variant="light">
                  {c.estado}
                </Badge>
              }
              secundario={c.categoria}
              terciario={c.potrero?.nombre ? `Potrero: ${c.potrero.nombre}` : undefined}
              onClick={() => onVerFicha(c.id)}
            />
          ))}
        </Lista>
      )}
    </Stack>
  );
}

export default HaciendaView;
