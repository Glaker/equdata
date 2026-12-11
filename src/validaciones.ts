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
import { CALIFICACIONES, PELAJES, esCaballoActivo } from './types';
import { telefonoParaGuardar } from './telefono';
import { esResultadoAnemia } from './anemia';
import { MAX_MESES_GESTACION } from './parto';
import type { TelefonoEntrada } from './telefono';
import type {
  ActividadLabor,
  CategoriaCaballo,
  CondicionCaballo,
  EstadoCaballo,
  EstadoReproductivo,
  OrigenCaballo,
  SexoCaballo,
  TipoCaballo,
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
  AL_PIE: true, DESTETE: true, RECRIA: true, EN_DOMA: true,
  NUEVO: true, TRAINING: true, TRABAJO: true,
  REPRODUCCION: true, PASEO: true, DESCANSO: true,
});

export const TIPOS = valoresDe<TipoCaballo>({
  PADRILLO: true, CAPADO: true, MANADA: true, RECEPTORA: true,
});

export const ESTADOS_REPRODUCTIVOS = valoresDe<EstadoReproductivo>({
  EN_SERVICIO: true, VACIA: true, 'PREÑADA': true,
});

export const ORIGENES = valoresDe<OrigenCaballo>({
  NATURAL: true, EMBRION: true, CLON: true,
});

