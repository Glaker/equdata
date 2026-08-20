// CabalData — lógica pura de potreros, labores y parcelas.
//
// Todo lo que se calcula sobre un potrero vive acá y no adentro del render: la
// carga animal, hace cuánto que está pastoreado, cuál fue la última labor y el
// filtrado del historial. Se ejercita con `scripts/verificar-potrero.ts`, sin
// levantar la UI ni tocar Supabase.
//
// Nada de esto sale de una columna nueva: `caballos.potrero_desde` ya existe
// desde la migración 011 y la escribe un trigger. Ver `ficha.ts` para la misma
// regla — si falta el dato para calcular una cifra, va un guión y nunca un cero
// fabricado.

import type { Caballo, Labor, ActividadLabor } from './types';
import { esCaballoActivo } from './types';
import { coincideEnCampos } from './formato';

// ---------------------------------------------------------------------------
// Días
// ---------------------------------------------------------------------------

const MS_POR_DIA = 86_400_000;

const hoyMedianoche = (): Date => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

/**
 * Días enteros desde una fecha hasta hoy.
 *
 * Parte el string en vez de pasarlo por `new Date(iso)` a secas: un `DATE` sin
 * hora se interpreta como UTC y en Argentina cae un día para atrás. Es la misma
 * trampa que `fechaArgentina()` en `formato.ts` — un `created_at` de las diez de
 * la noche recortado a diez caracteres da el día siguiente.
 *
 * Devuelve `null` si no hay fecha: quien lo llame muestra un guión, nunca un 0.
 * Cero días es lo que corresponde a algo que pasó HOY, y son cosas distintas.
 */
export function diasDesde(iso?: string | null): number | null {
  if (!iso) return null;
  const dia = iso.split('T')[0];
  const fecha = new Date(`${dia}T00:00:00`);
  if (Number.isNaN(fecha.getTime())) return null;
  return Math.floor((hoyMedianoche().getTime() - fecha.getTime()) / MS_POR_DIA);
}

/**
 * "hoy" / "ayer" / "hace N días".
 *
 * Los casos 0 y 1 en número quedaban raros de leer ("hace 0 días"), y son
 * justamente los dos que más se ven en una lista que se mira todos los días.
 */
export const textoAntiguedad = (dias: number): string =>
  dias === 0 ? 'hoy' : dias === 1 ? 'ayer' : `hace ${dias} días`;

/** Lo mismo mirado desde el animal: cuándo ENTRÓ, no hace cuánto pasó algo. */
export const textoEntrada = (dias: number): string =>
  dias === 0 ? 'Entró hoy' : dias === 1 ? 'Entró ayer' : `${dias} días acá`;

/**
 * Hace cuánto está ESTE animal en el potrero donde está hoy.
 *
 * Sale de `potrero_desde`, que escribe el trigger de la migración 011 y nunca
 * el cliente. `null` cuando el animal no tiene potrero o cuando la fecha no
 * está — y eso NO es una falla: un animal sin potrero no lleva "0 días" en
 * ninguno, lleva un guión.
 */
export const diasEnPotrero = (caballo: Caballo): number | null =>
  caballo.potrero_id ? diasDesde(caballo.potrero_desde) : null;

/**
 * Hace cuánto que hay hacienda en el potrero, para la tarjeta de la lista.
 *
 * Es la entrada MÁS VIEJA de las que hoy están adentro, no la más nueva: la
 * pregunta que contesta es "¿hace cuánto que este potrero viene pastoreado?",
 * que es lo que decide cuándo rotar. Un animal que se sumó ayer no reinicia el
 * pastoreo de los que están desde hace tres meses.
 *
 * `null` si no hay animales o si de ninguno se puede saber la fecha: la tarjeta
 * no muestra la línea, en vez de mostrar un cero.
 */
