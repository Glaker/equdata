// Validación de formularios con Zod.
//
// Todas las reglas de acá salen de una de tres fuentes, nunca de intuición:
//   1. Los CHECK / NOT NULL de supabase/migrations/001_schema_inicial.sql
//   2. Las "Reglas críticas de negocio" de CLAUDE.md
//   3. Lo que ya validaban los formularios a mano antes de este archivo
//
// Criterio ante la duda: PERMISIVO. Una validación de más bloquea una carga
// legítima y el usuario no la puede saltear —termina en una llamada desde el
// campo—; una de menos sólo deja pasar un dato feo que después se corrige.
// Las decisiones que quedaron abiertas están marcadas con "DECISIÓN PENDIENTE".
import { z } from 'zod';
import { normalizarTexto, soloDigitos } from './formato';
import { esCaballoActivo } from './types';
import type {
  ActividadLabor,
  CategoriaCaballo,
  CondicionCaballo,
  EstadoCaballo,
  OrigenCaballo,
  SexoCaballo,
  TipoEvento,
} from './types';

// ---------------------------------------------------------------------------
// Valores de dominio, atados a los tipos de types.ts
// ---------------------------------------------------------------------------
// El objeto exhaustivo no es adorno: si mañana `SexoCaballo` o `TipoEvento`
// gana un valor nuevo en types.ts, TypeScript rompe ACÁ y no se puede olvidar
// de sumarlo a la validación.
const valoresDe = <T extends string>(mapa: Record<T, true>): T[] =>
  Object.keys(mapa) as T[];

export const SEXOS = valoresDe<SexoCaballo>({ MACHO: true, HEMBRA: true });

export const CATEGORIAS = valoresDe<CategoriaCaballo>({
  PADRILLO: true, CAPADO: true, YEGUA: true,
  POTRILLO: true, POTRANCA: true, YEGUA_RECEPTORA: true,
});

export const ORIGENES = valoresDe<OrigenCaballo>({
  NATURAL: true, EMBRION: true, CLON: true,
});

export const CONDICIONES = valoresDe<CondicionCaballo>({
  ENFERMO: true, LESIONADO: true, 'PREÑADA': true,
});

/**
 * Espejo del CHECK de `labores.actividad` (migración 015). El objeto exhaustivo
 * hace que agregar un valor a `ActividadLabor` en types.ts rompa acá, y no en
 * un insert rechazado por Postgres delante del usuario.
 */
export const ACTIVIDADES = valoresDe<ActividadLabor>({
  SIEMBRA: true, FUMIGADA: true, COSECHA: true, FERTILIZACION: true,
  DESMALEZADA: true, ALAMBRADO: true, AGUADA: true, OTRO: true,
});

export const TIPOS_EVENTO = valoresDe<TipoEvento>({
  VACUNACION: true, DESPARASITACION: true, ECOGRAFIA: true, TACTO: true,
  'PREÑEZ': true, PARTO: true, DESTETE: true, DOMA: true, TRATAMIENTO: true,
  ENFERMEDAD: true, LESION: true, ALTA_MEDICA: true,
  HERRADO: true, DENTADO: true, OTRO: true, BAJA: true, VENTA: true,
});

// ---------------------------------------------------------------------------
// Piezas reutilizables
// ---------------------------------------------------------------------------

/**
 * Select obligatorio. Se arma con `.min(1)` + `.refine()` en vez de `z.enum()`
 * para poder dar dos mensajes distintos: "falta elegir" no es lo mismo que
 * "elegiste algo que no existe", y el usuario ve el que le sirve.
 */
const opcionEntre = <T extends string>(valores: T[], falta: string) =>
  z.string()
    .min(1, falta)
    .refine((v): v is T => (valores as string[]).includes(v), 'Valor inválido.');

/**
 * Texto obligatorio que NO admite números.
 *
 * Para campos que describen algo con palabras —pelaje, raza—: "Alazán" o
 * "Cuarto de Milla" no llevan cifras, y un "3" ahí adentro es siempre un
 * dedazo o un campo rellenado de apuro. La generación queda afuera de esta
 * regla a propósito: "P-24" es justamente un código con número.
 */
