import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Autocomplete,
  Button,
  Center,
  FileInput,
  Image,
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
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconGitMerge,
  IconId,
  IconNote,
  IconPalette,
  IconPhoto,
  IconUpload,
  IconTag,
} from '@tabler/icons-react';
import { useMediaQuery } from '@mantine/hooks';
import { useCaballos } from '../hooks/useCaballos';
import { usePotreros } from '../hooks/usePotreros';
import TituloTarjeta from './TituloTarjeta';
import {
  camposDeOrigenVisibles, candidatosPara, resolverVinculo, textoInicialDeVinculo,
  vinculosVisibles,
} from '../genealogia';
import type { ClaveVinculo } from '../genealogia';
import { extensionDe } from '../croquis';
import {
  CALIFICACIONES, CATEGORIAS_ADULTO, CATEGORIAS_CRIA, PELAJES,
  estadoReproductivoTrasCambioDeSexo,
} from '../types';
import {
  LABEL_CALIFICACION, LABEL_CATEGORIA, LABEL_ESTADO_REPRODUCTIVO, LABEL_ORIGEN,
  LABEL_PELAJE, LABEL_TIPO, RANGO_ETARIO_CATEGORIA,
} from '../formato';
import {
  ORIGENES,
  TIPOS_POR_SEXO,
  erroresDuplicados,
  esquemaCaballo,
  sinError,
  validar,
} from '../validaciones';
import type { ErroresCampo } from '../validaciones';
import type {
  Caballo,
  CaballoPayload,
  Calificacion,
  CategoriaCaballo,
  OrigenCaballo,
  Pelaje,
  SexoCaballo,
  TipoCaballo,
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
   *
   * `fotoCroquis` sólo llega desde el alta, y por el mismo motivo la subida se
   * hace allá y no acá: la ruta del bucket incluye el id del caballo
   * (`{campo}/{caballo}.{ext}`), que no existe hasta después del INSERT. El
   * formulario retiene el archivo; quien lo sube es el que acaba de crear la
   * fila y tiene el id en la mano.
   */
  onGuardar: (payload: CaballoPayload, fotoCroquis: File | null) => Promise<boolean>;
}

// Las opciones salen de la lista de categorías del dominio y del mapa de
// etiquetas compartido con Hacienda: si mañana se agrega una categoría, el
// Select la ofrece sola y no hay dos listas que puedan decir cosas distintas.
//
// Van AGRUPADAS en cría y adultos, que es como las dibujó el veterinario y como
// se piensan: ocho opciones planas obligan a leerlas todas para encontrar la
// que se busca. El rango de edad va en la etiqueta de las de cría —"Destete ·
// 6 meses a 1,5 años"— porque es la única forma de que alguien que no conoce
// los cortes elija bien la primera vez; es una AYUDA y no una regla, la etapa
// la mueve el evento y no el almanaque.
const OPCIONES_CATEGORIA = [
  {
    group: 'Cría',
    items: CATEGORIAS_CRIA.map((c) => ({
      value: c,
      label: `${LABEL_CATEGORIA[c]} · ${RANGO_ETARIO_CATEGORIA[c]}`,
    })),
  },
  {
    group: 'Adultos',
    items: CATEGORIAS_ADULTO.map((c) => ({ value: c, label: LABEL_CATEGORIA[c] })),
  },
];

/**
 * La ayuda del campo va DEBAJO del input, no arriba.
 *
 * Con el orden por defecto de Mantine (label · description · input) un campo
 * con ayuda empuja su input hacia abajo, y en una grilla de dos columnas los
 * dos inputs de la misma fila quedan a distinta altura. Con la mitad de los
 * campos de este formulario llevando ayuda, la grilla entera se veía torcida.
 */
/**
 * Hasta dónde se estira el formulario en escritorio.
 *
 * Eran 740px, que en un monitor dejaba dos columnas angostas y media pantalla
 * vacía a cada lado. Con 1400 cada sección entra en UNA fila de cuatro campos,
 * así que el formulario completo se ve casi sin scrollear — que es lo que
 * cambia de verdad la sensación de "esto es larguísimo".
 *
 * No es "sin límite" a propósito: en un monitor ancho, un campo de texto de
 * 1800px es peor que uno de 300, y el ojo pierde la línea entre el label y el
 * dato. `mx="auto"` lo centra cuando la pantalla da más.
 */
const ANCHO_MAXIMO = 1400;

/**
 * Tope de peso de la foto, espejo del `file_size_limit` del bucket (migración
 * 010). Se valida acá también para poder decirlo con palabras: el error crudo
 * de Supabase por tamaño no le dice nada a un veterinario, y llega recién
 * después de haber subido.
 */