export function ocupacionDelPotrero(
  animalesDelPotrero: Caballo[],
): { desde: string; dias: number } | null {
  let masVieja: string | null = null;
  for (const c of animalesDelPotrero) {
    const desde = c.potrero_id ? c.potrero_desde : null;
    if (desde && (masVieja == null || desde < masVieja)) masVieja = desde;
  }
  if (masVieja == null) return null;
  const dias = diasDesde(masVieja);
  return dias == null ? null : { desde: masVieja, dias };
}

// ---------------------------------------------------------------------------
// Carga animal
// ---------------------------------------------------------------------------

/**
 * Cabezas por hectárea: el número con el que se decide si el potrero aguanta o
 * hay que rotar.
 *
 * `null` sin hectáreas cargadas o sin animales. Es la misma regla que el resto
 * de las cifras derivadas de la app: sin el dato para calcularla no se inventa
 * una, y la tarjeta muestra el conteo crudo de cabezas, que sí es cierto.
 */
export function cargaAnimal(
  cabezas: number,
  hectareas?: number | null,
): number | null {
  if (cabezas <= 0) return null;
  const has = Number(hectareas) || 0;
  return has > 0 ? cabezas / has : null;
}

/** La carga escrita como se lee en el campo, con coma decimal. */
export const textoCarga = (carga: number): string =>
  `${carga.toFixed(1).replace('.', ',')} cab/ha`;

// ---------------------------------------------------------------------------
// Labores
// ---------------------------------------------------------------------------

/**
 * Las actividades que se pueden registrar. Espejo del CHECK de la migración
 * 015: si se agrega una acá, va también en el CHECK — con la lista sólo del
 * lado del cliente, el insert falla en la base y el usuario ve un error crudo.
 */
export const ACTIVIDADES_LABOR: ActividadLabor[] = [
  'SIEMBRA',
  'FUMIGADA',
  'COSECHA',
  'FERTILIZACION',
  'DESMALEZADA',
  'ALAMBRADO',
  'AGUADA',
  'OTRO',
];

/**
 * Nombre legible de cada actividad. En pantalla nunca va el valor crudo del
 * enum: se lee "Fertilización", no `FERTILIZACION`. Misma regla y mismo motivo
 * que `LABEL_EVENTO` en `formato.ts`.
 */
export const LABEL_ACTIVIDAD: Record<ActividadLabor, string> = {
  SIEMBRA: 'Siembra',
  FUMIGADA: 'Fumigada',
  COSECHA: 'Cosecha',
  FERTILIZACION: 'Fertilización',
  DESMALEZADA: 'Desmalezada',
  ALAMBRADO: 'Alambrado',
  AGUADA: 'Aguada',
  OTRO: 'Otro',
};

/**
 * Días sin ninguna labor a partir de los cuales la tarjeta avisa.
 *
 * SUPUESTO A CONFIRMAR, igual que `PLAZOS_SANIDAD`: elegido hacia el extremo
 * largo del rango a propósito, porque una lista que grita todos los días se
 * deja de mirar.
 */
export const DIAS_SIN_LABORES = 30;

/**
 * Qué efecto tiene el ALTA de una labor sobre el estado del potrero.
 *
 * Vive acá y no adentro del formulario, mismo criterio que
 * `efectoEnCondicion()` en `types.ts`: la regla se puede verificar con un
 * script y vale para cualquier camino futuro (una carga masiva, una RPC).
 *
 * Sólo SIEMBRA y COSECHA mueven el estado. El resto —fumigar, fertilizar,
 * desmalezar— se hace sobre lo que ya está sembrado y no lo cambia: si una
 * fumigada dejara el potrero en DESCANSO, el cultivo desaparecería de la
 * tarjeta sin que nadie lo haya cosechado.
 *
 * Devuelve `null` cuando la labor no cambia nada, para que quien lo llame no
 * escriba en la base al pedo — misma decisión que el `cambia: false` de
 * `efectoEnCondicion()`.
 */