const textoObligatorio = (falta: string, max: number) =>
  z.string().trim().min(1, falta).max(max, `Máximo ${max} caracteres.`);

const textoSinNumeros = (falta: string, max: number, queEs: string) =>
  textoObligatorio(falta, max)
    .refine((v) => !/[0-9]/.test(v), `${queEs} no puede tener números.`);

/** Texto libre: se recorta y el vacío se guarda como NULL, no como "". */
const textoOpcional = (max: number) =>
  z.string().trim().max(max, `Máximo ${max} caracteres.`)
    .transform((v) => (v === '' ? null : v));

const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Guarda de cordura para CUALQUIER fecha: atrapa el dedazo clásico de tipear
 * 3025 en vez de 2025, que hoy entra a la base sin que nadie lo note. No
 * bloquea nada legítimo.
 *
 * OJO: este rango ancho es el que va en eventos, agenda y caja. La agenda en
 * particular NO puede llevar la ventana de nacimiento de abajo — programar una
 * tarea para el año que viene es exactamente para lo que sirve.
 */
const ANIO_MIN = 1900;
const ANIO_MAX = 2100;

const anioSensato = (v: string) => {
  const anio = Number(v.slice(0, 4));
  return anio >= ANIO_MIN && anio <= ANIO_MAX;
};

/**
 * Ventana de la FECHA DE NACIMIENTO: desde hace 20 años hasta hoy.
 * No se aceptan fechas futuras (no se carga un animal que todavía no nació).
 *
 * RIESGO CONOCIDO: una yegua madre de 22 años queda fuera y no se va a poder
 * cargar su fecha real. Si aparece el caso, subir ANIOS_HACIA_ATRAS — es una
 * sola constante.
 */
const ANIOS_HACIA_ATRAS = 20;
const ANIO_ACTUAL = new Date().getFullYear();
const NACIMIENTO_DESDE = ANIO_ACTUAL - ANIOS_HACIA_ATRAS;

const anioDeNacimiento = (v: string) => {
  const anio = Number(v.slice(0, 4));
  return anio >= NACIMIENTO_DESDE && anio <= ANIO_ACTUAL;
};

const fechaObligatoria = (falta: string) =>
  z.string()
    .min(1, falta)
    .regex(FORMATO_FECHA, 'Fecha inválida.')
    .refine(anioSensato, `El año tiene que estar entre ${ANIO_MIN} y ${ANIO_MAX}.`);

/**
 * Fecha de nacimiento OBLIGATORIA, con la misma ventana que la opcional.
 *
 * OJO con la combinación: obligatoria + ventana de 20 años significa que un
 * animal comprado de más de 20 años no se puede cargar de ninguna manera. Si
 * aparece el caso, lo que hay que subir es ANIOS_HACIA_ATRAS.
 */
const fechaNacimientoObligatoria = () =>
  z.string()
    .min(1, 'La fecha de nacimiento es obligatoria.')
    .regex(FORMATO_FECHA, 'Fecha inválida.')
    .refine(
      anioDeNacimiento,
      `El año de nacimiento tiene que estar entre ${NACIMIENTO_DESDE} y ${ANIO_ACTUAL}.`,
    );

const idOpcional = () => z.uuid('Selección inválida.').nullable();

// ---------------------------------------------------------------------------
// Caballo
// ---------------------------------------------------------------------------

export const MICROCHIP_DIGITOS = 15;

/**
 * Microchip OBLIGATORIO, siempre 15 dígitos.
 *
 * OJO: esto ANULA la excepción de Criollo y Mestizo que documenta CLAUDE.md.
 * Fue decisión explícita —"que todos los campos sean obligatorios"—, pero es
 * una regla de negocio que cambió, no un detalle: si vuelve a haber criollos
 * sin chip, lo que hay que revisar es esta pieza.
 */
const microchipObligatorio = z.string()
  .transform(soloDigitos)
  .refine((v) => v !== '', 'El microchip es obligatorio.')
  .refine(
    (v) => v === '' || v.length === MICROCHIP_DIGITOS,
    `El microchip debe tener ${MICROCHIP_DIGITOS} dígitos.`,
  );

