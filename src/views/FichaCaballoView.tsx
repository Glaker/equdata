import { useEffect, useState } from 'react';
import {
  ActionIcon,
  Badge,
  Box,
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
  Table,
  Text,
  TextInput,
  Textarea,
  Title,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconArrowLeft, IconPlus } from '@tabler/icons-react';
import { useCaballos } from '../hooks/useCaballos';
import { useEventos } from '../hooks/useEventos';
import { esCaballoActivo } from '../types';
import type { EstadoCaballo, TipoEvento } from '../types';

interface Props {
  caballoId: string;
  campoId: string;
  onVolver: () => void;
  onBaja: () => void;
}

const TIPOS_EVENTO: TipoEvento[] = [
  'VACUNACION', 'DESPARASITACION', 'ECOGRAFIA', 'TACTO',
  'PREÑEZ', 'PARTO', 'DESTETE', 'DOMA', 'TRATAMIENTO',
  'HERRADO', 'DENTADO', 'BAJA', 'VENTA', 'OTRO',
];

function colorEvento(tipo: TipoEvento): string {
  if (['VACUNACION', 'DESPARASITACION', 'TRATAMIENTO'].includes(tipo)) return 'verde';
  if (['PREÑEZ', 'PARTO', 'DESTETE'].includes(tipo)) return 'dorado';
  if (['BAJA', 'OTRO'].includes(tipo)) return 'red';
  if (tipo === 'VENTA') return 'orange';
  return 'marino';
}

function colorEstado(estado: EstadoCaballo): string {
  return {
    ACTIVO: 'verde',
    VENDIDO: 'orange',
    MUERTO: 'gray',
    ELIMINADO: 'red',
  }[estado];
}

