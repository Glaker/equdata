// Cómo se lee el Registro de actividad: en qué día cae cada cosa y cuándo se
// cargó.
//
// Lógica pura, sin React y sin Supabase. Recibe `hoy` como parámetro por el
// mismo motivo que `periodo.ts`: si leyera la fecha del sistema, los chequeos
// del script darían distinto según el día en que se corran.
import { coincideEnCampos, fechaArgentina, horaArgentina } from './formato';
import type { ActividadItem } from './hooks/useActividad';

/** 'YYYY-MM-DD' → 'DD/MM/YYYY'. Privado, igual que en `periodo.ts`. */
const comoDDMMYYYY = (fecha: string): string => {
  const [a, m, d] = fecha.split('-');
  return a && m && d ? `${d}/${m}/${a}` : fecha;
};

// Escritos y no sacados de toLocaleDateString: el nombre del día encabeza una
// lista que se lee todos los días, y no puede depender de qué locales tenga
// instalado el navegador del que la abre. Índice 0 = domingo, como Date.
const DIAS = [
  'Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado',
];

/**
 * Cómo se encabeza un día en la lista.
 *
 * Los tres días de alrededor van por su nombre relativo ("Hoy", "Ayer",
 * "Mañana") porque es como los nombra el que está mirando la pantalla; el
 * resto lleva el día de la semana ADEMÁS de la fecha: en un campo se recuerda
 * "el martes lo vacunamos", no "el 18 lo vacunamos".
 *
 * "Mañana" existe porque una fecha se tipea a mano y puede quedar adelantada:
 * mostrarla como un día cualquiera esconde el error, y llamarla "Hoy" sería
 * mentira.
 */
export function etiquetaDeDia(fecha: string, hoy: string): string {
  if (fecha === hoy) return 'Hoy';

  const dia = new Date(`${fecha}T12:00:00Z`);
  const diferencia = Math.round(
    (dia.getTime() - new Date(`${hoy}T12:00:00Z`).getTime()) / 86_400_000,
  );
  if (diferencia === -1) return 'Ayer';
  if (diferencia === 1) return 'Mañana';

  // Mediodía UTC a propósito: con medianoche, cualquier corrimiento de huso
  // devuelve el día anterior y el encabezado diría un día de la semana que no
  // es el de la fecha que tiene al lado.
  return `${DIAS[dia.getUTCDay()]} ${comoDDMMYYYY(fecha)}`;
}

export interface GrupoDeDia {
  /** 'YYYY-MM-DD'. Sirve de `key` y para ordenar. */
  fecha: string;
  /** Lo que se escribe en el encabezado: "Hoy", "Martes 18/08/2026". */
  etiqueta: string;
  items: ActividadItem[];
}

/**
 * Parte la lista en días, del más reciente al más viejo.
 *
 * Sin esto, cada fila repite la fecha y el ojo la lee diez veces en vez de
 * una: es lo que convierte una lista de registros sueltos en una línea de
 * tiempo. El orden DENTRO de cada día se respeta tal como viene —el hook ya
 * ordena—, así que agrupar no reacomoda nada por su cuenta.
 */
export function agruparPorDia(items: ActividadItem[], hoy: string): GrupoDeDia[] {
  const porFecha = new Map<string, ActividadItem[]>();
  for (const item of items) {
    const grupo = porFecha.get(item.fecha);
    if (grupo) grupo.push(item);
    else porFecha.set(item.fecha, [item]);
  }

  return [...porFecha.entries()]
    // Formato ISO: comparar como texto equivale a comparar fechas.
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([fecha, delDia]) => ({
      fecha,
      etiqueta: etiquetaDeDia(fecha, hoy),
      items: delDia,
    }));
}

// ---------------------------------------------------------------------------
// Buscador
// ---------------------------------------------------------------------------

/**
 * ¿La actividad coincide con lo que se escribió en el buscador?
 *
 * Un solo campo para todo —animal, tipo de actividad, detalle y fecha—: el
 * veterinario que busca algo no sabe de antemano en cuál de los cuatro está lo
 * que recuerda, y obligarlo a elegir el campo correcto antes de escribir es
 * pedirle que resuelva el problema que vino a resolver.
 *
 * Va por `coincideEnCampos`, la misma regla que Hacienda, Agenda y Caja: por
 * comienzo de palabra, sin tildes ni mayúsculas. Se aprende una vez.
 *
 * La fecha entra DOS veces a propósito: como número ("18/08/2026", para el que
 * la recuerda escrita) y como encabezado del día ("Martes 18/08/2026", "Ayer"),
 * que es lo que permite escribir "ayer" o "martes" y encontrar algo. Es la
 * misma etiqueta que se está viendo en pantalla, así que buscar lo que se lee
 * funciona.
 */
export function coincideActividad(
  item: ActividadItem,
  buscado: string,
  hoy: string,
): boolean {
  return coincideEnCampos(buscado, [
    item.titulo,
    item.detalle,
    item.caballoNombre,
    item.etiqueta,
    comoDDMMYYYY(item.fecha),
    etiquetaDeDia(item.fecha, hoy),
  ]);
}

// ---------------------------------------------------------------------------
// Cuándo se cargó (que NO es cuándo pasó)
// ---------------------------------------------------------------------------
//
// `fecha` es el día del evento o del movimiento: lo tipeó una persona.
// `registradoEn` es `created_at`: cuándo quedó guardado en la app. Son dos
// cosas distintas y hasta acá viajaban pegadas con un punto en el medio
// ("12/08/2026 · 14:30"), que se lee como si el evento hubiera sido a esa
// hora. Mismo criterio que "Alta en el sistema" en la ficha: si la app no sabe
// una cosa, no la dice.

/** Ambos datos separados, ya en horario de Argentina. */
function cargaDe(fecha: string, registradoEn: string) {
  const dia = fechaArgentina(registradoEn);
  return { dia, hora: horaArgentina(registradoEn), mismoDia: dia === fecha };
}

/**
 * Cómo se dice en pantalla, en la última columna de la fila.
 *
 * Cargado el mismo día, la hora alcanza y el día ya lo dice el encabezado del
 * grupo. Cargado otro día —lo normal cuando alguien anota el sábado lo que
 * hizo el martes—, la fecha va entera: sin ella, la hora suelta se lee como la
 * hora del evento.
 *
 * "Cargado 14:30" y no "Cargado a las 14:30": la palabra tiene que estar —es
 * lo único que impide leer esa hora como la hora del evento— pero se repite en
 * TODAS las filas, así que cada carácter de más es ruido multiplicado por
 * treinta. Además, en una pantalla de 900px la versión larga se cortaba justo
 * en la hora.
 */
export function textoDeCarga(fecha: string, registradoEn: string): string {
  const { dia, hora, mismoDia } = cargaDe(fecha, registradoEn);
  return mismoDia ? `Cargado ${hora}` : `Cargado ${comoDDMMYYYY(dia)} ${hora}`;
}

/**
 * Lo mismo para la columna "Cargado" del PDF, sin la palabra adelante: ahí el
 * encabezado de la columna ya la dice, y repetirla en treinta filas gasta un
 * ancho que a la descripción le hace falta.
 */
export function cargaCompacta(fecha: string, registradoEn: string): string {
  const { dia, hora, mismoDia } = cargaDe(fecha, registradoEn);
  return mismoDia ? hora : `${comoDDMMYYYY(dia)} ${hora}`;
}
