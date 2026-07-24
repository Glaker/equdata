import { useEffect, useState } from 'react';
import {
  ActionIcon,
  Button,
  Group,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Textarea,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconArrowLeft } from '@tabler/icons-react';
import { supabase } from '../supabase';
import { useCaballos } from '../hooks/useCaballos';
import { usePotreros } from '../hooks/usePotreros';
import { useSuscripcion } from '../hooks/useSuscripcion';
import { esCaballoActivo } from '../types';
import type { Caballo, CategoriaCaballo, OrigenCaballo, SexoCaballo } from '../types';

interface Props {
  campoId: string;
  onVolver: () => void;
  onCreado: () => void;
}

const CATEGORIAS: { value: CategoriaCaballo; label: string }[] = [
  { value: 'PADRILLO', label: 'Padrillo' },
  { value: 'CAPADO', label: 'Capado' },
  { value: 'YEGUA', label: 'Yegua' },
  { value: 'POTRILLO', label: 'Potrillo' },
  { value: 'POTRILLA', label: 'Potrilla' },
  { value: 'YEGUA_RECEPTORA', label: 'Yegua receptora' },
];

function AltaCaballoView({ campoId, onVolver, onCreado }: Props) {
  const { caballos, fetchCaballos } = useCaballos();
  const { potreros, fetchPotreros } = usePotreros();
  const { verificarLimite } = useSuscripcion();

  useEffect(() => {
    void fetchCaballos(campoId);
  }, [campoId]);

  useEffect(() => {
    void fetchPotreros(campoId);
  }, [campoId]);

  const machos = caballos.filter((c) => c.sexo === 'MACHO' && esCaballoActivo(c));
  const hembras = caballos.filter((c) => c.sexo === 'HEMBRA' && esCaballoActivo(c));
  const toSelect = (lista: Caballo[]) =>
    lista.map((c) => ({ value: c.id, label: c.nombre }));

  const [form, setForm] = useState({
    nombre: '',
    sexo: '' as SexoCaballo | '',
    categoria: '' as CategoriaCaballo | '',
    tipo_origen: 'NATURAL' as OrigenCaballo,
    fecha_nacimiento: '',
    pelaje: '',
    generacion: '',
    microchip: '',
    observaciones: '',
    padre_id: null as string | null,
    madre_id: null as string | null,
    receptora_id: null as string | null,
    dador_id: null as string | null,
    potrero_id: null as string | null,
  });
  const [submitting, setSubmitting] = useState(false);

  const set = <K extends keyof typeof form>(key: K) => (val: (typeof form)[K]) =>
    setForm((prev) => ({ ...prev, [key]: val }));

  const handleTipoOrigen = (val: string) =>
    setForm((prev) => ({
      ...prev,
      tipo_origen: val as OrigenCaballo,
      padre_id: null,
      madre_id: null,
      receptora_id: null,
      dador_id: null,
    }));

  const validar = (): boolean => {
    if (form.nombre.trim() === '') {
      notifications.show({ message: 'El nombre es obligatorio.', color: 'red' });
      return false;
    }
    if (form.sexo === '') {
      notifications.show({ message: 'El sexo es obligatorio.', color: 'red' });
      return false;
    }
    if (form.categoria === '') {
      notifications.show({ message: 'La categoría es obligatoria.', color: 'red' });
      return false;
    }
    if (form.microchip.trim() !== '' && form.microchip.replace(/\D/g, '').length !== 15) {
      notifications.show({ message: 'El microchip debe tener 15 dígitos.', color: 'red' });
      return false;
    }
    return true;
  };

  const handleGuardar = async () => {
    if (!validar()) return;

    const { permitido, limite } = await verificarLimite(campoId);
    if (!permitido) {
      notifications.show({
        message: `Tu plan permite ${limite} animales. Límite alcanzado.`,
        color: 'orange',
      });
      return;
    }

    setSubmitting(true);
    const { error } = await supabase.from('caballos').insert({
      nombre: form.nombre.trim(),
      sexo: form.sexo as SexoCaballo,
      categoria: form.categoria as CategoriaCaballo,
      tipo_origen: form.tipo_origen,
      estado: 'ACTIVO',
      establecimiento_id: campoId,
      fecha_nacimiento: form.fecha_nacimiento || null,
      pelaje: form.pelaje.trim() || null,
      generacion: form.generacion.trim() || null,
      microchip: form.microchip.trim() || null,
      notas: form.observaciones.trim() || null,
      padre_id: form.padre_id,
      madre_id: form.madre_id,
      receptora_id: form.receptora_id,
      dador_id: form.dador_id,
      potrero_id: form.potrero_id,
    });
    setSubmitting(false);

    if (error) {
      notifications.show({ message: error.message, color: 'red' });
      return;
    }
    notifications.show({ title: 'Animal registrado', message: '', color: 'verde' });
    onCreado();
  };

  return (
    <Stack gap="md" p="md" maw={740} mx="auto">
      <Group>
        <ActionIcon variant="subtle" onClick={onVolver} aria-label="Volver">
          <IconArrowLeft size={18} />
        </ActionIcon>
        <Title order={3}>Nuevo animal</Title>
      </Group>

      <Paper withBorder p="md" radius="md">
        <Text fw={500} mb="sm">Datos básicos</Text>
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
          <TextInput
            label="Nombre"
            required
            placeholder="Trueno"
            value={form.nombre}
            onChange={(e) => set('nombre')(e.currentTarget.value)}
          />
          <Select
            label="Sexo"
            required
            placeholder="Seleccioná"
            data={[
              { value: 'MACHO', label: 'Macho' },
              { value: 'HEMBRA', label: 'Hembra' },
            ]}
            value={form.sexo || null}
            onChange={(v) => set('sexo')((v ?? '') as SexoCaballo | '')}
          />
          <Select
            label="Categoría"
            required
            placeholder="Seleccioná"
            data={CATEGORIAS}
            value={form.categoria || null}
            onChange={(v) => set('categoria')((v ?? '') as CategoriaCaballo | '')}
          />
          <TextInput
            label="Fecha de nacimiento"
            type="date"
            value={form.fecha_nacimiento}
            onChange={(e) => set('fecha_nacimiento')(e.currentTarget.value)}
          />
          <TextInput
            label="Generación"
            placeholder="P-24"
            description="Texto libre — no se calcula automáticamente."
            value={form.generacion}
            onChange={(e) => set('generacion')(e.currentTarget.value)}
          />
          <TextInput
            label="Pelaje"
            placeholder="Alazán"
            value={form.pelaje}
            onChange={(e) => set('pelaje')(e.currentTarget.value)}
          />
          <TextInput
            label="Microchip"
            placeholder="123456789012345"
            description="15 dígitos."
            value={form.microchip}
            onChange={(e) => set('microchip')(e.currentTarget.value)}
          />
          <Select
            label="Potrero"
            placeholder="Sin asignar"
            clearable
            data={potreros.map((p) => ({ value: p.id, label: p.nombre }))}
            value={form.potrero_id}
            onChange={set('potrero_id')}
          />
        </SimpleGrid>
      </Paper>

      <Paper withBorder p="md" radius="md">
        <Text fw={500} mb="sm">Origen y genealogía</Text>

        <Select
          label="Tipo de origen"
          mb="md"
          data={[
            { value: 'NATURAL', label: 'Natural' },
            { value: 'EMBRION', label: 'Embrión' },
            { value: 'CLON', label: 'Clon' },
          ]}
          value={form.tipo_origen}
          onChange={(v) => v && handleTipoOrigen(v)}
        />

        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
          {(form.tipo_origen === 'NATURAL' || form.tipo_origen === 'EMBRION') && (
            <>
              <Select
                label="Padre"
                placeholder="Seleccioná (macho)"
                clearable
                data={toSelect(machos)}
                value={form.padre_id}
                onChange={set('padre_id')}
              />
              <Select
                label="Madre"
                placeholder="Seleccioná (hembra)"
                clearable
                data={toSelect(hembras)}
                value={form.madre_id}
                onChange={set('madre_id')}
              />
            </>
          )}

          {form.tipo_origen === 'EMBRION' && (
            <>
              <Select
                label="Receptora"
                placeholder="Seleccioná (hembra)"
                clearable
                data={toSelect(hembras)}
                value={form.receptora_id}
                onChange={set('receptora_id')}
              />
              <Select
                label="Dador"
                placeholder="Seleccioná (macho)"
                clearable
                data={toSelect(machos)}
                value={form.dador_id}
                onChange={set('dador_id')}
              />
            </>
          )}

          {form.tipo_origen === 'CLON' && (
            <Select
              label="Dador"
              placeholder="Seleccioná (macho)"
              clearable
              data={toSelect(machos)}
              value={form.dador_id}
              onChange={set('dador_id')}
            />
          )}
        </SimpleGrid>
      </Paper>

      <Paper withBorder p="md" radius="md">
        <Textarea
          label="Observaciones"
          placeholder="Notas adicionales sobre el animal..."
          minRows={3}
          autosize
          value={form.observaciones}
          onChange={(e) => set('observaciones')(e.currentTarget.value)}
        />
      </Paper>

      <Group justify="flex-end">
        <Button variant="default" onClick={onVolver} disabled={submitting}>
          Cancelar
        </Button>
        <Button loading={submitting} onClick={handleGuardar}>
          Guardar animal
        </Button>
      </Group>
    </Stack>
  );
}

export default AltaCaballoView;