/**
 * Esquema del formulario de caballo, con TODOS los campos obligatorios.
 *
 * No hay excepciones por lo que exista en el campo: si un caballo se carga sin
 * padre, sin madre o sin potrero, la ficha queda incompleta y la genealogía no
 * sirve para nada. Decisión de Tomás, tomada dos veces.
 *
 * CONSECUENCIA CONOCIDA: un establecimiento recién creado no tiene ningún
 * caballo cargado, así que el PRIMER animal no se puede dar de alta hasta que
 * haya un macho y una hembra para elegir como padres. Cuando aparezca el caso,
 * la salida es una opción explícita "Sin registro" en los selects, no aflojar
 * esta regla en silencio.
 */
export const esquemaCaballo = z.object({
  nombre: textoObligatorio('El nombre es obligatorio.', 80),
  sexo: opcionEntre(SEXOS, 'El sexo es obligatorio.'),
  categoria: opcionEntre(CATEGORIAS, 'La categoría es obligatoria.'),
  tipo_origen: opcionEntre(ORIGENES, 'El tipo de origen es obligatorio.'),
  fecha_nacimiento: fechaNacimientoObligatoria(),
  pelaje: textoSinNumeros('El pelaje es obligatorio.', 60, 'El pelaje'),
  raza: textoSinNumeros('La raza es obligatoria.', 60, 'La raza'),
  generacion: textoObligatorio('La generación es obligatoria.', 20),
  microchip: microchipObligatorio,
  // Las observaciones NO entran: son notas libres, no un dato del animal.
  notas: textoOpcional(2000),
  padre_id: idOpcional(),
  madre_id: idOpcional(),
  receptora_id: idOpcional(),
  dador_id: idOpcional(),
  potrero_id: idOpcional(),
})
  .superRefine((valores, ctx) => {
    const falta = (campo: string, mensaje: string) =>
      ctx.addIssue({ code: 'custom', path: [campo], message: mensaje });

    // Coherencia categoría/sexo.
    //
    // OJO: Zod corre este bloque AUNQUE la validación de los campos de adentro
    // haya fallado, así que `sexo` puede llegar vacío. Sin este guard,
    // CATEGORIAS_POR_SEXO[''] es undefined y revienta antes de que el usuario
    // llegue a ver el error de "el sexo es obligatorio".
    const categoriasDelSexo = CATEGORIAS_POR_SEXO[valores.sexo];
    if (categoriasDelSexo && valores.categoria
        && !categoriasDelSexo.includes(valores.categoria)) {
      falta('categoria', valores.sexo === 'MACHO'
        ? 'Un macho puede ser Padrillo, Capado o Potrillo.'
        : 'Una hembra puede ser Yegua, Potranca o Yegua receptora.');
    }

    if (!valores.potrero_id) falta('potrero_id', 'El potrero es obligatorio.');

    // La genealogía se exige SÓLO por los campos que el formulario muestra
    // para ese tipo de origen: un clon no tiene padre ni madre, y pedírselos
    // sería exigir un dato que ni siquiera está en pantalla.
    const origen = valores.tipo_origen;

    if (origen === 'NATURAL' || origen === 'EMBRION') {
      if (!valores.padre_id) falta('padre_id', 'El padre es obligatorio.');
      if (!valores.madre_id) falta('madre_id', 'La madre es obligatoria.');
    }
    if (origen === 'EMBRION' && !valores.receptora_id) {
      falta('receptora_id', 'La receptora es obligatoria.');
    }
    if ((origen === 'EMBRION' || origen === 'CLON') && !valores.dador_id) {
      falta('dador_id', 'El dador es obligatorio.');
    }
  });

/**
 * Qué categorías corresponden a cada sexo.
 *
 * Las seis categorías del dominio están repartidas entre los dos sexos sin
 * superposición: si alguna vez se agrega una categoría neutra, esta tabla es
 * lo primero que hay que revisar. El script de verificación recorre las seis.
 */