function FichaCaballoView({ caballoId, campoId, onVolver, onBaja }: Props) {
  const { caballos, loading, fetchCaballos } = useCaballos();
  const {
    eventos, loading: loadingEventos, fetchEventos, addEvento, updateEstadoCaballo,
  } = useEventos();
  const [modalOpened, { open: openModal, close: closeModal }] = useDisclosure();

  useEffect(() => {
    void fetchCaballos(campoId);
  }, [campoId]);

  useEffect(() => {
    void fetchEventos(caballoId);
  }, [caballoId]);

  const caballo = caballos.find((c) => c.id === caballoId);

  const [eForm, setEForm] = useState({
    tipo: '' as TipoEvento | '',
    fecha_evento: new Date().toISOString().split('T')[0],
    descripcion: '',
    resultado: '',
    costo: '' as string,
    detalle_baja: '',
  });
  const [eSaving, setESaving] = useState(false);

  const handleGuardarEvento = async () => {
    if (!caballo) return;

    if (eForm.tipo === '') {
      notifications.show({ message: 'Seleccioná un tipo de evento.', color: 'red' });
      return;
    }
    if (eForm.fecha_evento === '') {
      notifications.show({ message: 'La fecha es obligatoria.', color: 'red' });
      return;
    }

    const costo = eForm.costo !== '' ? Number(eForm.costo) : undefined;

    setESaving(true);
    const ok = await addEvento({
      caballo_id: caballo.id,
      establecimiento_id: campoId,
      tipo: eForm.tipo as TipoEvento,
      fecha_evento: eForm.fecha_evento,
      descripcion: eForm.descripcion || undefined,
      resultado: eForm.resultado || undefined,
      costo,
      caballo_nombre: caballo.nombre,
    });

    if (ok && (eForm.tipo === 'BAJA' || eForm.tipo === 'VENTA')) {
      const estado: EstadoCaballo = eForm.tipo === 'VENTA' ? 'VENDIDO' : 'ELIMINADO';
      await updateEstadoCaballo(caballo.id, estado, eForm.detalle_baja || undefined);
      setESaving(false);
      closeModal();
      notifications.show({
        title: eForm.tipo === 'VENTA' ? 'Animal vendido' : 'Baja registrada',
        message: `${caballo.nombre} fue dado de baja del sistema.`,
        color: 'orange',
      });
      onBaja();
      return;
    }

    setESaving(false);
    if (ok) {
      notifications.show({ title: 'Evento registrado', message: '', color: 'verde' });
      closeModal();
      setEForm({
        tipo: '', fecha_evento: new Date().toISOString().split('T')[0],
        descripcion: '', resultado: '', costo: '', detalle_baja: '',
      });
      void fetchEventos(caballoId);
    }
  };

  if (!caballo) {
    return (
      <Center py="xl">
        {loading ? (
          <Loader />
        ) : (
          <Stack align="center" gap="xs">
            <Text c="dimmed">Animal no encontrado.</Text>
            <Button variant="default" onClick={onVolver}>Volver</Button>
          </Stack>
        )}
      </Center>
    );
  }

  return (
    <>
      <Stack gap="md" p="md" maw={860} mx="auto">
        <Group>
          <ActionIcon variant="subtle" onClick={onVolver} aria-label="Volver">
            <IconArrowLeft size={18} />
          </ActionIcon>
          <Title order={3}>{caballo.nombre}</Title>
          <Badge color={colorEstado(caballo.estado)} variant="light">
            {caballo.estado}
          </Badge>
        </Group>

        <Paper withBorder p="md" radius="md">
          <Text fw={500} mb="sm">Datos principales</Text>
          <SimpleGrid cols={{ base: 2, sm: 3 }} spacing="sm">
            <Box>
              <Text size="xs" c="dimmed">Categoría</Text>
              <Text size="sm">{caballo.categoria}</Text>
            </Box>
            <Box>
              <Text size="xs" c="dimmed">Sexo</Text>
              <Text size="sm">{caballo.sexo}</Text>
            </Box>
            <Box>
              <Text size="xs" c="dimmed">Generación</Text>
              <Text size="sm">{caballo.generacion ?? '—'}</Text>
            </Box>
            <Box>
              <Text size="xs" c="dimmed">Fecha de nacimiento</Text>
              <Text size="sm">
                {caballo.fecha_nacimiento
                  ? new Date(caballo.fecha_nacimiento + 'T12:00:00').toLocaleDateString('es-AR')
                  : '—'}
              </Text>
            </Box>
            <Box>
              <Text size="xs" c="dimmed">Pelaje</Text>
              <Text size="sm">{caballo.pelaje ?? '—'}</Text>
            </Box>
            <Box>
              <Text size="xs" c="dimmed">Microchip</Text>
              <Text size="sm">{caballo.microchip ?? '—'}</Text>
            </Box>
            <Box>
              <Text size="xs" c="dimmed">Tipo de origen</Text>
              <Text size="sm">{caballo.tipo_origen}</Text>
            </Box>
            <Box>
              <Text size="xs" c="dimmed">Potrero</Text>
              <Text size="sm">{caballo.potrero?.nombre ?? '—'}</Text>
            </Box>
            {caballo.notas && (
              <Box style={{ gridColumn: 'span 3' }}>
                <Text size="xs" c="dimmed">Notas</Text>
                <Text size="sm">{caballo.notas}</Text>
              </Box>
            )}
          </SimpleGrid>
        </Paper>

        <Paper withBorder p="md" radius="md">
          <Text fw={500} mb="sm">Genealogía</Text>
          <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="sm">
            <Box>
              <Text size="xs" c="dimmed">Padre</Text>
              <Text size="sm">{caballo.padre?.nombre ?? '—'}</Text>
            </Box>
            <Box>
              <Text size="xs" c="dimmed">Madre</Text>
              <Text size="sm">{caballo.madre?.nombre ?? '—'}</Text>
            </Box>
            {caballo.tipo_origen === 'EMBRION' && (
              <>
                <Box>
                  <Text size="xs" c="dimmed">Receptora</Text>
                  <Text size="sm">{caballo.receptora?.nombre ?? '—'}</Text>
                </Box>
                <Box>
                  <Text size="xs" c="dimmed">Dador</Text>
                  <Text size="sm">{caballo.dador?.nombre ?? '—'}</Text>
                </Box>
              </>
            )}
            {caballo.tipo_origen === 'CLON' && (
              <Box>
                <Text size="xs" c="dimmed">Dador</Text>
                <Text size="sm">{caballo.dador?.nombre ?? '—'}</Text>
              </Box>
            )}
          </SimpleGrid>
        </Paper>

        <Paper withBorder p="md" radius="md">
          <Group justify="space-between" mb="sm">
            <Text fw={500}>Historial de eventos</Text>
            {esCaballoActivo(caballo) && (
              <Button size="xs" leftSection={<IconPlus size={14} />} onClick={openModal}>
                Nuevo evento
              </Button>
            )}
          </Group>

          {loadingEventos ? (
            <Center py="md"><Loader size="sm" /></Center>
          ) : eventos.length === 0 ? (
            <Text size="sm" c="dimmed" py="sm">Sin eventos registrados.</Text>
          ) : (
            <Table striped highlightOnHover withTableBorder withColumnBorders>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Fecha</Table.Th>
                  <Table.Th>Tipo</Table.Th>
                  <Table.Th>Descripción</Table.Th>
                  <Table.Th>Resultado</Table.Th>
                  <Table.Th>Costo</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {eventos.map((ev) => (
                  <Table.Tr key={ev.id}>
                    <Table.Td>
                      {new Date(ev.fecha_evento + 'T12:00:00').toLocaleDateString('es-AR')}
                    </Table.Td>
                    <Table.Td>
                      <Badge color={colorEvento(ev.tipo)} variant="light" size="sm">
                        {ev.tipo}
                      </Badge>
                    </Table.Td>
                    <Table.Td>{ev.descripcion ?? '—'}</Table.Td>
                    <Table.Td>{ev.resultado ?? '—'}</Table.Td>
                    <Table.Td>
                      {ev.costo ? `$${Number(ev.costo).toLocaleString('es-AR')}` : '—'}
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          )}
        </Paper>
      </Stack>

      <Modal
        opened={modalOpened}
        onClose={closeModal}
        title="Registrar evento"
        size="md"
      >
        <Stack gap="sm">
          <Select
            label="Tipo"
            required
            placeholder="Seleccioná"
            data={TIPOS_EVENTO}
            value={eForm.tipo || null}
            onChange={(v) => setEForm((p) => ({ ...p, tipo: (v ?? '') as TipoEvento | '' }))}
          />
          <TextInput
            label="Fecha"
            required
            type="date"
            value={eForm.fecha_evento}
            onChange={(e) => {
              const fecha_evento = e.currentTarget.value;
              setEForm((p) => ({ ...p, fecha_evento }));
            }}
          />
          <Textarea
            label="Descripción"
            placeholder="Detalle del evento..."
            minRows={2}
            autosize
            value={eForm.descripcion}
            onChange={(e) => {
              const descripcion = e.currentTarget.value;
              setEForm((p) => ({ ...p, descripcion }));
            }}
          />
          <Textarea
            label="Resultado"
            placeholder="Resultado u observaciones..."
            minRows={2}
            autosize
            value={eForm.resultado}
            onChange={(e) => {
              const resultado = e.currentTarget.value;
              setEForm((p) => ({ ...p, resultado }));
            }}
          />
          <NumberInput
            label="Costo"
            placeholder="0"
            prefix="$"
            thousandSeparator="."
            decimalSeparator=","
            min={0}
            value={eForm.costo === '' ? '' : Number(eForm.costo)}
            onChange={(v) => setEForm((p) => ({ ...p, costo: v === '' ? '' : String(v) }))}
          />

          {(eForm.tipo === 'BAJA' || eForm.tipo === 'VENTA') && (
            <Textarea
              label={eForm.tipo === 'VENTA' ? 'Detalle de venta' : 'Motivo de baja'}
              placeholder={eForm.tipo === 'VENTA'
                ? 'Comprador, condiciones...'
                : 'Causa del fallecimiento u otro motivo...'}
              minRows={2}
              autosize
              value={eForm.detalle_baja}
              onChange={(e) => {
                const detalle_baja = e.currentTarget.value;
                setEForm((p) => ({ ...p, detalle_baja }));
              }}
            />
          )}

          {(eForm.tipo === 'BAJA' || eForm.tipo === 'VENTA') && (
            <Text size="xs" c="orange">
              Este evento cambia el estado del animal a{' '}
              {eForm.tipo === 'VENTA' ? 'VENDIDO' : 'ELIMINADO'} y lo retira
              de la hacienda activa.
            </Text>
          )}

          <Group justify="flex-end" mt="xs">
            <Button variant="default" onClick={closeModal} disabled={eSaving}>
              Cancelar
            </Button>
            <Button
              loading={eSaving}
              color={eForm.tipo === 'BAJA' || eForm.tipo === 'VENTA' ? 'orange' : undefined}
              onClick={handleGuardarEvento}
            >
              Guardar evento
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}

export default FichaCaballoView;
