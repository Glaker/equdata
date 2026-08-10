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
  Text,
  TextInput,
  Textarea,
  Title,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconArrowLeft, IconPencil, IconPlus } from '@tabler/icons-react';
import { supabase } from '../supabase';
import { useCaballos } from '../hooks/useCaballos';
import { useEventos } from '../hooks/useEventos';
import CaballoForm from '../components/CaballoForm';
import ItemLista, { Lista } from '../components/ItemLista';
import { formatoARS } from '../formato';
import { colorEstado, esCaballoActivo } from '../types';
import type { CaballoPayload, EstadoCaballo, TipoEvento } from '../types';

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

function FichaCaballoView({ caballoId, campoId, onVolver, onBaja }: Props) {
  const { caballos, loading, fetchCaballos } = useCaballos();
  const {
    eventos, loading: loadingEventos, fetchEventos, addEvento, updateEstadoCaballo,
  } = useEventos();
  const [modalOpened, { open: openModal, close: closeModal }] = useDisclosure();
  // La edición reemplaza el contenido de la ficha en lugar de ser una vista
  // aparte: cancelar y guardar vuelven al mismo lugar sin pasar por App.
  const [editando, setEditando] = useState(false);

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

  // El payload de CaballoForm no incluye `estado` ni `detalle_baja` por
  // diseño (ver CaballoPayload en types.ts): este UPDATE no puede tocar el
  // estado del animal ni saltearse la cascada de baja.
  const handleGuardarEdicion = async (payload: CaballoPayload): Promise<boolean> => {
    const { error } = await supabase
      .from('caballos')
      .update(payload)
      .eq('id', caballo.id);

    if (error) {
      notifications.show({ message: error.message, color: 'red' });
      return false;
    }
    notifications.show({ title: 'Datos actualizados', message: '', color: 'verde' });
    await fetchCaballos(campoId);
    setEditando(false);
    return true;
  };

  if (editando) {
    return (
      <CaballoForm
        campoId={campoId}
        caballo={caballo}
        titulo={`Editar ${caballo.nombre}`}
        textoBoton="Guardar cambios"
        onVolver={() => setEditando(false)}
        onGuardar={handleGuardarEdicion}
      />
    );
  }

  return (
    <>
      <Stack gap="md" p="md" maw={860} mx="auto">
        <Group>
          <ActionIcon variant="subtle" onClick={onVolver} aria-label="Volver">
            <IconArrowLeft size={22} />
          </ActionIcon>
          <Title order={3}>{caballo.nombre}</Title>
          <Badge color={colorEstado(caballo.estado)} variant="light">
            {caballo.estado}
          </Badge>
          {/* Disponible también para animales dados de baja: corregir un
              microchip mal cargado sigue siendo válido después de la venta. */}
          <Button
            variant="default"
            leftSection={<IconPencil size={18} />}
            onClick={() => setEditando(true)}
          >
            Editar
          </Button>
        </Group>

        <Paper withBorder p="md" radius="md">
          <Text fw={700} size="lg" mb="sm">Datos principales</Text>
          <SimpleGrid cols={{ base: 2, sm: 3 }} spacing="sm">
            <Box>
              <Text size="sm" c="dimmed" fw={500}>Categoría</Text>
              <Text>{caballo.categoria}</Text>
            </Box>
            <Box>
              <Text size="sm" c="dimmed" fw={500}>Sexo</Text>
              <Text>{caballo.sexo}</Text>
            </Box>
            <Box>
              <Text size="sm" c="dimmed" fw={500}>Generación</Text>
              <Text>{caballo.generacion ?? '—'}</Text>
            </Box>
            <Box>
              <Text size="sm" c="dimmed" fw={500}>Fecha de nacimiento</Text>
              <Text>
                {caballo.fecha_nacimiento
                  ? new Date(caballo.fecha_nacimiento + 'T12:00:00').toLocaleDateString('es-AR')
                  : '—'}
              </Text>
            </Box>
            <Box>
              <Text size="sm" c="dimmed" fw={500}>Pelaje</Text>
              <Text>{caballo.pelaje ?? '—'}</Text>
            </Box>
            <Box>
              <Text size="sm" c="dimmed" fw={500}>Raza</Text>
              <Text>{caballo.raza ?? '—'}</Text>
            </Box>
            <Box>
              <Text size="sm" c="dimmed" fw={500}>Microchip</Text>
              <Text>{caballo.microchip ?? '—'}</Text>
            </Box>
            <Box>
              <Text size="sm" c="dimmed" fw={500}>Tipo de origen</Text>
              <Text>{caballo.tipo_origen}</Text>
            </Box>
            <Box>
              <Text size="sm" c="dimmed" fw={500}>Potrero</Text>
              <Text>{caballo.potrero?.nombre ?? '—'}</Text>
            </Box>
            {caballo.notas && (
              <Box style={{ gridColumn: 'span 3' }}>
                <Text size="sm" c="dimmed" fw={500}>Observaciones</Text>
                <Text>{caballo.notas}</Text>
              </Box>
            )}
          </SimpleGrid>
        </Paper>

        <Paper withBorder p="md" radius="md">
          <Text fw={700} size="lg" mb="sm">Genealogía</Text>
          <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="sm">
            <Box>
              <Text size="sm" c="dimmed" fw={500}>Padre</Text>
              <Text>{caballo.padre?.nombre ?? '—'}</Text>
            </Box>
            <Box>
              <Text size="sm" c="dimmed" fw={500}>Madre</Text>
              <Text>{caballo.madre?.nombre ?? '—'}</Text>
            </Box>
            {caballo.tipo_origen === 'EMBRION' && (
              <>
                <Box>
                  <Text size="sm" c="dimmed" fw={500}>Receptora</Text>
                  <Text>{caballo.receptora?.nombre ?? '—'}</Text>
                </Box>
                <Box>
                  <Text size="sm" c="dimmed" fw={500}>Dador</Text>
                  <Text>{caballo.dador?.nombre ?? '—'}</Text>
                </Box>
              </>
            )}
            {caballo.tipo_origen === 'CLON' && (
              <Box>
                <Text size="sm" c="dimmed" fw={500}>Dador</Text>
                <Text>{caballo.dador?.nombre ?? '—'}</Text>
              </Box>
            )}
          </SimpleGrid>
        </Paper>

        <Paper withBorder p="md" radius="md">
          <Group justify="space-between" mb="sm">
            <Text fw={700} size="lg">Historial de eventos</Text>
            {esCaballoActivo(caballo) && (
              <Button leftSection={<IconPlus size={18} />} onClick={openModal}>
                Nuevo evento
              </Button>
            )}
          </Group>

          {loadingEventos ? (
            <Center py="md"><Loader size="sm" /></Center>
          ) : eventos.length === 0 ? (
            <Text c="dimmed" py="sm">Sin eventos registrados.</Text>
          ) : (
            <Lista>
              {eventos.map((ev) => (
                <ItemLista
                  key={ev.id}
                  primario={new Date(ev.fecha_evento + 'T12:00:00').toLocaleDateString('es-AR')}
                  badges={
                    <Badge color={colorEvento(ev.tipo)} variant="light">
                      {ev.tipo}
                    </Badge>
                  }
                  secundario={ev.descripcion ?? undefined}
                  terciario={ev.resultado ? `Resultado: ${ev.resultado}` : undefined}
                  valor={ev.costo ? formatoARS(Number(ev.costo)) : undefined}
                  colorValor="red.7"
                />
              ))}
            </Lista>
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
            <Text size="sm" c="orange" fw={500}>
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