export const CATEGORIAS_POR_SEXO: Record<SexoCaballo, CategoriaCaballo[]> = {
  MACHO: ['PADRILLO', 'CAPADO', 'POTRILLO'],
  HEMBRA: ['YEGUA', 'POTRANCA', 'YEGUA_RECEPTORA'],
};

/**
 * Nombre y microchip repetidos dentro del mismo campo.
 *
 * Va como función y no en el esquema porque necesita la lista de caballos.
 * Dos criterios distintos a propósito:
 *
 * - **Microchip**: se compara contra TODOS los animales, incluidos los dados
 *   de baja. Un chip es un identificador físico único; si aparece repetido,
 *   uno de los dos registros está mal cargado, esté el animal activo o no.
 * - **Nombre**: sólo contra la hacienda ACTIVA. Que dentro de diez años se
 *   reuse el nombre de un animal vendido es normal y no debería trabar nada;
 *   dos animales con el mismo nombre al mismo tiempo, en cambio, hace que
 *   nadie sepa cuál es cuál en los selects.
 */
export function erroresDuplicados(
  valores: { nombre: string; microchip: string | null },
  caballos: { id: string; nombre: string; microchip?: string | null; estado: EstadoCaballo }[],
  idActual?: string,
): ErroresCampo {
  const errores: ErroresCampo = {};
  const otros = caballos.filter((c) => c.id !== idActual);

  const nombreNormalizado = normalizarTexto(valores.nombre);
  if (nombreNormalizado !== '') {
    const chocaNombre = otros.some(
      (c) => esCaballoActivo(c) && normalizarTexto(c.nombre) === nombreNormalizado,
    );
    if (chocaNombre) {
      errores.nombre = 'Ya hay un animal activo con ese nombre en este campo.';
    }
  }

  if (valores.microchip) {
    const chocaChip = otros.some(
      (c) => c.microchip && soloDigitos(c.microchip) === soloDigitos(valores.microchip!),
    );
    if (chocaChip) {
      errores.microchip = 'Ese microchip ya está cargado en otro animal de este campo.';
    }
  }

  return errores;
}

/**
 * Genealogía: `padre_id` sólo puede apuntar a un MACHO y `madre_id` sólo a una
 * HEMBRA (regla crítica de CLAUDE.md).
 *
 * Va como función y NO como parte del esquema Zod a propósito: necesita la
 * lista de caballos del campo, que el esquema no tiene ni debería tener. Los
 * Selects del formulario ya filtran por sexo, así que esto es el segundo
 * cinturón —cubre el caso de que un id llegue de otro lado.
 */
export function erroresGenealogia(
  valores: { padre_id: string | null; madre_id: string | null },
  caballos: { id: string; sexo: SexoCaballo }[],
): ErroresCampo {
  const errores: ErroresCampo = {};
  const sexoDe = (id: string) => caballos.find((c) => c.id === id)?.sexo;

  if (valores.padre_id && sexoDe(valores.padre_id) === 'HEMBRA') {
    errores.padre_id = 'El padre tiene que ser un macho.';
  }
  if (valores.madre_id && sexoDe(valores.madre_id) === 'MACHO') {
    errores.madre_id = 'La madre tiene que ser una hembra.';
  }
  return errores;
}

// ---------------------------------------------------------------------------
// Evento
// ---------------------------------------------------------------------------

export const esquemaEvento = z.object({
  tipo: opcionEntre(TIPOS_EVENTO, 'Seleccioná un tipo de evento.'),
  fecha_evento: fechaObligatoria('La fecha es obligatoria.'),
  descripcion: textoOpcional(2000),
  resultado: textoOpcional(2000),
  // Un costo de 0 es lo mismo que no cargar costo: se guarda NULL para no
  // disparar el movimiento automático de caja por $0.
  costo: z.union([
    z.literal(''),
    z.coerce.number().nonnegative('El costo no puede ser negativo.'),
  ]).transform((v) => (v === '' || Number(v) === 0 ? null : Number(v))),
  // Sólo se usa cuando el evento es BAJA o VENTA; en el resto viaja vacío.
  // Va en el mismo esquema para que el formulario se valide de una sola vez.
  detalle_baja: textoOpcional(2000),
});