export const CONDICIONES = valoresDe<CondicionCaballo>({
  ENFERMO: true, LESIONADO: true,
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
  VACUNACION: true, DESPARASITACION: true, ECOGRAFIA: true, ANEMIA: true, TACTO: true,
  'PREÑEZ': true, PARTO: true, SERVICIO: true,
  DESTETE: true, INICIO_RECRIA: true, DOMA: true, FIN_DOMA: true,
  TRATAMIENTO: true,
  ENFERMEDAD: true, LESION: true, ALTA_MEDICA: true,
  HERRADO: true, DENTADO: true, MOVIMIENTO: true, OTRO: true, BAJA: true, VENTA: true,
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
 * Select OPCIONAL. El vacío se guarda como NULL, nunca como "": la diferencia
 * entre "sin calificar" y "calificado con una cadena vacía" tiene que llegar a
 * la base, donde NULL significa "todavía no se sabe".
 *
 * Un valor que no está en la lista SIGUE siendo inválido: opcional es "podés no
 * elegir", no "podés mandar cualquier cosa".
 */
const opcionEntreOpcional = <T extends string>(valores: T[]) =>
  z.string()
    .refine((v) => v === '' || (valores as string[]).includes(v), 'Valor inválido.')
    .transform((v) => (v === '' ? null : (v as T)));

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

/**
 * Igual que el anterior pero se puede dejar vacío.
 *
 * El vacío se guarda como NULL, no como "": "no se cargó el pelaje" y "el
 * pelaje es la cadena vacía" tienen que llegar distintos a la base. Lo que NO
 * se afloja es la regla de fondo: si se escribe algo, sigue sin poder llevar
 * números — un "3" adentro de un pelaje es un dedazo se cargue o no el campo.
 */
const textoSinNumerosOpcional = (max: number, queEs: string) =>
  z.string().trim().max(max, `Máximo ${max} caracteres.`)
    .refine((v) => !/[0-9]/.test(v), `${queEs} no puede tener números.`)
    .transform((v) => (v === '' ? null : v));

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
 * OPCIONAL desde el 27/08/2026. La ventana de 20 años sigue firme para lo que
 * SÍ se carga: un año fuera de rango es un dedazo, no un animal.
 *
 * Que sea opcional además **destraba el caso que estaba anotado como riesgo**:
 * hasta acá, un animal comprado de más de 20 años no se podía cargar de ninguna
 * manera, porque la fecha era obligatoria y su año real caía fuera de la
 * ventana. Ahora se carga sin fecha, que es la verdad —no se sabe cuándo
 * nació— en vez de una fecha inventada para poder pasar de pantalla. Si el caso
 * se vuelve frecuente, lo que hay que subir sigue siendo ANIOS_HACIA_ATRAS.
 */
const fechaNacimientoOpcional = () =>
  z.string()
    .refine((v) => v === '' || FORMATO_FECHA.test(v), 'Fecha inválida.')
    .refine(
      (v) => v === '' || anioDeNacimiento(v),
      `El año de nacimiento tiene que estar entre ${NACIMIENTO_DESDE} y ${ANIO_ACTUAL}.`,
    )
    .transform((v) => (v === '' ? null : v));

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
/**
 * Microchip OPCIONAL desde el 27/08/2026, y lo que sigue firme es el formato:
 * si se carga, tienen que ser los 15 dígitos.
 *
 * Se guarda normalizado a dígitos aunque se tipee con puntos o guiones. Sin
 * eso, el mismo chip cargado con distinta puntuación queda como dos chips
 * distintos y el control de duplicados —que es la única razón por la que el
 * formato importa— deja de servir.
 *
 * El vacío va a NULL y no a "": el control de duplicados compara chip contra
 * chip, y con cadenas vacías dos animales sin chip se leerían como el mismo.
 */
const microchipOpcional = z.string()
  .transform(soloDigitos)
  .refine(
    (v) => v === '' || v.length === MICROCHIP_DIGITOS,
    `El microchip debe tener ${MICROCHIP_DIGITOS} dígitos.`,
  )
  .transform((v) => (v === '' ? null : v));

/**
 * Esquema del formulario de caballo.
 *
 * Lo OBLIGATORIO quedó en lo que identifica y clasifica al animal: nombre,
 * sexo, tipo, categoría y generación. Todo lo demás se puede completar
 * después, porque un animal que entra al campo un sábado a la tarde tiene que
 * poder quedar cargado aunque falte el pelaje o nadie tenga el lector de chips
 * a mano — y un formulario que no deja guardar termina en un papel que después
 * no se pasa nunca.
 *
 * **Opcional NO es "sin reglas".** Lo que se carga se sigue validando igual: el
 * microchip tiene que tener sus 15 dígitos, el pelaje tiene que ser uno de los
 * once de la nomenclatura, la raza no puede llevar números, y los duplicados se
 * chequean cuando hay algo con qué comparar.
 *
 * La GENEALOGÍA es la excepción, desde el 27/08/2026: padre, madre, receptora
 * y dador son OPCIONALES. La regla anterior los exigía siempre, con la
 * consecuencia —anotada entonces como aceptada— de que en un campo sin
 * animales el PRIMER caballo no se podía dar de alta, porque no había ningún
 * macho para elegir como padre. El caso apareció de verdad (un campo que quedó
 * con un solo animal, imposible de editar), y ahí quedó claro que la regla no
 * protegía la genealogía sino que impedía que existiera. Decisión de Gero, que
 * revierte la de Tomás.
 *
 * Lo que se sigue validando es la COHERENCIA de lo que sí se carga: el padre
 * tiene que ser un macho y la madre una hembra. Eso vive en `resolverVinculo()`
 * de `genealogia.ts`, que necesita la lista de caballos del campo y por eso va
 * aparte del esquema — igual que `erroresDuplicados`.
 */
export const esquemaCaballo = z.object({
  nombre: textoObligatorio('El nombre es obligatorio.', 80),
  sexo: opcionEntre(SEXOS, 'El sexo es obligatorio.'),
  categoria: opcionEntre(CATEGORIAS, 'La categoría es obligatoria.'),
  tipo: opcionEntre(TIPOS, 'El tipo es obligatorio.'),
  // La ÚNICA excepción opcional del alta además de las observaciones: a un
  // potrillo al pie nadie le puede poner todavía una A, y exigirla garantiza
  // que se cargue cualquier cosa para poder pasar de pantalla. Ver Calificacion
  // en types.ts.
  calificacion: opcionEntreOpcional(CALIFICACIONES),
  tipo_origen: opcionEntreOpcional(ORIGENES),
  fecha_nacimiento: fechaNacimientoOpcional(),
  // El pelaje dejó de ser texto libre (migración 020): es una lista cerrada de
  // once. Sigue siendo OPCIONAL —vacío = todavía no se cargó—, pero lo que se
  // carga tiene que ser uno de los once: "Al." no es un pelaje.
  pelaje: opcionEntreOpcional(PELAJES),
  raza: textoSinNumerosOpcional(60, 'La raza'),
  // Los tres campos propios del ORIGEN. Cuáles se piden lo decide
  // `camposDeOrigenVisibles()` de genealogia.ts, y el guardado limpia los que
  // no están en pantalla: un centro escrito y después escondido al cambiar el
  // origen es un dato que nadie puede ver para corregir.
  //
  // El centro NO usa `textoSinNumerosOpcional`: es el nombre de un
  // establecimiento y "Haras El 25" es un nombre legítimo, a diferencia de un
  // pelaje con un número adentro, que siempre es un dedazo.
  centro_transferencia: textoOpcional(120),
  receptora_pelaje: opcionEntreOpcional(PELAJES),
  // Observaciones DEL ORIGEN, aparte de `notas`, que son del animal.
  origen_notas: textoOpcional(2000),
  generacion: textoObligatorio('La generación es obligatoria.', 20),
  microchip: microchipOpcional,
  // Las observaciones NO entran: son notas libres, no un dato del animal.
  notas: textoOpcional(2000),
  // Los CUATRO vínculos genealógicos NO entran acá: desde la migración 017 se
  // eligen o se escriben, y resolver cuál de las dos cosas quedó necesita la
  // lista de caballos del campo, que el esquema no tiene ni debería tener. Van
  // por `resolverVinculo()` en genealogia.ts, igual que los duplicados van por
  // `erroresDuplicados`.
  potrero_id: idOpcional(),
})
  .superRefine((valores, ctx) => {
    const falta = (campo: string, mensaje: string) =>
      ctx.addIssue({ code: 'custom', path: [campo], message: mensaje });

    // Coherencia tipo/sexo.
    //
    // OJO: Zod corre este bloque AUNQUE la validación de los campos de adentro
    // haya fallado, así que `sexo` puede llegar vacío. Sin este guard,
    // TIPOS_POR_SEXO[''] es undefined y revienta antes de que el usuario llegue
    // a ver el error de "el sexo es obligatorio".
    //
    // La CATEGORÍA ya no se valida contra el sexo: desde la migración 016 las
    // ocho valen para los dos. Lo que quedó atado al sexo es el tipo.
    const tiposDelSexo = TIPOS_POR_SEXO[valores.sexo];
    if (tiposDelSexo && valores.tipo && !tiposDelSexo.includes(valores.tipo)) {
      falta('tipo', valores.sexo === 'MACHO'
        ? 'Un macho puede ser Padrillo o Capado.'
        : 'Una hembra puede ser de Manada o Receptora.');
    }

    // La GENEALOGÍA ya NO se exige (decisión de Gero, 27/08/2026), y revierte
    // la regla anterior de "padre y madre siempre obligatorios".
    //
    // El motivo es el que ya estaba anotado como consecuencia conocida y
    // resultó bloqueante en la práctica: en un campo sin animales cargados no
    // hay ningún macho para elegir como padre, así que el PRIMER animal no se
    // podía dar de alta — y un campo que quedaba con un solo animal tampoco se
    // podía editar. La regla no protegía la genealogía: impedía que existiera.
    //
    // Lo que SÍ se sigue validando es la coherencia de lo que se carga: el
    // padre tiene que ser un macho y la madre una hembra. Eso vive en
    // `resolverVinculo()` de genealogia.ts. Un vínculo cargado mal es un error;
    // uno sin cargar es un dato que todavía no se sabe, y son cosas distintas.
    //
  });

/**
 * Qué TIPOS corresponden a cada sexo.
 *
 * Reemplaza a `CATEGORIAS_POR_SEXO`, que murió con la migración 016: la
 * categoría dejó de depender del sexo —una yegua también entra en training y
 * también descansa— y lo que sí depende es el tipo. Un macho está entero o
 * castrado; una hembra es de manada o receptora.
 *
 * Los cuatro están repartidos sin superposición. La base lo valida además con
 * un CHECK de dos columnas: esta tabla es la que da el mensaje entendible, el
 * CHECK es el que lo garantiza cuando el camino no pasa por el formulario.
 */
export const TIPOS_POR_SEXO: Record<SexoCaballo, TipoCaballo[]> = {
  MACHO: ['PADRILLO', 'CAPADO'],
  HEMBRA: ['MANADA', 'RECEPTORA'],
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
  // Los datos del certificado de ANEMIA (van a `datos_extra`, ver
  // src/anemia.ts). Opcionales: el estado de la ficha sale de la fecha y el
  // resultado, y exigir el número de certificado para cargar el análisis
  // termina en un análisis que no se carga.
  laboratorio: textoOpcional(120),
  certificado: textoOpcional(60),
  veterinario: textoOpcional(120),
  // Los meses de gestación de un tacto "Preñada": de ellos sale el parto
  // estimado (src/parto.ts). Opcionales —sin ellos se usa el servicio
  // cargado, si hay—, y si se eligen tienen que ser de 1 a 11. Ausente cuenta
  // como vacío: Masivos y la ficha comparten el esquema.
  meses_gestacion: z.union([
    z.literal(''),
    z.coerce
      .number('Tiene que ser un número.')
      .int('Elegí los meses de la lista.')
      .min(1, 'Elegí los meses de la lista.')
      .max(MAX_MESES_GESTACION, `Una yegua no pasa de ${MAX_MESES_GESTACION} meses.`),
  ]).optional().transform((v) => (v === '' || v === undefined ? null : Number(v))),
  // A qué potrero va el animal en un MOVIMIENTO (src/datosEvento.ts). Ausente
  // o vacío es null; que sea obligatorio en un movimiento lo dice el refine.
  potrero_destino: z.union([z.literal(''), z.uuid('Elegí el potrero de la lista.')])
    .optional()
    .transform((v) => (v ? v : null)),
  // Quién lo empezó a domar, en un evento de DOMA. Opcional: el nombre del
  // domador no siempre lo tiene quien carga, y exigirlo frena la carga.
  domador: textoOpcional(120).optional().transform((v) => v ?? null),
}).superRefine((v, ctx) => {
  // Un movimiento sin destino no movería a nadie y quedaría en el historial
  // como si hubiera pasado algo.
  if (v.tipo === 'MOVIMIENTO' && !v.potrero_destino) {
    ctx.addIssue({
      code: 'custom',
      path: ['potrero_destino'],
      message: 'Elegí a qué potrero va.',
    });
  }
  // En un análisis de ANEMIA el resultado ES el evento: sin él no hay estado
  // que derivar, y un "análisis" sin resultado en el historial se lee como si
  // estuviera hecho. Y es uno de los dos textos exactos, nunca texto libre —
  // "neg", "negativo" y "NEGATIVO" serían tres respuestas para la base.
  if (v.tipo === 'ANEMIA' && !esResultadoAnemia(v.resultado)) {
    ctx.addIssue({
      code: 'custom',
      path: ['resultado'],
      message: v.resultado ? 'Elegí Negativo o Positivo.' : 'Falta el resultado del análisis.',
    });
  }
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
// Lotes
// ---------------------------------------------------------------------------

/**
 * Un lote es un nombre y, si hace falta, una aclaración. Nada más.
 *
 * El nombre es lo ÚNICO obligatorio: un grupo de manejo sin nombre no se puede
 * elegir en ningún desplegable. La descripción es opcional por la misma regla
 * que las observaciones del animal — pedirla garantiza que se escriba
 * cualquier cosa para pasar de pantalla.
 *
 * El nombre repetido NO se chequea acá: necesita los otros lotes del campo, así
 * que va en `erroresLote()` de `lotes.ts`, igual que los duplicados de caballo.
 */
export const esquemaLote = z.object({
  nombre: textoObligatorio('El nombre del lote es obligatorio.', 80),
  descripcion: textoOpcional(2000),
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
export const PASSWORD_MIN = 6;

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
 * Teléfono de contacto — OBLIGATORIO en la bienvenida y en Mi cuenta.
 *
 * Llega como `TelefonoEntrada` (país + número, `components/CampoTelefono`) y
 * sale como TEXTO en formato internacional (`+54 9 2345 12 3456`), que es lo
 * que va a `user_metadata.telefono`. La regla de qué número es válido es la
 * de `libphonenumber-js` para ese país, vía `telefonoParaGuardar()` de
 * `telefono.ts`: contar dígitos dejaba pasar números que no existen y
 * guardaba el mismo número escrito de cinco formas.
 *
 * Es obligatorio en los DOS lados (decisión de Gero, 05/12/2026): quien usa la
 * app es alguien a quien hay que poder llamar o escribir por WhatsApp por el
 * plan o por soporte, y un Mi cuenta que deja borrarlo deshace lo que pidió la
 * bienvenida. Con la misma regla en los dos, un número aceptado al entrar no
 * puede rebotar al editarlo.
 */
const telefonoObligatorio = z
  .object({ pais: z.string(), numero: z.string() })
  .transform((e, ctx) => {
    if (soloDigitos(e.numero) === '') {
      ctx.addIssue({ code: 'custom', message: 'El teléfono es obligatorio.' });
      return z.NEVER;
    }
    const r = telefonoParaGuardar(e as TelefonoEntrada);
    if (!r.ok) {
      ctx.addIssue({ code: 'custom', message: r.motivo });
      return z.NEVER;
    }
    return r.valor;
  });

/**
 * Datos personales de "Mi cuenta".
 *
 * El nombre es obligatorio (es lo que se ve en el header y en el saludo de
 * Inicio) y el teléfono también (ver arriba). El apellido no —hay quien usa
 * uno solo—.
 */
export const esquemaPerfil = z.object({
  nombre: textoObligatorio('El nombre es obligatorio.', 60),
  apellido: textoOpcional(60),
  telefono: telefonoObligatorio,
});

/**
 * Datos personales del PRIMER ingreso (paso 1 de la bienvenida).
 *
 * Mismos tres campos que `esquemaPerfil`, pero acá además el apellido es
 * obligatorio: quien crea una cuenta es el DUEÑO, el que paga y al que hay que
 * poder contactar, y es el único momento en que se le puede pedir sin
 * interrumpirlo en el medio de un trabajo. El teléfono es el MISMO validador.
 */
export const esquemaDatosBienvenida = z.object({
  nombre: textoObligatorio('Tu nombre es obligatorio.', 60),
  apellido: textoObligatorio('Tu apellido es obligatorio.', 60),
  telefono: telefonoObligatorio,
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
