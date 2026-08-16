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
import { LABEL_CATEGORIA } from '../formato';
import {
  CATEGORIAS,
  erroresDuplicados,
  erroresGenealogia,
  esquemaCaballo,
  sinError,
  validar,
} from '../validaciones';
import type { ErroresCampo } from '../validaciones';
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

// Las opciones salen de la lista de categorías del dominio y del mapa de
// etiquetas compartido con Hacienda: si mañana se agrega una categoría, el
// Select la ofrece solo y no hay dos listas que puedan decir cosas distintas.
const OPCIONES_CATEGORIA = CATEGORIAS.map((c) => ({
  value: c,
  label: LABEL_CATEGORIA[c],
}));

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
  const [errores, setErrores] = useState<ErroresCampo>({});

  // Editar un campo borra su error: dejar el rojo puesto mientras el usuario
  // ya lo está corrigiendo hace pensar que no se arregla con nada.
  const set = <K extends keyof typeof form>(key: K) => (val: (typeof form)[K]) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    setErrores((prev) => sinError(prev, key as string));
  };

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

  const handleGuardar = async () => {
    const resultado = validar(esquemaCaballo, form);

    // Genealogía y duplicados se validan aparte porque necesitan la lista de
    // caballos del campo, que el esquema no tiene ni debería tener. Los tres
    // mapas de error se muestran juntos: el usuario ve TODO lo que tiene que
    // corregir de una sola pasada.
    const deGenealogia = erroresGenealogia(form, caballos);
    // Los duplicados se chequean contra el microchip YA normalizado a dígitos,
    // no contra lo que quedó tipeado: "123.456" y "123456" son el mismo chip.
    const deDuplicados = erroresDuplicados(
      { nombre: form.nombre, microchip: resultado.ok ? resultado.datos.microchip : null },
      caballos,
      caballo?.id,
    );

    const extra = { ...deGenealogia, ...deDuplicados };
    if (!resultado.ok || Object.keys(extra).length > 0) {
      setErrores({ ...(resultado.ok ? {} : resultado.errores), ...extra });
      // El campo ya queda marcado en rojo; el aviso es para el que no llegó a
      // ver el rojo porque el campo con problema quedó fuera de pantalla.
      notifications.show({ message: 'Revisá los campos marcados.', color: 'red' });
      return;
    }

    setErrores({});
    setSubmitting(true);
    // resultado.datos ya viene recortado, con los vacíos en null y el
    // microchip normalizado a dígitos: no hace falta rearmar el payload.
    await onGuardar(resultado.datos);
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
            error={errores.nombre}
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
            error={errores.sexo}
          />
          <Select
            label="Categoría"
            required
            placeholder="Seleccioná"
            data={OPCIONES_CATEGORIA}
            value={form.categoria || null}
            onChange={(v) => set('categoria')((v ?? '') as CategoriaCaballo | '')}
            error={errores.categoria}
          />
          <TextInput
            label="Fecha de nacimiento"
            required
            type="date"
            value={form.fecha_nacimiento}
            onChange={(e) => set('fecha_nacimiento')(e.currentTarget.value)}
            error={errores.fecha_nacimiento}
          />
          <TextInput
            label="Generación"
            required
            placeholder="P-24"
            description="Texto libre — no se calcula automáticamente."
            value={form.generacion}
            onChange={(e) => set('generacion')(e.currentTarget.value)}
            error={errores.generacion}
          />
          <TextInput
            label="Pelaje"
            required
            placeholder="Alazán"
            value={form.pelaje}
            onChange={(e) => set('pelaje')(e.currentTarget.value)}
            error={errores.pelaje}
          />
          <TextInput
            label="Raza"
            required
            placeholder="Árabe"
            value={form.raza}
            onChange={(e) => set('raza')(e.currentTarget.value)}
            error={errores.raza}
          />
          <TextInput
            label="Microchip"
            required
            placeholder="123456789012345"
            description="15 dígitos."
            value={form.microchip}
            onChange={(e) => set('microchip')(e.currentTarget.value)}
            error={errores.microchip}
          />
          <Select
            label="Potrero"
            required
            placeholder="Sin asignar"
            clearable
            data={potreros.map((p) => ({ value: p.id, label: p.nombre }))}
            value={form.potrero_id}
            onChange={set('potrero_id')}
            error={errores.potrero_id}
          />
        </SimpleGrid>
      </Paper>

      <Paper withBorder p="md" radius="md">
        <Text fw={500} mb="sm">Origen y genealogía</Text>

        <Select
          label="Tipo de origen"
          required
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
                required
                placeholder="Seleccioná (macho)"
                clearable
                data={opciones('MACHO', form.padre_id)}
                value={form.padre_id}
                onChange={set('padre_id')}
            error={errores.padre_id}
              />
              <Select
                label="Madre"
                required
                placeholder="Seleccioná (hembra)"
                clearable
                data={opciones('HEMBRA', form.madre_id)}
                value={form.madre_id}
                onChange={set('madre_id')}
            error={errores.madre_id}
              />
            </>
          )}

          {form.tipo_origen === 'EMBRION' && (
            <>
              <Select
                label="Receptora"
                required
                placeholder="Seleccioná (hembra)"
                clearable
                data={opciones('HEMBRA', form.receptora_id)}
                value={form.receptora_id}
                onChange={set('receptora_id')}
            error={errores.receptora_id}
              />
              <Select
                label="Dador"
                required
                placeholder="Seleccioná (macho)"
                clearable
                data={opciones('MACHO', form.dador_id)}
                value={form.dador_id}
                onChange={set('dador_id')}
            error={errores.dador_id}
              />
            </>
          )}

          {form.tipo_origen === 'CLON' && (
            <Select
              label="Dador"
              required
              placeholder="Seleccioná (macho)"
              clearable
              data={opciones('MACHO', form.dador_id)}
              value={form.dador_id}
              onChange={set('dador_id')}
            error={errores.dador_id}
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
            error={errores.notas}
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