// ---------------------------------------------------------------------------
// Agenda
// ---------------------------------------------------------------------------

/** Tope de aviso previo. Un año ya es absurdo para una tarea de campo. */
const MAX_ANTICIPACION = 365;

export const esquemaTarea = z.object({
  titulo: textoObligatorio('El título es obligatorio.', 120),
  fecha_programada: fechaObligatoria('La fecha es obligatoria.'),
  tipo: textoOpcional(60),
  descripcion: textoOpcional(2000),
  caballo_id: idOpcional(),
  dias_anticipacion: z.coerce
    .number('Tiene que ser un número.')
    .int('Tiene que ser un número entero.')
    .min(0, 'No puede ser negativo.')
    .max(MAX_ANTICIPACION, `Máximo ${MAX_ANTICIPACION} días.`),
});

// ---------------------------------------------------------------------------
// Caja
// ---------------------------------------------------------------------------

export const esquemaMovimiento = z.object({
  tipo: opcionEntre(['INGRESO', 'EGRESO'], 'El tipo es obligatorio.'),
  fecha: fechaObligatoria('La fecha es obligatoria.'),
  categoria: textoObligatorio('La categoría es obligatoria.', 60),
  detalle: textoOpcional(2000),
  monto: z.coerce
    .number('Tiene que ser un número.')
    .positive('El monto debe ser mayor a 0.'),
});

// ---------------------------------------------------------------------------
// Potrero
// ---------------------------------------------------------------------------

/**
 * Tope de superficie de un potrero, en hectáreas.
 *
 * Es una guarda de cordura contra el dedazo (tipear 1000 y que salgan 10.000),
 * no un límite real: 100.000 ha es más grande que cualquier establecimiento del
 * país, así que no bloquea nada legítimo. Un potrero dibujado en el mapa nunca
 * llega acá —la superficie la calcula `geo.ts` desde el polígono—; esto atrapa
 * al que la escribe a mano.
 */
const MAX_HECTAREAS = 100_000;

export const esquemaPotrero = z.object({
  nombre: textoObligatorio('El nombre es obligatorio.', 80),
  // Opcional a propósito: un potrero sin medir sigue siendo un potrero, y
  // exigir el número obligaría a inventarlo. Si se dibujó en el mapa, viene
  // calculado y el usuario no lo tipea.
  hectareas: z.union([
    z.literal(''),
    z.coerce
      .number('Tiene que ser un número.')
      .positive('Las hectáreas tienen que ser mayores a 0.')
      .max(MAX_HECTAREAS, `Máximo ${MAX_HECTAREAS.toLocaleString('es-AR')} ha.`),
  ]).transform((v) => (v === '' ? null : Number(v))),
  color: textoOpcional(20),
});

// ---------------------------------------------------------------------------
// Labor
// ---------------------------------------------------------------------------

/**
 * Una labor del potrero: qué se hizo, cuándo y cuánto costó.
 *
 * La fecha va con el rango ancho de `fechaObligatoria` y NO con la ventana de
 * nacimiento: una labor se registra el día que se hizo, pero también se carga
 * una vieja al ponerse al día con el cuaderno. Y a diferencia de la agenda, no
 * se programa a futuro — eso es una tarea, no una labor; el rango ancho la deja
 * pasar igual, que es el criterio permisivo del archivo: bloquearla obligaría a
 * una llamada desde el campo si la fecha del teléfono está corrida.
 *
 * `cultivo` es texto libre y no una lista: la variedad de pasturas y de
 * productos es interminable y cerrarla sería trabar la carga. Tampoco lleva la
 * regla de "sin números" del pelaje — "Alfalfa 2000" y "Glifosato 48" son
 * nombres reales de producto.
 */
