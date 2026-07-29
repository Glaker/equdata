import { useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Center,
  Group,
  Loader,
  Modal,
  NumberInput,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Textarea,
  Title,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconPlus } from '@tabler/icons-react';
import { useCaja } from '../hooks/useCaja';
import ItemLista, { Lista } from '../components/ItemLista';

interface Props {
  campoId: string;
}

const formatoARS = (n: number) =>
  `$${n.toLocaleString('es-AR', { minimumFractionDigits: 0 })}`;

function CajaView({ campoId }: Props) {
  const { movimientos, loading, fetchMovimientos, addMovimiento } = useCaja();

  useEffect(() => {
    void fetchMovimientos(campoId);
  }, [campoId]);

  const [filtroTipo, setFiltroTipo] = useState<'TODOS' | 'INGRESO' | 'EGRESO'>('TODOS');
  const [mesFiltro, setMesFiltro] = useState<string>(
    new Date().toISOString().slice(0, 7),
  );

  const delMes = movimientos.filter((m) => m.fecha.startsWith(mesFiltro));
  const filtrados = filtroTipo === 'TODOS'
    ? delMes
    : delMes.filter((m) => m.tipo === filtroTipo);

  const totalIngresos = delMes.filter((m) => m.tipo === 'INGRESO')
    .reduce((acc, m) => acc + Number(m.monto), 0);
  const totalEgresos = delMes.filter((m) => m.tipo === 'EGRESO')
    .reduce((acc, m) => acc + Number(m.monto), 0);
  const balance = totalIngresos - totalEgresos;

  const [modalOpened, { open: openModal, close: closeModal }] = useDisclosure();
  const [mForm, setMForm] = useState({
    tipo: 'INGRESO' as 'INGRESO' | 'EGRESO',
    fecha: new Date().toISOString().split('T')[0],
    categoria: '',
    detalle: '',
    monto: '' as string,
  });
  const [mSaving, setMSaving] = useState(false);

  const handleGuardarMovimiento = async () => {
    if (mForm.categoria.trim() === '') {
      notifications.show({ message: 'La categoría es obligatoria.', color: 'red' });
      return;
    }
    if (mForm.monto === '' || Number(mForm.monto) <= 0) {
      notifications.show({ message: 'El monto debe ser mayor a 0.', color: 'red' });
      return;
    }

    setMSaving(true);
    const ok = await addMovimiento({
      establecimiento_id: campoId,
      fecha: mForm.fecha,
      tipo: mForm.tipo,
      categoria: mForm.categoria.trim(),
      detalle: mForm.detalle.trim() || undefined,
      monto: Number(mForm.monto),
    });
    setMSaving(false);

    if (ok) {
      notifications.show({ message: 'Movimiento registrado', color: 'verde' });
      closeModal();
      setMForm({
        tipo: 'INGRESO', fecha: new Date().toISOString().split('T')[0],
        categoria: '', detalle: '', monto: '',
      });
      void fetchMovimientos(campoId);
    }
  };

  return (
    <>
      <Stack gap="md">
        <Group justify="space-between">
          <Title order={4}>Caja / Economía</Title>
          <Button leftSection={<IconPlus size={16} />} onClick={openModal}>
            Nuevo movimiento
          </Button>
        </Group>

        <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="sm">
          <Paper withBorder p="md" radius="md">
            <Text size="sm" c="dimmed">Ingresos del mes</Text>
            <Title order={3} c="verde.7">{formatoARS(totalIngresos)}</Title>
          </Paper>
          <Paper withBorder p="md" radius="md">
            <Text size="sm" c="dimmed">Egresos del mes</Text>
            <Title order={3} c="red.7">{formatoARS(totalEgresos)}</Title>
          </Paper>
          <Paper withBorder p="md" radius="md">
            <Text size="sm" c="dimmed">Balance del mes</Text>
            <Title order={3} c={balance >= 0 ? 'verde.7' : 'red.7'}>
              {formatoARS(balance)}
            </Title>
          </Paper>
        </SimpleGrid>

        <Group>
          <TextInput
            type="month"
            label="Mes"
            value={mesFiltro}
            onChange={(e) => setMesFiltro(e.currentTarget.value)}
            w={180}
          />
          <Select
            label="Tipo"
            data={[
              { value: 'TODOS', label: 'Todos' },
              { value: 'INGRESO', label: 'Ingresos' },
              { value: 'EGRESO', label: 'Egresos' },
            ]}
            value={filtroTipo}
            onChange={(v) => v && setFiltroTipo(v as typeof filtroTipo)}
            w={180}
            allowDeselect={false}
          />
        </Group>

        {loading ? (
          <Center py="xl"><Loader /></Center>
        ) : filtrados.length === 0 ? (
          <Center py="xl">
            <Text c="dimmed">Sin movimientos para este período.</Text>
          </Center>
        ) : (
          <Lista>
            {filtrados.map((m) => {
              const contexto = [
                new Date(m.fecha + 'T12:00:00').toLocaleDateString('es-AR'),
                m.caballo_nombre_en_momento,
              ].filter(Boolean).join(' · ');
              return (
                <ItemLista
                  key={m.id}
                  primario={m.categoria}
                  badges={
                    <Badge color={m.tipo === 'INGRESO' ? 'verde' : 'red'} variant="light">
                      {m.tipo}
                    </Badge>
                  }
                  secundario={contexto}
                  terciario={m.detalle ?? undefined}
                  valor={`${m.tipo === 'INGRESO' ? '+' : '-'}${formatoARS(Number(m.monto))}`}
                  colorValor={m.tipo === 'INGRESO' ? 'verde.7' : 'red.7'}
                />
              );
            })}
          </Lista>
        )}
      </Stack>

      <Modal opened={modalOpened} onClose={closeModal} title="Nuevo movimiento">
        <Stack gap="sm">
          <Select
            label="Tipo"
            required
            data={[
              { value: 'INGRESO', label: 'Ingreso' },
              { value: 'EGRESO', label: 'Egreso' },
            ]}
            value={mForm.tipo}
            onChange={(v) => v && setMForm((p) => ({ ...p, tipo: v as 'INGRESO' | 'EGRESO' }))}
            allowDeselect={false}
          />
          <TextInput
            label="Fecha"
            required
            type="date"
            value={mForm.fecha}
            onChange={(e) => {
              const fecha = e.currentTarget.value;
              setMForm((p) => ({ ...p, fecha }));
            }}
          />
          <TextInput
            label="Categoría"
            required
            placeholder="Alimento, Insumos, Venta de servicios..."
            value={mForm.categoria}
            onChange={(e) => {
              const categoria = e.currentTarget.value;
              setMForm((p) => ({ ...p, categoria }));
            }}
          />
          <Textarea
            label="Detalle"
            placeholder="Notas adicionales..."
            minRows={2}
            autosize
            value={mForm.detalle}
            onChange={(e) => {
              const detalle = e.currentTarget.value;
              setMForm((p) => ({ ...p, detalle }));
            }}
          />
          <NumberInput
            label="Monto"
            required
            placeholder="0"
            prefix="$"
            min={0}
            thousandSeparator="."
            decimalSeparator=","
            value={mForm.monto === '' ? '' : Number(mForm.monto)}
            onChange={(v) => setMForm((p) => ({ ...p, monto: v === '' ? '' : String(v) }))}
          />
          <Group justify="flex-end" mt="xs">
            <Button variant="default" onClick={closeModal} disabled={mSaving}>Cancelar</Button>
            <Button loading={mSaving} onClick={handleGuardarMovimiento}>Guardar</Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}

export default CajaView;