export function efectoEnPotrero(
  actividad: ActividadLabor,
  cultivo: string | null,
): { estado: 'SEMBRADO' | 'DESCANSO'; cultivo_actual: string | null } | null {
  if (actividad === 'SIEMBRA') {
    return { estado: 'SEMBRADO', cultivo_actual: cultivo?.trim() || null };
  }
  // Cosechar devuelve el potrero a descanso y LIMPIA el cultivo: lo que estaba
  // sembrado ya no está. Dejarlo puesto haría que la tarjeta siga anunciando
  // una pastura que se levantó el mes pasado.
  if (actividad === 'COSECHA') {
    return { estado: 'DESCANSO', cultivo_actual: null };
  }
  return null;
}

/**
 * La última labor de cada potrero, en UNA sola pasada sobre las labores del
 * campo.
 *
 * Recorrer la lista entera una vez por tarjeta se paga en cada render de la
 * grilla, y un campo con tres campañas encima tiene cientos de labores.
 */
export function ultimaLaborPorPotrero(
  labores: Labor[],
): Record<string, Labor> {
  const ultima: Record<string, Labor> = {};
  for (const l of labores) {
    const fecha = (l.fecha || '').split('T')[0];
    if (!fecha || !l.potrero_id) continue;
    const previa = ultima[l.potrero_id];
    if (!previa || fecha > previa.fecha.split('T')[0]) ultima[l.potrero_id] = l;
  }
  return ultima;
}

// ---------------------------------------------------------------------------
// Filtro de fechas del historial de labores
// ---------------------------------------------------------------------------
//
// NO reusa `periodo.ts`, y no es por descuido. Aquél ofrece hoy / semana / mes,
// que es la granularidad de un feed de actividad diaria. Una labor es un hecho
// raro y estacional —un potrero tiene tres o cuatro por campaña—, así que "hoy"
// y "esta semana" dan vacío casi siempre. Lo que se pregunta acá es al revés:
// los últimos meses, el año, o un rango puntual, que `periodo.ts` no sabe
// expresar. Si alguna vez Agenda o Caja necesitan rangos, el momento de
// unificar es ése — y entonces esto se va allá, no al revés.

export type RangoLabor = '30d' | '90d' | 'anio' | 'rango';

export const RANGOS_LABOR: { value: RangoLabor; label: string }[] = [
  { value: '30d', label: 'Últimos 30 días' },
  { value: '90d', label: 'Últimos 3 meses' },
  { value: 'anio', label: 'Este año' },
  { value: 'rango', label: 'Entre dos fechas' },
];

/**
 * Hoy, y hoy menos N días, en fecha LOCAL.
 *
 * Nunca `toISOString()` crudo, que es UTC y corre el día — la misma regla que
 * el resto de la app usa `dayjs().format('YYYY-MM-DD')` para respetar.
 */