const MAX_FOTO = 5 * 1024 * 1024;

/** Los seis campos que salen de resolver los tres vínculos. */
type VinculosResueltos = Pick<
  CaballoPayload,
  | 'padre_id' | 'padre_nombre'
  | 'madre_id' | 'madre_nombre'
  | 'receptora_id' | 'receptora_nombre'
>;

/**
 * Las opciones del pelaje, compartidas por el del animal y el de la receptora:
 * son la misma nomenclatura y con dos listas podrían dejar de serlo.
 *
 * `searchable` en los dos Select: son once y escribir "tor" para llegar a
 * Tordillo es más rápido que recorrerlos con el dedo en un celular.
 */
const OPCIONES_PELAJE = PELAJES.map((p) => ({ value: p, label: LABEL_PELAJE[p] }));

const ORDEN_CAMPO: ('label' | 'input' | 'description' | 'error')[] = [
  'label', 'input', 'description', 'error',
];

const OPCIONES_CALIFICACION = CALIFICACIONES.map((c) => ({
  value: c,
  label: LABEL_CALIFICACION[c],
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
  // Mismo corte que el AppShell. `getInitialValueInEffect: false` para no
  // pintar una vez el layout de escritorio y corregirlo después: en un
  // formulario de cinco tarjetas ese parpadeo se ve entero.
  const enCelular = useMediaQuery('(max-width: 48em)', false, {
    getInitialValueInEffect: false,
  });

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
    tipo: (caballo?.tipo ?? '') as TipoCaballo | '',
    calificacion: (caballo?.calificacion ?? '') as Calificacion | '',
    // Arranca VACÍO y no en 'NATURAL'. Con un default puesto, un alta rápida
    // deja a todos los animales declarados como naturales sin que nadie lo
    // haya dicho — es la misma regla que no fabricar una cifra cuando falta el
    // dato: un origen inventado no se distingue después de uno real.
    tipo_origen: (caballo?.tipo_origen ?? '') as OrigenCaballo | '',
    fecha_nacimiento: caballo?.fecha_nacimiento ?? '',
    pelaje: (caballo?.pelaje ?? '') as Pelaje | '',
    raza: caballo?.raza ?? '',
    // Los tres campos propios del origen. Viven en el mismo estado que el
    // resto: el esquema los valida y los limpia igual que a los demás.
    centro_transferencia: caballo?.centro_transferencia ?? '',
    receptora_pelaje: (caballo?.receptora_pelaje ?? '') as Pelaje | '',
    origen_notas: caballo?.origen_notas ?? '',
    generacion: caballo?.generacion ?? '',
    microchip: caballo?.microchip ?? '',
    notas: caballo?.notas ?? '',
    potrero_id: caballo?.potrero_id ?? null,
  }));

  /**
   * Lo que el usuario TIPEÓ en cada vínculo, o `null` si todavía no lo tocó.
   *
   * El `null` no es "vacío", es "sin tocar", y esa diferencia es lo que hace
   * que la edición funcione: el texto que hay que mostrar al abrirla sale de
   * resolver `padre_id` contra la lista de caballos, que llega DESPUÉS del
   * primer render. Guardando el texto en el estado inicial quedaría vacío para
   * siempre; sincronizarlo con un efecto pisaría lo que el usuario está
   * tipeando cuando entra el refetch —el mismo motivo por el que no hay ningún
   * efecto que sincronice `caballo` → `form`—. Derivarlo mientras no se tocó
   * resuelve las dos cosas sin efectos.
   */
  const [vinculos, setVinculos] = useState<Record<ClaveVinculo, string | null>>({
    padre: null, madre: null, receptora: null,
  });
  const [submitting, setSubmitting] = useState(false);
  const [errores, setErrores] = useState<ErroresCampo>({});

  /**
   * La foto de la reseña, todavía SIN subir.
   *
   * Se retiene hasta que el animal exista: la ruta del bucket lleva su id. Si
   * el alta falla, el archivo se descarta con el formulario y no queda nada
   * huérfano en el bucket — que es el problema de subir primero y crear
   * después.
   *
   * Sólo se pide en el ALTA. En la edición esta sección no se muestra porque
   * la ficha ya tiene su tarjeta de croquis, que además deja dibujar encima:
   * dos lugares para subir la misma foto es cómo se termina con dos
   * comportamientos distintos para lo mismo.
   */
  const [fotoCroquis, setFotoCroquis] = useState<File | null>(null);
  const [errorFoto, setErrorFoto] = useState<string | null>(null);
  const esAlta = caballo === undefined;

  // Vista previa local: no toca la red, sale del archivo que el usuario acaba
  // de elegir. Se libera al cambiarla para no acumular blobs en memoria.
  const previa = useMemo(
    () => (fotoCroquis ? URL.createObjectURL(fotoCroquis) : null),
    [fotoCroquis],
  );
  useEffect(() => () => { if (previa) URL.revokeObjectURL(previa); }, [previa]);

  /**
   * Se está corrigiendo el sexo de una hembra que tenía estado reproductivo.
   *
   * Se calcula comparando contra lo GUARDADO y no contra el valor anterior del
   * formulario: lo que importa es qué se va a perder al guardar, no cuántas
   * veces se tocó el desplegable de ida y vuelta.
   */
  const seVaAPerderElEstado = caballo?.estado_reproductivo != null
    && caballo.sexo === 'HEMBRA'
    && form.sexo === 'MACHO';

  /** Lo tipeado si el usuario lo tocó; si no, lo que hay guardado. */
  const textoVinculo = (clave: ClaveVinculo): string => (
    vinculos[clave] ?? textoInicialDeVinculo(
      {
        id: caballo?.[`${clave}_id`] ?? null,
        nombre: caballo?.[`${clave}_nombre`] ?? null,
      },
      caballos,
    )
  );

  const setVinculo = (clave: ClaveVinculo) => (valor: string) => {
    setVinculos((prev) => ({ ...prev, [clave]: valor }));
    setErrores((prev) => sinError(prev, `${clave}_id`));
  };

  const elegirFoto = (archivo: File | null) => {
    setErrorFoto(null);
    if (archivo === null) { setFotoCroquis(null); return; }

    // Las dos validaciones que hace el bucket, hechas ANTES de subir: si se
    // dejan para el servidor, el usuario completa el alta entera y recién ahí
    // se entera de que la foto no iba.
    if (extensionDe(archivo.type) === null) {
      setErrorFoto('Tiene que ser una imagen PNG, JPG o WEBP.');
      return;
    }
    if (archivo.size > MAX_FOTO) {
      setErrorFoto(`La foto pesa ${(archivo.size / 1024 / 1024).toFixed(1)} MB `
        + `y el máximo es ${MAX_FOTO / 1024 / 1024} MB.`);
      return;
    }
    setFotoCroquis(archivo);
  };

  // Editar un campo borra su error: dejar el rojo puesto mientras el usuario
  // ya lo está corrigiendo hace pensar que no se arregla con nada.
  const set = <K extends keyof typeof form>(key: K) => (val: (typeof form)[K]) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    setErrores((prev) => sinError(prev, key as string));
  };

  /**
   * Cambiar el tipo de origen limpia los vínculos que dejan de estar en
   * pantalla.
   *
   * Sin esto, escribir un dador y después pasar a Natural lo dejaba escrito y
   * se guardaba igual: un dato invisible en pantalla y presente en la base, que
   * es el peor caso porque nadie puede verlo para corregirlo. Padre y madre NO
   * se limpian —se ofrecen para todos los orígenes—, así que pasar de Natural a
   * Embrión ya no hace perder una genealogía que sigue siendo cierta.
   */
  const handleTipoOrigen = (val: string) => {
    if (form.tipo_origen === val) return;
    const origen = val as OrigenCaballo | '';
    const siguen = new Set(vinculosVisibles(origen).map((v) => v.clave));
    // Los campos propios del origen se limpian con el mismo criterio y por el
    // mismo motivo que los vínculos: un centro embrionario escrito y después
    // escondido al pasar a Natural se guardaría igual.
    const siguenCampos = new Set(camposDeOrigenVisibles(origen).map((c) => c.clave));
    setForm((prev) => ({
      ...prev,
      tipo_origen: origen,
      centro_transferencia: siguenCampos.has('centro_transferencia')
        ? prev.centro_transferencia : '',
      receptora_pelaje: siguenCampos.has('receptora_pelaje') ? prev.receptora_pelaje : '',
      origen_notas: siguenCampos.has('origen_notas') ? prev.origen_notas : '',
    }));
    setVinculos((prev) => ({
      padre: siguen.has('padre') ? prev.padre : null,
      madre: siguen.has('madre') ? prev.madre : null,
      receptora: siguen.has('receptora') ? prev.receptora : null,
    }));
  };

  /**
   * Lleva la pantalla al primer campo con error y lo enfoca.
   *
   * El formulario tiene seis tarjetas: el campo que falta puede estar a dos
   * pantallas de scroll del botón de guardar, y sin esto el usuario recibía un
   * "revisá los campos marcados" sin ningún marcado a la vista. Buscar por
   * `[data-error]` y no por una lista de campos ordenada a mano es lo que hace
   * que siga funcionando cuando se agregue o se mueva un campo: el orden del
   * DOM ES el orden visual, y no hay una segunda lista que pueda quedar
   * desincronizada.
   *
   * Va dentro de un `requestAnimationFrame` porque `setErrores` todavía no
   * pintó: sin eso se busca sobre el DOM anterior, donde no hay ningún error.
   */
  const llevarAlPrimerError = () => {
    requestAnimationFrame(() => {
      const campo = document.querySelector<HTMLElement>('[data-error="true"]');
      if (!campo) return;
      campo.scrollIntoView({ behavior: 'smooth', block: 'center' });
      // `preventScroll` para no pelear con el scroll suave de arriba: el foco
      // por sí solo salta de golpe y deja el campo pegado al borde.
      campo.focus({ preventScroll: true });
    });
  };

  const handleGuardar = async () => {
    const resultado = validar(esquemaCaballo, form);

    // Genealogía y duplicados se validan aparte porque necesitan la lista de
    // caballos del campo, que el esquema no tiene ni debería tener. Los tres
    // mapas de error se muestran juntos: el usuario ve TODO lo que tiene que
    // corregir de una sola pasada.
    //
    // Cada vínculo se resuelve contra la lista: si el nombre es de un animal
    // del campo queda el id, y si no, el texto. La regla vive en
    // `genealogia.ts` — acá sólo se recorren los cuatro.
    const deGenealogia: ErroresCampo = {};
    // Arranca con los ocho en null y no vacío: un vínculo que se borró tiene
    // que viajar como NULL para que el UPDATE lo limpie. Con el objeto vacío,
    // las claves ausentes dejarían el valor viejo en la base y sacar un padre
    // mal cargado no tendría efecto.
    const resueltos: VinculosResueltos = {
      padre_id: null, padre_nombre: null,
      madre_id: null, madre_nombre: null,
      receptora_id: null, receptora_nombre: null,
    };
    for (const { clave, sexo, etiqueta } of vinculosVisibles(form.tipo_origen)) {
      const r = resolverVinculo(
        textoVinculo(clave),
        caballos,
        sexo,
        { elCampo: etiqueta, delSexo: sexo },
      );
      if (r.ok) {
        resueltos[`${clave}_id`] = r.vinculo.id;
        resueltos[`${clave}_nombre`] = r.vinculo.nombre;
      } else {
        deGenealogia[`${clave}_id`] = r.error;
      }
    }
    // Los duplicados se chequean contra el microchip YA normalizado a dígitos,
    // no contra lo que quedó tipeado: "123.456" y "123456" son el mismo chip.
    const deDuplicados = erroresDuplicados(
      { nombre: form.nombre, microchip: resultado.ok ? resultado.datos.microchip : null },
      caballos,
      caballo?.id,
    );

    const extra = { ...deGenealogia, ...deDuplicados };
    if (!resultado.ok || Object.keys(extra).length > 0) {
      const todos = { ...(resultado.ok ? {} : resultado.errores), ...extra };
      setErrores(todos);

      const cuantos = Object.keys(todos).length;
      notifications.show({
        message: cuantos === 1
          ? 'Falta corregir un campo.'
          : `Faltan corregir ${cuantos} campos.`,
        color: 'red',
      });
      llevarAlPrimerError();
      return;
    }

    setErrores({});
    setSubmitting(true);
    // resultado.datos ya viene recortado, con los vacíos en null y el
    // microchip normalizado a dígitos: no hace falta rearmar el payload.
    //
    // El estado reproductivo NO es un campo de este formulario —se cambia con
    // eventos o desde el menú de la ficha—, pero tiene que viajar igual: el
    // CHECK de la base lo cruza con el sexo, así que corregir el sexo de una
    // yegua que tenía algo cargado sin limpiarlo hace que Postgres RECHACE el
    // UPDATE entero. La regla vive en types.ts, no acá.
    await onGuardar({
      ...resultado.datos,
      ...resueltos,
      estado_reproductivo: estadoReproductivoTrasCambioDeSexo(
        resultado.datos.sexo,
        caballo?.estado_reproductivo,
      ),
    }, fotoCroquis);
    setSubmitting(false);
  };

  return (
    <Stack gap="md" p="md" maw={ANCHO_MAXIMO} mx="auto">
      {/* El volver va con TEXTO y no como ícono suelto: ningún ícono de
          navegación va solo (regla 1.1). Antes era un ActionIcon pelado, que
          en este perfil de usuario es justo el control que no se reconoce. */}
      <div>
        <Button
          variant="subtle"
          color="gray"
          size="compact-sm"
          leftSection={<IconArrowLeft size={18} />}
          onClick={onVolver}
          mb="xs"
        >
          Volver
        </Button>
        <Title order={2}>{titulo}</Title>
        <Text c="dimmed" size="sm" mt={4}>
          Los campos con <Text span c="red" inherit>*</Text> son obligatorios.
          El resto —potrero, fecha de nacimiento, microchip, pelaje, raza,
          origen, genealogía y calificación— se puede completar después.
        </Text>
      </div>

      <Paper withBorder p="md" radius="md">
        <TituloTarjeta
          icono={<IconId size={18} />}
          texto="Identificación"
          ayuda="Con qué se reconoce al animal."
        />
        {/* Cuatro campos, cuatro columnas en escritorio: la sección entra en
            una sola fila. En pantallas medianas baja a dos y en el celular a
            una, que es donde el formulario se llena de verdad. */}
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }} spacing="sm" mt="md">
          <TextInput
            label="Nombre"
            required
            placeholder="Trueno"
            value={form.nombre}
            onChange={(e) => set('nombre')(e.currentTarget.value)}
            error={errores.nombre}
          />
          <TextInput
            label="Microchip"
            placeholder="123456789012345"
            description="Opcional. Si lo cargás, tienen que ser 15 dígitos."
            inputWrapperOrder={ORDEN_CAMPO}
            value={form.microchip}
            onChange={(e) => set('microchip')(e.currentTarget.value)}
            error={errores.microchip}
          />
          <TextInput
            label="Fecha de nacimiento"
            type="date"
            description="Opcional. Sin ella no se puede calcular la edad."
            inputWrapperOrder={ORDEN_CAMPO}
            value={form.fecha_nacimiento}
            onChange={(e) => set('fecha_nacimiento')(e.currentTarget.value)}
            error={errores.fecha_nacimiento}
          />
          <TextInput
            label="Generación"
            required
            placeholder="P-24"
            description="Texto libre — no se calcula de la fecha."
            inputWrapperOrder={ORDEN_CAMPO}
            value={form.generacion}
            onChange={(e) => set('generacion')(e.currentTarget.value)}
            error={errores.generacion}
          />
        </SimpleGrid>
      </Paper>

      {/* Sexo, tipo, categoría y calificación van JUNTOS y en ese orden porque
          se contestan en cadena: el tipo depende del sexo, y las cuatro
          responden a la misma pregunta —qué es este animal y en qué anda—.
          Antes estaban desparramadas entre el nombre y el pelaje, con la
          fecha de nacimiento en el medio. */}
      <Paper withBorder p="md" radius="md">
        <TituloTarjeta
          icono={<IconTag size={18} />}
          texto="Clasificación"
          ayuda="Qué es el animal y en qué anda hoy."
        />
        {/* Corregir el sexo de una hembra que tiene estado reproductivo
            cargado se lo borra —un macho no puede estar preñado—, y eso se
            avisa ANTES de guardar. Sin el aviso el dato desaparece en
            silencio, y es justo el que más caro sale perder en un haras. */}
        {seVaAPerderElEstado && (
          <Alert
            color="orange"
            variant="light"
            icon={<IconAlertTriangle size={18} />}
            mt="md"
          >
            {caballo?.nombre} figura como{' '}
            <b>{LABEL_ESTADO_REPRODUCTIVO[caballo!.estado_reproductivo!]}</b>.
            Al guardarla como macho ese estado se borra, porque sólo lo llevan
            las hembras.
          </Alert>
        )}
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }} spacing="sm" mt="md">
          <Select
            label="Sexo"
            required
            placeholder="Seleccioná"
            data={[
              { value: 'MACHO', label: 'Macho' },
              { value: 'HEMBRA', label: 'Hembra' },
            ]}
            value={form.sexo || null}
            // Cambiar el sexo LIMPIA el tipo: "Receptora" deja de existir al
            // pasar a macho, y dejarlo puesto mostraría en el select un valor
            // que ya no está entre las opciones — se ve como un campo vacío
            // que en realidad tiene algo cargado, y el error recién aparece al
            // guardar.
            onChange={(v) => {
              set('sexo')((v ?? '') as SexoCaballo | '');
              set('tipo')('');
            }}
            error={errores.sexo}
          />
          {/* El TIPO va pegado al sexo porque depende de él: las opciones
              cambian según qué se haya elegido arriba. */}
          <Select
            label="Tipo"
            required
            placeholder={form.sexo === '' ? 'Elegí primero el sexo' : 'Seleccioná'}
            // Sin sexo elegido no se ofrece nada: mostrar los cuatro dejaría
            // marcar "Receptora" en un macho y recién avisarlo al guardar.
            disabled={form.sexo === ''}
            description={form.sexo === 'MACHO'
              ? 'Entero (padrillo) o castrado (capado).'
              : form.sexo === 'HEMBRA' ? 'De manada o receptora de embriones.' : ' '}
            inputWrapperOrder={ORDEN_CAMPO}
            data={form.sexo === '' ? [] : TIPOS_POR_SEXO[form.sexo].map((t) => ({
              value: t,
              label: LABEL_TIPO[t],
            }))}
            value={form.tipo || null}
            onChange={(v) => set('tipo')((v ?? '') as TipoCaballo | '')}
            error={errores.tipo}
          />
          <Select
            label="Categoría"
            required
            placeholder="Seleccioná"
            description="Las de cría las mueve el evento que registres (destete, doma…)."
            inputWrapperOrder={ORDEN_CAMPO}
            data={OPCIONES_CATEGORIA}
            value={form.categoria || null}
            onChange={(v) => set('categoria')((v ?? '') as CategoriaCaballo | '')}
            error={errores.categoria}
          />
          {/* Opcional a propósito: a un potrillo al pie nadie le puede poner
              todavía una A, y exigirla garantiza que se cargue cualquier cosa
              para poder pasar de pantalla. */}
          <Select
            label="Calificación"
            placeholder="Sin calificar"
            description="Opcional. De A (mejor) a E."
            inputWrapperOrder={ORDEN_CAMPO}
            clearable
            data={OPCIONES_CALIFICACION}
            value={form.calificacion || null}
            onChange={(v) => set('calificacion')((v ?? '') as Calificacion | '')}
            error={errores.calificacion}
          />
        </SimpleGrid>
      </Paper>

      <Paper withBorder p="md" radius="md">
        <TituloTarjeta
          icono={<IconPalette size={18} />}
          texto="Características y ubicación"
          ayuda="Cómo se ve y dónde está."
        />
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="sm" mt="md">
          {/* Lista cerrada desde la migración 020: con texto libre, "Alazan",
              "alazán" y "Al." eran tres pelajes distintos para la base y
              ninguno se podía contar ni filtrar. `searchable` porque son once
              y escribir "tor" llega a Tordillo más rápido que recorrerlos. */}
          <Select
            label="Pelaje"
            placeholder="Sin cargar"
            description="Opcional. Escribí para buscar."
            inputWrapperOrder={ORDEN_CAMPO}
            searchable
            clearable
            data={OPCIONES_PELAJE}
            value={form.pelaje || null}
            onChange={(v) => set('pelaje')((v ?? '') as Pelaje | '')}
            error={errores.pelaje}
          />
          <TextInput
            label="Raza"
            placeholder="Árabe"
            value={form.raza}
            onChange={(e) => set('raza')(e.currentTarget.value)}
            error={errores.raza}
          />
          <Select
            label="Potrero"
            placeholder={potreros.length === 0 ? 'No hay potreros cargados' : 'Sin asignar'}
            description={potreros.length === 0
              ? 'Se crean desde Potreros y Mapa.'
              : 'Opcional. Se puede asignar después.'}
            inputWrapperOrder={ORDEN_CAMPO}
            // Sin potreros cargados el desplegable no despliega nada, y decirlo
            // en el placeholder evita que alguien lo toque tres veces creyendo
            // que no anda.
            disabled={potreros.length === 0}
            clearable
            data={potreros.map((p) => ({ value: p.id, label: p.nombre }))}
            value={form.potrero_id}
            onChange={set('potrero_id')}
            error={errores.potrero_id}
          />
        </SimpleGrid>
      </Paper>

      <Paper withBorder p="md" radius="md">
        <TituloTarjeta
          icono={<IconGitMerge size={18} />}
          texto="Origen y genealogía"
          ayuda="De dónde viene. Se puede completar más adelante."
        />

        {/* Con ancho propio: un desplegable de tres opciones estirado a 1400px
            deja la palabra "Natural" sola contra el borde izquierdo y un metro
            de vacío a la derecha. */}
        <Select
          label="Tipo de origen"
          placeholder="Sin definir"
          description="Opcional. Define qué vínculos se piden abajo."
          inputWrapperOrder={ORDEN_CAMPO}
          clearable
          mt="md"
          mb="md"
          maw={{ base: '100%', sm: 320 }}
          data={ORIGENES.map((o) => ({ value: o, label: LABEL_ORIGEN[o] }))}
          value={form.tipo_origen || null}
          onChange={(v) => handleTipoOrigen(v ?? '')}
        />

        {/* Cada vínculo se ELIGE de la lista o se ESCRIBE a mano, en el mismo
            campo. El desplegable sugiere los animales del establecimiento; si
            el padre está en otro haras —que es lo normal cuando se compró un
            servicio— se escribe el nombre y listo. Con un `Select` puro ese
            caso no tenía forma de cargarse y el dato se perdía entero por no
            poder representarlo.

            Qué se guarda lo decide `resolverVinculo()` en genealogia.ts: si el
            nombre coincide con un animal del campo queda el VÍNCULO (navegable,
            y sobrevive a que le cambien el nombre al padre); si no, queda el
            texto. Nunca los dos — lo garantiza un CHECK de la migración 017.

            La genealogía es opcional y por eso ninguno lleva `required`: un
            campo marcado como obligatorio que después deja guardar vacío enseña
            que los asteriscos de la app no significan nada. */}
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }} spacing="sm">
          {vinculosVisibles(form.tipo_origen)
            .map(({ clave, rotulo, sexo }) => {
              const texto = textoVinculo(clave);
              const candidatos = candidatosPara(caballos, sexo, caballo?.id);
              // Se muestra sólo cuando lo escrito NO es de la lista: mientras
              // coincide con un animal del campo el vínculo es real y no hace
              // falta aclarar nada.
              const esDeAfuera = texto.trim() !== ''
                && !candidatos.some((c) => c.nombre === texto);

              // La RECEPTORA se carga como NÚMERO y va en un campo de texto
              // libre, no en un desplegable: la mayoría de las veces la
              // receptora es del centro y no está cargada en este campo, así
              // que una lista de yeguas propias no tiene nada para ofrecer.
              // El vínculo se mantiene igual cuando ese número SÍ coincide con
              // una yegua del establecimiento — de eso se encarga
              // `resolverVinculo()`, que es el mismo camino para los tres.
              if (clave === 'receptora') {
                return (
                  <TextInput
                    key={clave}
                    label={rotulo}
                    placeholder="Ej: 428"
                    description={esDeAfuera
                      ? 'No es una yegua de este campo: se guarda sólo el número.'
                      : 'Si coincide con una yegua del campo, queda vinculada.'}
                    inputWrapperOrder={ORDEN_CAMPO}
                    value={texto}
                    onChange={(e) => setVinculo(clave)(e.currentTarget.value)}
                    error={errores[`${clave}_id`]}
                  />
                );
              }

              return (
                <Autocomplete
                  key={clave}
                  label={rotulo}
                  placeholder="Elegí o escribí un nombre"
                  description={esDeAfuera
                    ? 'No está en este campo: se guarda sólo el nombre.'
                    : `${sexo === 'MACHO' ? 'Machos' : 'Hembras'} de este establecimiento.`}
                  inputWrapperOrder={ORDEN_CAMPO}
                  data={candidatos.map((c) => c.nombre)}
                  value={texto}
                  onChange={setVinculo(clave)}
                  error={errores[`${clave}_id`]}
                />
              );
            })}

          {/* Los campos propios del origen —el centro y el pelaje de la
              receptora— van en la MISMA grilla que los vínculos: es una sola
              pregunta ("de dónde viene este animal") y partirla en dos bloques
              la hace parecer dos. Cuáles se dibujan lo decide
              `camposDeOrigenVisibles()`, la misma función que usa el guardado
              para limpiar los que no están en pantalla. */}
          {camposDeOrigenVisibles(form.tipo_origen)
            .filter(({ forma }) => forma !== 'notas')
            .map(({ clave, rotulo, forma }) => (
              forma === 'pelaje'
                ? (
                  <Select
                    key={clave}
                    label={rotulo}
                    placeholder="Sin cargar"
                    description="Opcional. Escribí para buscar."
                    inputWrapperOrder={ORDEN_CAMPO}
                    searchable
                    clearable
                    data={OPCIONES_PELAJE}
                    value={form.receptora_pelaje || null}
                    onChange={(v) => set('receptora_pelaje')((v ?? '') as Pelaje | '')}
                    error={errores[clave]}
                  />
                )
                : (
                  <TextInput
                    key={clave}
                    label={rotulo}
                    placeholder="Ej: Haras Los Álamos"
                    description="Opcional. De dónde salió el animal."
                    inputWrapperOrder={ORDEN_CAMPO}
                    value={form.centro_transferencia}
                    onChange={(e) => set('centro_transferencia')(e.currentTarget.value)}
                    error={errores[clave]}
                  />
                )
            ))}
        </SimpleGrid>

        {/* Las observaciones del origen van APARTE y a lo ancho, no como una
            celda más de la grilla: es texto corrido y adentro de una columna de
            un cuarto de pantalla no se puede leer lo que se escribió. Son
            distintas de las Observaciones del animal, que están en su propia
            tarjeta: aquéllas son del animal, éstas de cómo se originó. */}
        {camposDeOrigenVisibles(form.tipo_origen)
          .filter(({ forma }) => forma === 'notas')
          .map(({ clave, rotulo }) => (
            <Textarea
              key={clave}
              mt="sm"
              label={rotulo}
              placeholder="Lo que haya que anotar del origen de este animal."
              description="Opcional."
              inputWrapperOrder={ORDEN_CAMPO}
              autosize
              minRows={2}
              maxRows={6}
              value={form.origen_notas}
              onChange={(e) => set('origen_notas')(e.currentTarget.value)}
              error={errores[clave]}
            />
          ))}
      </Paper>

      {/* Sólo en el ALTA. En la edición no va: la ficha ya tiene su tarjeta de
          croquis, que además deja dibujar encima. Dos lugares para subir la
          misma foto es cómo se termina con dos comportamientos distintos para
          lo mismo. */}
      {esAlta && (
        <Paper withBorder p="md" radius="md">
          <TituloTarjeta
            icono={<IconPhoto size={18} />}
            texto="Foto para la reseña"
            ayuda="Opcional. Es el fondo sobre el que después se dibuja el croquis."
          />
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md" mt="md">
            <FileInput
              label="Foto del animal"
              placeholder="Elegir una foto"
              description="PNG, JPG o WEBP. Hasta 5 MB."
              inputWrapperOrder={ORDEN_CAMPO}
              leftSection={<IconUpload size={18} />}
              accept="image/png,image/jpeg,image/webp"
              clearable
              value={fotoCroquis}
              onChange={elegirFoto}
              error={errorFoto}
            />
            {/* La previa es la única forma de saber que se eligió la foto que
                se quería: en el celular el selector devuelve nombres como
                "IMG_20260827_114233.jpg", que no distinguen un caballo de
                otro. */}
            {previa
              ? (
                <Image
                  src={previa}
                  alt="Vista previa de la foto elegida"
                  radius="md"
                  h={160}
                  fit="contain"
                  bg="gray.0"
                />
              )
              : (
                <Center h={160} bg="gray.0" style={{ borderRadius: 8 }}>
                  <Text c="gray.7" size="sm" ta="center" px="md">
                    Sin foto: el croquis se va a dibujar sobre la plantilla de
                    la app.
                  </Text>
                </Center>
              )}
          </SimpleGrid>
        </Paper>
      )}

      {/* Lleva encabezado como las otras cuatro. Sin título era la única
          tarjeta anónima de la pantalla y se leía como un campo suelto que
          alguien se olvidó de agrupar. */}
      <Paper withBorder p="md" radius="md">
        <TituloTarjeta
          icono={<IconNote size={18} />}
          texto="Observaciones"
          ayuda="Opcional. Lo que no entra en ningún campo."
        />
        <Textarea
          mt="md"
          placeholder="Notas adicionales sobre el animal…"
          aria-label="Observaciones"
          minRows={3}
          autosize
          value={form.notas}
          onChange={(e) => set('notas')(e.currentTarget.value)}
          error={errores.notas}
        />
      </Paper>

      {/* El botón principal va a ancho completo en el celular y primero en el
          orden visual. Con los dos del mismo tamaño contra el borde derecho,
          "Cancelar" quedaba pegado al pulgar en un formulario que recién se
          terminó de llenar. */}
      <Group
        justify="flex-end"
        mt="xs"
        grow={enCelular}
        style={enCelular ? { flexDirection: 'column-reverse' } : undefined}
      >
        <Button
          variant="default"
          size="md"
          onClick={onVolver}
          disabled={submitting}
          fullWidth={enCelular}
        >
          Cancelar
        </Button>
        <Button
          size="md"
          loading={submitting}
          onClick={handleGuardar}
          fullWidth={enCelular}
        >
          {textoBoton}
        </Button>
      </Group>
    </Stack>
  );
}

export default CaballoForm;