export const esquemaLabor = z.object({
  actividad: opcionEntre(ACTIVIDADES, 'Seleccioná una actividad.'),
  fecha: fechaObligatoria('La fecha es obligatoria.'),
  cultivo: textoOpcional(80),
  detalle: textoOpcional(2000),
  // Mismo criterio que el costo de un evento: 0 es lo mismo que no cargarlo, y
  // se guarda como 0 (la columna es NOT NULL DEFAULT 0). Lo que decide si va a
  // Caja no es la columna sino que sea mayor a cero — un egreso de $0 en el
  // libro es ruido que después hay que explicar.
  costo: z.union([
    z.literal(''),
    z.coerce.number('Tiene que ser un número.')
      .nonnegative('El costo no puede ser negativo.'),
  ]).transform((v) => (v === '' ? 0 : Number(v))),
});

// ---------------------------------------------------------------------------
// Parcela
// ---------------------------------------------------------------------------

/**
 * Una división interna del potrero.
 *
 * Las hectáreas son opcionales por el mismo motivo que en el potrero: una
 * parcela sin medir sigue sirviendo para saber dónde está cada animal, y
 * exigir el número obligaría a inventarlo. NO se valida que la suma de las
 * parcelas no pase la superficie del potrero: en un campo real las medidas
 * están redondeadas y una suma que da 51 sobre 50 trabaría una carga
 * legítima — criterio permisivo del archivo.
 */
export const esquemaParcela = z.object({
  nombre: textoObligatorio('El nombre es obligatorio.', 80),
  hectareas: z.union([
    z.literal(''),
    z.coerce.number('Tiene que ser un número.')
      .positive('Las hectáreas tienen que ser mayores a 0.')
      .max(MAX_HECTAREAS, `Máximo ${MAX_HECTAREAS.toLocaleString('es-AR')} ha.`),
  ]).transform((v) => (v === '' ? null : Number(v))),
});

// ---------------------------------------------------------------------------
// Establecimiento
// ---------------------------------------------------------------------------

export const esquemaEstablecimiento = z.object({
  nombre: textoObligatorio('El nombre del campo es obligatorio.', 80),
  // DECISIÓN PENDIENTE: el RENSPA argentino tiene formato conocido
  // (NN.NNN.N.NNNNN/NN, que es justo el placeholder del formulario). Queda
  // como texto libre hasta confirmar que TODOS los campos lo tienen así —
  // si se valida el formato y hay una variante, se traba el alta.
  renspa: textoOpcional(30),
});

// ---------------------------------------------------------------------------
// Login
// ---------------------------------------------------------------------------

/** Mínimo de Supabase Auth. Menos que esto lo rechaza el servidor igual. */
const PASSWORD_MIN = 6;

/** Un email obligatorio y bien formado. Dos mensajes distintos: "falta" no es
 *  lo mismo que "está mal escrito". */
const emailValido = z.string().min(1, 'El email es obligatorio.').pipe(
  z.email('Ingresá un email válido.'),
);

const passwordValida = z.string()
  .min(1, 'La contraseña es obligatoria.')
  .min(PASSWORD_MIN, `La contraseña tiene que tener al menos ${PASSWORD_MIN} caracteres.`);

export const esquemaCredenciales = z.object({
  email: emailValido,
  password: passwordValida,
});

// ---------------------------------------------------------------------------
// Mi cuenta
// ---------------------------------------------------------------------------

/**
 * Teléfono de contacto.
 *
 * Se valida por CANTIDAD de dígitos y no por formato: en el campo cada uno lo
 * escribe como quiere (`+54 9 11 5555-5555`, `011 15 5555 5555`, `1155555555`)
 * y rechazar una variante legítima traba a alguien que sólo quería dejar su
 * número. El rango cubre desde un fijo del interior sin característica hasta
 * un internacional completo.
 *
 * A diferencia del microchip, se guarda **tal cual lo tipeó**: los espacios y
 * guiones son lo que lo hace legible de un vistazo, y acá no hay control de
 * duplicados que dependa de que dos números se escriban igual.
 */
const TELEFONO_MIN_DIGITOS = 8;
const TELEFONO_MAX_DIGITOS = 15;

