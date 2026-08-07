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
import { useCaballos } from '../hooks/useCaballos';
import { usePotreros } from '../hooks/usePotreros';
import { esCaballoActivo } from '../types';
import type {
  Caballo,
  CaballoPayload,
  CategoriaCaballo,
  OrigenCaballo,
  SexoCaballo,
} from '../types';

interface Props {
  campoId: string;
  /** Caballo a editar. Sin esto, el formulario arranca vacío (alta). */
  caballo?: Caballo;
  titulo: string;
  textoBoton: string;
  onVolver: () => void;
  /**
   * Persiste el payload ya normalizado (trim + null en vacíos). Devuelve true
   * si guardó. La persistencia vive en la vista, no acá: el alta tiene que
   * verificar el límite de suscripción y la edición no.
   */
  onGuardar: (payload: CaballoPayload) => Promise<boolean>;
}

// Regla del CLAUDE.md: Criollo y Mestizo son las únicas razas que no
// obligan a cargar microchip. Comparación insensible a mayúsculas/tilde.
const RAZAS_SIN_MICROCHIP_OBLIGATORIO = ['criollo', 'mestizo'];

const microchipObligatorioPorRaza = (raza: string): boolean => {
  const razaNormalizada = raza
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return razaNormalizada !== '' && !RAZAS_SIN_MICROCHIP_OBLIGATORIO.includes(razaNormalizada);
};

const CATEGORIAS: { value: CategoriaCaballo; label: string }[] = [
  { value: 'PADRILLO', label: 'Padrillo' },
  { value: 'CAPADO', label: 'Capado' },
  { value: 'YEGUA', label: 'Yegua' },
  { value: 'POTRILLO', label: 'Potrillo' },
  { value: 'POTRILLA', label: 'Potrilla' },
  { value: 'YEGUA_RECEPTORA', label: 'Yegua receptora' },
];

/**
 * Formulario de datos de un caballo, compartido por el alta y la edición.
 * Las únicas diferencias entre los dos flujos son props: precarga (`caballo`),
 * textos, y qué hace `onGuardar`. No duplicar estos campos ni estas
 * validaciones en ninguna vista.
 */
