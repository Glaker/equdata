import { useEffect, useState } from 'react';
import {
  Badge,
  Box,
  Center,
  Group,
  Loader,
  Paper,
  Select,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import dayjs from 'dayjs';
import { IconCash, IconHorse, IconStethoscope } from '@tabler/icons-react';
import { useActividad } from '../hooks/useActividad';
import { useCaballos } from '../hooks/useCaballos';

interface Props {
  campoId: string;
}

const colorCategoria: Record<'ALTA' | 'EVENTO' | 'CAJA', string> = {
  ALTA: 'verde',
  EVENTO: 'marino',
  CAJA: 'dorado',
};

const iconoCategoria = {
  ALTA: IconHorse,
  EVENTO: IconStethoscope,
  CAJA: IconCash,
};

function ActividadView({ campoId }: Props) {
  const { items, loading, fetchActividad } = useActividad();
  const { caballos, fetchCaballos } = useCaballos();

  useEffect(() => {
    void fetchActividad(campoId);
  }, [campoId]);

  useEffect(() => {
    void fetchCaballos(campoId);
  }, [campoId]);

  const [mesFiltro, setMesFiltro] = useState(dayjs().format('YYYY-MM'));
  const [filtroCategoria, setFiltroCategoria] =
    useState<'TODOS' | 'ALTA' | 'EVENTO' | 'CAJA'>('TODOS');
  const [filtroCaballoId, setFiltroCaballoId] = useState<string | null>(null);

  const filtrados = items
    .filter((i) => i.fecha.startsWith(mesFiltro))
    .filter((i) => filtroCategoria === 'TODOS' || i.categoria === filtroCategoria)
    .filter((i) => !filtroCaballoId || i.caballoId === filtroCaballoId);

  return (
    <Stack gap="md">
      <Title order={4}>Registro de Actividad</Title>

      <Group>
        <TextInput
          type="month" label="Mes"
          value={mesFiltro}
          onChange={(e) => setMesFiltro(e.currentTarget.value)}
          w={160}
        />
        <Select
          label="Tipo"
          data={[
            { value: 'TODOS', label: 'Todos' },
            { value: 'ALTA', label: 'Altas' },
            { value: 'EVENTO', label: 'Eventos' },
            { value: 'CAJA', label: 'Caja' },
          ]}
          value={filtroCategoria}
          onChange={(v) => v && setFiltroCategoria(v as typeof filtroCategoria)}
          w={160}
          allowDeselect={false}
        />
        <Select
          label="Animal" placeholder="Todos" clearable
          data={caballos.map((c) => ({ value: c.id, label: c.nombre }))}
          value={filtroCaballoId}
          onChange={setFiltroCaballoId}
          w={200}
        />
      </Group>

      {loading ? (
        <Center py="xl"><Loader /></Center>
      ) : filtrados.length === 0 ? (
        <Center py="xl">
          <Text c="dimmed">Sin actividad para este período.</Text>
        </Center>
      ) : (
        <Stack gap="xs">
          {filtrados.map((i) => {
            const color = i.categoria === 'CAJA'
              ? (i.tipoCaja === 'INGRESO' ? 'verde' : 'red')
              : colorCategoria[i.categoria];
            const Icono = iconoCategoria[i.categoria];
            return (
              <Paper withBorder p="sm" radius="md" key={i.id}>
                <Group justify="space-between" wrap="nowrap">
                  <Group gap="sm" wrap="nowrap" style={{ flex: 1, minWidth: 0 }}>
                    <Badge
                      circle size="lg" color={color} variant="light"
                      style={{ width: 32, height: 32, flexShrink: 0 }}
                    >
                      <Icono size={16} />
                    </Badge>
                    <Box style={{ minWidth: 0 }}>
                      <Text fw={500} size="sm">{i.titulo}</Text>
                      <Text size="xs" c="dimmed">
                        {dayjs(i.fecha + 'T00:00:00').format('DD/MM/YYYY')}
                        {i.detalle && ` · ${i.detalle}`}
                      </Text>
                    </Box>
                  </Group>
                  {i.monto != null && (
                    <Text
                      fw={500} size="sm"
                      c={i.tipoCaja === 'EGRESO' ? 'red.7' : 'verde.7'}
                    >
                      {i.tipoCaja === 'EGRESO' ? '-' : ''}
                      ${Number(i.monto).toLocaleString('es-AR')}
                    </Text>
                  )}
                </Group>
              </Paper>
            );
          })}
        </Stack>
      )}
    </Stack>
  );
}

export default ActividadView;