const telefonoOpcional = z.string().trim()
  .max(30, 'Máximo 30 caracteres.')
  .transform((v) => (v === '' ? null : v))
  .refine(
    (v) => {
      if (v === null) return true;
      const digitos = soloDigitos(v).length;
      return digitos >= TELEFONO_MIN_DIGITOS && digitos <= TELEFONO_MAX_DIGITOS;
    },
    `El teléfono tiene que tener entre ${TELEFONO_MIN_DIGITOS} y ${TELEFONO_MAX_DIGITOS} números.`,
  );

/**
 * Datos personales de "Mi cuenta".
 *
 * Sólo el nombre es obligatorio: es lo que se ve en el header y en el saludo
 * de Inicio, así que guardarlo vacío deja la app hablándole a nadie. El
 * apellido no —hay quien usa uno solo— y el teléfono tampoco: pedirlo para
 * poder guardar el nombre sería cobrarle un dato que no vino a dar.
 */
export const esquemaPerfil = z.object({
  nombre: textoObligatorio('El nombre es obligatorio.', 60),
  apellido: textoOpcional(60),
  telefono: telefonoOpcional,
});

/**
 * Email nuevo. Es una fábrica y no un esquema suelto porque necesita saber
 * cuál es el actual: pedir el cambio al mismo email manda un mail de
 * confirmación que no cambia nada, y el usuario se queda esperando algo que
 * ya pasó.
 */
export const esquemaEmailNuevo = (actual: string) => z.object({
  email: emailValido.refine(
    (v) => normalizarTexto(v) !== normalizarTexto(actual),
    'Ese ya es tu email actual.',
  ),
});

/**
 * Contraseña nueva, tipeada dos veces. Al no poder verla mientras la escribe,
 * un dedazo dejaría al usuario afuera de su propia cuenta hasta pedir otro
 * mail de recuperación.
 */
export const esquemaPasswordNueva = z.object({
  password: passwordValida,
  repetir: z.string().min(1, 'Repetí la contraseña.'),
}).superRefine((v, ctx) => {
  // superRefine corre aunque los campos de adentro hayan fallado: sin este
  // guard, una contraseña corta sumaría también un "no coinciden" que no
  // aporta nada.
  if (v.password === '' || v.repetir === '') return;
  if (v.password !== v.repetir) {
    ctx.addIssue({
      code: 'custom',
      path: ['repetir'],
      message: 'Las dos contraseñas tienen que ser iguales.',
    });
  }
});

// ---------------------------------------------------------------------------
// Puente entre Zod y los inputs de Mantine
// ---------------------------------------------------------------------------

/** Mensaje de error por nombre de campo, listo para el prop `error`. */
export type ErroresCampo = Record<string, string>;

export type Resultado<T> =
  | { ok: true; datos: T }
  | { ok: false; errores: ErroresCampo };

/**
 * Los mismos errores sin el campo indicado.
 *
 * Se usa al editar un input: dejar el campo en rojo mientras el usuario ya lo
 * está corrigiendo hace pensar que no se arregla con nada. Devuelve el mismo
 * objeto si no había nada que borrar, para no re-renderizar de gusto.
 */
export const sinError = (errores: ErroresCampo, campo: string): ErroresCampo => {
  if (!(campo in errores)) return errores;
  const resto = { ...errores };
  delete resto[campo];
  return resto;
};

/**
 * Valida y devuelve TODOS los errores de una, indexados por campo — el
 * formulario los cuelga de cada input en vez de tirar un toast con el primero.
 * Antes había que mandar, leer el toast, corregir, mandar de nuevo.
 *
 * Si un mismo campo junta varios problemas se muestra sólo el primero: tres
 * mensajes en el mismo input marean más de lo que ayudan.
 */
export function validar<E extends z.ZodType>(
  esquema: E,
  valores: unknown,
): Resultado<z.infer<E>> {
  const resultado = esquema.safeParse(valores);
  if (resultado.success) return { ok: true, datos: resultado.data };

  const errores: ErroresCampo = {};
  for (const issue of resultado.error.issues) {
    const campo = issue.path.join('.') || '_general';
    if (!(campo in errores)) errores[campo] = issue.message;
  }
  return { ok: false, errores };
}
