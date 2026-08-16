import { useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Center,
  Group,
  Loader,
  Select,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import dayjs from 'dayjs';
import { notifications } from '@mantine/notifications';
import {
  IconCash,
  IconFileTypePdf,
  IconHorse,
  IconStethoscope,
} from '@tabler/icons-react';
import { useActividad } from '../hooks/useActividad';
import { useCaballos } from '../hooks/useCaballos';
import ItemLista, { Lista } from '../components/ItemLista';
import { formatoARS, horaArgentina } from '../formato';
import { descripcionActividad } from '../informes';

interface Props {
  campoId: string;
  /** Va impreso en el encabezado del informe descargable. */
  nombreCampo: string;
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

function ActividadView({ campoId, nombreCampo }: Props) {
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

  const [generando, setGenerando] = useState(false);

  const handleDescargar = async () => {
    setGenerando(true);
    try {
      // El import de jsPDF es dinámico: la primera vez tarda un poco más.
      const { descargarInformeActividad } = await import('../pdf');
      await descargarInformeActividad(filtrados, {
        campo: nombreCampo,
        sufijoArchivo: mesFiltro,
        descripcion: descripcionActividad(
          mesFiltro,
          filtroCategoria,
          caballos.find((c) => c.id === filtroCaballoId)?.nombre ?? null,
        ),
      });
    } catch (e) {
      notifications.show({
        title: 'No se pudo generar el informe',
        message: e instanceof Error ? e.message : 'Probá de nuevo en un momento.',
        color: 'red',
      });
    } finally {
      setGenerando(false);
    }
  };

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Title order={4}>Registro de Actividad</Title>
        <Button
          variant="default"
          leftSection={<IconFileTypePdf size={18} />}
          loading={generando}
          disabled={filtrados.length === 0}
          onClick={handleDescargar}
        >
          Generar informe
        </Button>
      </Group>

      <Group>
        <TextInput
          type="month" label="Mes"
          value={mesFiltro}
          onChange={(e) => setMesFiltro(e.currentTarget.value)}
          w={180}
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
          w={180}
          allowDeselect={false}
        />
        <Select
          label="Animal" placeholder="Todos" clearable
          data={caballos.map((c) => ({ value: c.id, label: c.nombre }))}
          value={filtroCaballoId}
          onChange={setFiltroCaballoId}
          w={220}
        />
      </Group>

      {loading ? (
        <Center py="xl"><Loader /></Center>
      ) : filtrados.length === 0 ? (
        <Center py="xl">
          <Text c="dimmed">Sin actividad para este período.</Text>
        </Center>
      ) : (
        <Lista>
          {filtrados.map((i) => {
            const color = i.categoria === 'CAJA'
              ? (i.tipoCaja === 'INGRESO' ? 'verde' : 'red')
              : colorCategoria[i.categoria];
            const Icono = iconoCategoria[i.categoria];
            return (
              <ItemLista
                key={i.id}
                primario={i.titulo}
                secundario={
                  `${dayjs(i.fecha + 'T00:00:00').format('DD/MM/YYYY')} · ${horaArgentina(i.registradoEn)}`
                  + (i.detalle ? ` · ${i.detalle}` : '')
                }
                izquierda={
                  <Badge
                    circle color={color} variant="light"
                    style={{ width: 38, height: 38 }}
                  >
                    <Icono size={20} />
                  </Badge>
                }
                valor={i.monto != null
                  ? `${i.tipoCaja === 'EGRESO' ? '-' : ''}${formatoARS(Number(i.monto))}`
                  : undefined}
                colorValor={i.tipoCaja === 'EGRESO' ? 'red.7' : 'verde.7'}
              />
            );
          })}
        </Lista>
      )}
    </Stack>
  );
}

export default ActividadView;