function CaballoForm({ campoId, caballo, titulo, textoBoton, onVolver, onGuardar }: Props) {
  const { caballos, fetchCaballos } = useCaballos();
  const { potreros, fetchPotreros } = usePotreros();

  useEffect(() => {
    void fetchCaballos(campoId);
  }, [campoId]);

  useEffect(() => {
    void fetchPotreros(campoId);
  }, [campoId]);

  // Inicialización perezosa: el estado se arma UNA sola vez con los datos
  // precargados. No hay ningún efecto que sincronice `caballo` → `form`, y es
  // a propósito: un efecto así pisaría lo que el usuario está tipeando cuando
  // llega el refetch de caballos.
  const [form, setForm] = useState(() => ({
    nombre: caballo?.nombre ?? '',
    sexo: (caballo?.sexo ?? '') as SexoCaballo | '',
    categoria: (caballo?.categoria ?? '') as CategoriaCaballo | '',
    tipo_origen: (caballo?.tipo_origen ?? 'NATURAL') as OrigenCaballo,
    fecha_nacimiento: caballo?.fecha_nacimiento ?? '',
    pelaje: caballo?.pelaje ?? '',
    raza: caballo?.raza ?? '',
    generacion: caballo?.generacion ?? '',
    microchip: caballo?.microchip ?? '',
    notas: caballo?.notas ?? '',
    padre_id: caballo?.padre_id ?? null,
    madre_id: caballo?.madre_id ?? null,
    receptora_id: caballo?.receptora_id ?? null,
    dador_id: caballo?.dador_id ?? null,
    potrero_id: caballo?.potrero_id ?? null,
  }));
  const [submitting, setSubmitting] = useState(false);

  const set = <K extends keyof typeof form>(key: K) => (val: (typeof form)[K]) =>
    setForm((prev) => ({ ...prev, [key]: val }));

  /**
   * Opciones de genealogía para un sexo dado. Excluye al propio caballo que se
   * está editando (nadie es su propio padre) y, salvo que ya esté elegido,
   * a los inactivos. La excepción del valor actual evita que al editar un
   * animal cuyo padre fue vendido el Select aparezca vacío.
   */
  const opciones = (sexo: SexoCaballo, valorActual: string | null) =>
    caballos
      .filter(
        (c) =>
          c.sexo === sexo &&
          c.id !== caballo?.id &&
          (esCaballoActivo(c) || c.id === valorActual),
      )
      .map((c) => ({ value: c.id, label: c.nombre }));

  // Solo se dispara desde el onChange del Select, nunca al montar: cambiar el
  // tipo de origen limpia la genealogía que dejó de aplicar. El guard de
  // igualdad evita borrar la genealogía real si el usuario reselecciona el
  // mismo valor que ya tenía.
  const handleTipoOrigen = (val: string) =>
    setForm((prev) =>
      prev.tipo_origen === val
        ? prev
        : {
            ...prev,
            tipo_origen: val as OrigenCaballo,
            padre_id: null,
            madre_id: null,
            receptora_id: null,
            dador_id: null,
          },
    );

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
    if (microchipObligatorioPorRaza(form.raza) && form.microchip.trim() === '') {
      notifications.show({
        message: 'El microchip es obligatorio para esta raza (solo Criollo y Mestizo quedan exceptuados).',
        color: 'red',
      });
      return false;
    }
    return true;
  };

  const handleGuardar = async () => {
    if (!validar()) return;

    setSubmitting(true);
    await onGuardar({
      nombre: form.nombre.trim(),
      sexo: form.sexo as SexoCaballo,
      categoria: form.categoria as CategoriaCaballo,
      tipo_origen: form.tipo_origen,
      fecha_nacimiento: form.fecha_nacimiento || null,
      pelaje: form.pelaje.trim() || null,
      raza: form.raza.trim() || null,
      generacion: form.generacion.trim() || null,
      microchip: form.microchip.trim() || null,
      notas: form.notas.trim() || null,
      padre_id: form.padre_id,
      madre_id: form.madre_id,
      receptora_id: form.receptora_id,
      dador_id: form.dador_id,
      potrero_id: form.potrero_id,
    });
    setSubmitting(false);
  };

  return (
    <Stack gap="md" p="md" maw={740} mx="auto">
      <Group>
        <ActionIcon variant="subtle" onClick={onVolver} aria-label="Volver">
          <IconArrowLeft size={22} />
        </ActionIcon>
        <Title order={3}>{titulo}</Title>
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
            label="Raza"
            placeholder="Árabe"
            description={
              microchipObligatorioPorRaza(form.raza)
                ? 'Microchip obligatorio para esta raza.'
                : undefined
            }
            value={form.raza}
            onChange={(e) => set('raza')(e.currentTarget.value)}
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
                data={opciones('MACHO', form.padre_id)}
                value={form.padre_id}
                onChange={set('padre_id')}
              />
              <Select
                label="Madre"
                placeholder="Seleccioná (hembra)"
                clearable
                data={opciones('HEMBRA', form.madre_id)}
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
                data={opciones('HEMBRA', form.receptora_id)}
                value={form.receptora_id}
                onChange={set('receptora_id')}
              />
              <Select
                label="Dador"
                placeholder="Seleccioná (macho)"
                clearable
                data={opciones('MACHO', form.dador_id)}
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
              data={opciones('MACHO', form.dador_id)}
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
          value={form.notas}
          onChange={(e) => set('notas')(e.currentTarget.value)}
        />
      </Paper>

      <Group justify="flex-end">
        <Button variant="default" onClick={onVolver} disabled={submitting}>
          Cancelar
        </Button>
        <Button loading={submitting} onClick={handleGuardar}>
          {textoBoton}
        </Button>
      </Group>
    </Stack>
  );
}

export default CaballoForm;