function isoLocal(diasAtras = 0): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - diasAtras);
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mes}-${dia}`;
}

/**
 * Predicado sobre la fecha de una labor.
 *
 * Es una fábrica —y no una función `(fecha, rango) => boolean`— para calcular
 * los límites UNA vez y no una por labor.
 *
 * Los "últimos N días" incluyen hoy: 30 días son hoy y los 29 anteriores, no
 * hoy y 30 más. `desde` y `hasta` son inclusivos, que es como se lee "entre el
 * 1 y el 31".
 */
export function crearMatcherFechaLabor(
  rango: RangoLabor | null,
  desde?: string,
  hasta?: string,
): (fechaIso: string) => boolean {
  if (!rango) return () => true;

  const hoy = isoLocal();
  const anioHoy = new Date().getFullYear();
  const limite =
    rango === '30d' ? isoLocal(29) : rango === '90d' ? isoLocal(89) : null;

  return (fechaIso: string) => {
    // Comparación entre strings `YYYY-MM-DD`, que ordenan igual que las fechas.
    const fecha = (fechaIso || '').split('T')[0];
    if (!fecha) return false;
    if (limite) return fecha >= limite && fecha <= hoy;
    if (rango === 'anio') return Number(fecha.slice(0, 4)) === anioHoy;
    // 'rango': cada punta es opcional. Sin ninguna de las dos no filtra nada,
    // en vez de devolver la lista vacía apenas se elige "Entre dos fechas" y
    // todavía no se cargó ninguna — que se leería como "este potrero no tiene
    // labores".
    if (desde && fecha < desde) return false;
    if (hasta && fecha > hasta) return false;
    return true;
  };
}

/** Lo que el usuario dejó puesto en la barra de filtros del historial. */
export interface CriteriosLabor {
  texto: string;
  actividad: ActividadLabor | null;
  rango: RangoLabor | null;
  desde: string;
  hasta: string;
}

export const CRITERIOS_LABOR_VACIOS: CriteriosLabor = {
  texto: '',
  actividad: null,
  rango: null,
  desde: '',
  hasta: '',
};

/** ¿Hay algún filtro puesto? Lo usan el botón "Limpiar" y el rótulo del total. */
export const hayFiltroLabor = (c: CriteriosLabor): boolean =>
  c.texto.trim() !== '' || c.actividad != null || c.rango != null;

/**
 * Dos fechas al revés dan lista vacía sin que nada lo explique, y es un error
 * fácil de cometer tipeando en un teléfono. Se avisa en vez de dejar la
 * pantalla en blanco.
 */
export const fechasInvertidas = (c: CriteriosLabor): boolean =>
  c.rango === 'rango' && !!c.desde && !!c.hasta && c.desde > c.hasta;

/**
 * El historial filtrado.
 *
 * El texto busca en cultivo Y en detalle: son los dos campos libres de la
 * labor, y el usuario no tiene por qué acordarse en cuál de los dos escribió el
 * dato. Va por `coincideEnCampos()`, igual que Hacienda, Agenda y Caja — el
 * buscador se comporta igual en toda la app y por eso se aprende una vez.
 */
export function filtrarLabores(labores: Labor[], c: CriteriosLabor): Labor[] {
  const enFecha = crearMatcherFechaLabor(c.rango, c.desde, c.hasta);
  return labores.filter((l) => {
    if (c.actividad && l.actividad !== c.actividad) return false;
    if (!enFecha(l.fecha)) return false;
    return coincideEnCampos(c.texto, [l.cultivo, l.detalle]);
  });
}

/** Lo gastado en una lista de labores. */
export const gastoDeLabores = (labores: Labor[]): number =>
  labores.reduce((suma, l) => suma + (Number(l.costo) || 0), 0);

/**
 * Las actividades que este potrero TIENE, para las opciones del filtro.
 *
 * Derivadas de los datos y no de `ACTIVIDADES_LABOR`: la lista fija ofrece
 * "Cosecha" en un potrero donde nunca se cosechó, y esa opción da siempre cero
 * resultados. Misma regla que `opcionesDePotrero` en Hacienda.
 */
export const actividadesPresentes = (labores: Labor[]): ActividadLabor[] =>
  ACTIVIDADES_LABOR.filter((a) => labores.some((l) => l.actividad === a));

// ---------------------------------------------------------------------------
// Tropa
// ---------------------------------------------------------------------------

/**
 * Los animales que están HOY en el potrero.
 *
 * Sólo hacienda activa, y por `esCaballoActivo()` y no filtrando el estado a
 * mano: un vendido que quedó apuntando al potrero en la base no está pastando
 * ahí, y contarlo infla la carga animal — el número con el que se decide si hay
 * que rotar.
 */
export const tropaDelPotrero = (caballos: Caballo[], potreroId: string): Caballo[] =>
  caballos.filter((c) => esCaballoActivo(c) && c.potrero_id === potreroId);

/** Cuántos animales activos hay en cada potrero, en una sola pasada. */
export function cabezasPorPotrero(caballos: Caballo[]): Record<string, number> {
  const conteo: Record<string, number> = {};
  for (const c of caballos) {
    if (!esCaballoActivo(c) || !c.potrero_id) continue;
    conteo[c.potrero_id] = (conteo[c.potrero_id] ?? 0) + 1;
  }
  return conteo;
}
