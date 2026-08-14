import { useEffect } from 'react';
import {
  Button,
  Group,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { useCaballos } from '../hooks/useCaballos';
import ListadoCaballos from '../components/ListadoCaballos';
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

  // El historial de bajas vive en su propia vista (BajasView): acá sólo entra
  // la hacienda activa, sin conmutador. Las métricas se calculan sobre la
  // lista completa y NO cambian con los filtros — si al filtrar por "Yegua" el
  // número grande pasara de 42 a 12, el usuario ya no sabría cuántos animales
  // tiene.
  const activos = caballos.filter(esCaballoActivo);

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

      <Group justify="space-between">
        <Title order={4}>Animales</Title>
        <Button
          leftSection={<IconPlus size={18} />}
          onClick={onNuevo}
        >
          Nuevo animal
        </Button>
      </Group>

      <ListadoCaballos
        caballos={activos}
        loading={loading}
        textoSinAnimales="No hay animales registrados todavía."
        onVerFicha={onVerFicha}
      />
    </Stack>
  );
}

export default HaciendaView;
