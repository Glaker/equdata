// Los LOTES: grupos de manejo de animales. PURO — no toca Supabase ni React.
// Lo ejercita `scripts/verificar-lotes.ts`.
//
// Un lote no es un potrero ni una parcela: el potrero es DÓNDE ESTÁ el animal
// y el lote PARA QUÉ SE LO AGRUPA. Un mismo lote puede estar repartido en tres
// potreros sin dejar de ser un lote, y de eso se ocupa `potrerosDelLote()`.
import { esCaballoActivo } from './types';
import type { Caballo, Lote } from './types';
import { normalizarTexto } from './formato';

/**
 * El centinela de "sin lote" para los desplegables.
 *
 * Mismo criterio y mismo motivo que `SIN_POTRERO` en busqueda.ts: un `Select`
 * de Mantine no puede tener una opción con `value` vacío —se confunde con "no
 * elegiste nada"—, y "sacar del lote" es una acción real que hay que poder
 * elegir, no la ausencia de una.
 */
export const SIN_LOTE = '__sin_lote__';

/** Los lotes ordenados por nombre, que es como se los busca. */
export const ordenarLotes = (lotes: Lote[]): Lote[] =>
  [...lotes].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

/**
 * Los animales ACTIVOS de un lote.
 *
 * Se filtra con `esCaballoActivo()` y nunca por estado a mano: un vendido que
 * quedó apuntando al lote infla el conteo, y el conteo es lo que se mira para
 * decidir si el grupo está completo antes de llevarlo a Masivos.
 */
export const caballosDeLote = (caballos: Caballo[], loteId: string): Caballo[] =>
  caballos.filter((c) => c.lote_id === loteId && esCaballoActivo(c));

/** Los activos que todavía no están en NINGÚN lote. */
export const caballosSinLote = (caballos: Caballo[]): Caballo[] =>
  caballos.filter((c) => !c.lote_id && esCaballoActivo(c));

/**
 * En cuántos potreros distintos está repartido el lote.
 *
 * Es el dato que hace visible que un lote NO es un potrero: si la lista sólo
 * dijera cuántos animales tiene, un lote se leería igual que un potrero y nadie
 * entendería para qué están los dos. Los que no tienen potrero cargado NO
 * cuentan como un potrero más — "sin potrero" no es un lugar.
 */
export const potrerosDelLote = (caballos: Caballo[]): string[] => {
  const ids = new Set<string>();
  for (const c of caballos) if (c.potrero_id) ids.add(c.potrero_id);
  return [...ids];
};

export interface ResumenLote {
  /** Cuántos animales activos tiene. */
  total: number;
  /** En cuántos potreros distintos está repartido. */
  potreros: number;
  /** Cuántos de sus animales no tienen potrero cargado. */
  sinPotrero: number;
}

export const resumenDeLote = (
  caballos: Caballo[],
  loteId: string,
): ResumenLote => {
  const propios = caballosDeLote(caballos, loteId);
  return {
    total: propios.length,
    potreros: potrerosDelLote(propios).length,
    sinPotrero: propios.filter((c) => !c.potrero_id).length,
  };
};

/**
 * Cómo se describe en una línea dónde está parado el lote.
 *
 * "Sin animales" y "0 animales" se dicen distinto a propósito, misma regla que
 * "Sin registro" vs "0 días" en el potrero: un lote recién creado todavía no se
 * armó, y un cero suelto se lee como un error de carga.
 */
export const textoResumenLote = (r: ResumenLote): string => {
  if (r.total === 0) return 'Todavía sin animales';

  const cabezas = r.total === 1 ? '1 animal' : `${r.total} animales`;
  if (r.potreros === 0) return `${cabezas} · sin potrero`;

  const donde = r.potreros === 1 ? 'en 1 potrero' : `repartidos en ${r.potreros} potreros`;
  // Los que no tienen potrero cargado se dicen APARTE y no se disimulan dentro
  // del conteo: "3 animales en 1 potrero" cuando uno de los tres no tiene
  // potrero es falso, y esconde justo al que hay que ir a buscar.
  if (r.sinPotrero > 0) return `${cabezas} · ${donde} y ${r.sinPotrero} sin potrero`;
  return `${cabezas} · ${donde}`;
};

/** Opciones para un `Select` de lote, ya ordenadas. */
export const opcionesDeLote = (
  lotes: Lote[],
): { value: string; label: string }[] =>
  ordenarLotes(lotes).map((l) => ({ value: l.id, label: l.nombre }));

/**
 * Errores que el esquema Zod no puede ver porque necesitan los OTROS lotes.
 *
 * Mismo patrón que `erroresDuplicados` de los caballos, y por el mismo motivo:
 * el nombre se compara con `normalizarTexto()` —sin tildes, sin mayúsculas, sin
 * espacios de sobra—, así "Potrancas" y "potrancas " no entran como dos lotes
 * distintos. Un UNIQUE crudo en la base no lo hubiera evitado y encima
 * escupiría un error de Postgres delante del usuario, así que la comparación
 * útil vive acá.
 *
 * `idActual` es el lote que se está editando: sin él, guardar un lote sin
 * cambiarle el nombre chocaría consigo mismo.
 */
export const erroresLote = (
  nombre: string,
  lotes: Lote[],
  idActual?: string,
): Record<string, string> => {
  const buscado = normalizarTexto(nombre);
  if (!buscado) return {};

  const repetido = lotes.some(
    (l) => l.id !== idActual && normalizarTexto(l.nombre) === buscado,
  );
  return repetido ? { nombre: 'Ya hay un lote con ese nombre.' } : {};
};

// ---------------------------------------------------------------------------
// La tarjeta del lote (formato de RodeoControl, 26/11/2026)
// ---------------------------------------------------------------------------

/**
 * Días sin ningún evento a partir de los cuales la tarjeta del lote avisa.
 *
 * SUPUESTO A CONFIRMAR, igual que `DIAS_SIN_LABORES` del potrero y los plazos
 * de sanidad: es el mismo número que usa RodeoControl. El aviso es TEXTO +
 * color, nunca sólo color.
 */
export const DIAS_SIN_EVENTOS_LOTE = 30;

/**
 * Dónde está parado el lote, en pocas palabras, para la tarjeta.
 *
 * Un potrero → su nombre. Varios → el que tiene más animales "y otros": la
 * tarjeta tiene un renglón, y el detalle de cuántos potreros lo dice
 * `textoResumenLote` en la ficha. Ninguno → `null`, y la tarjeta dice "Sin
 * potrero asignado" — no se inventa un lugar.
 *
 * El nombre sale del join (`caballo.potrero.nombre`), no de una lista aparte:
 * si al potrero le cambian el nombre, la tarjeta lo dice bien sola.
 */
export const ubicacionDeLote = (propios: Caballo[]): string | null => {
  const porPotrero = new Map<string, { nombre: string; cuantos: number }>();
  for (const c of propios) {
    if (!c.potrero_id) continue;
    const previo = porPotrero.get(c.potrero_id);
    porPotrero.set(c.potrero_id, {
      nombre: c.potrero?.nombre ?? previo?.nombre ?? 'Potrero',
      cuantos: (previo?.cuantos ?? 0) + 1,
    });
  }
  if (porPotrero.size === 0) return null;
  // Desempata por nombre: con el mismo conteo, el resultado no puede depender
  // del orden en que vinieron los animales.
  const [mayor] = [...porPotrero.values()].sort(
    (a, b) => b.cuantos - a.cuantos || a.nombre.localeCompare(b.nombre, 'es'),
  );
  return porPotrero.size === 1 ? mayor.nombre : `${mayor.nombre} y otros`;
};

/** Lo mínimo de un evento que necesita la tarjeta del lote. */
export interface EventoDeAnimal {
  caballoId?: string | null;
  /** `YYYY-MM-DD`, el día que pasó (no cuándo se cargó). */
  fecha: string;
  /** El tipo de evento (`VACUNACION`, `PARTO`…). */
  etiqueta: string;
}

/**
 * El último evento registrado a CUALQUIERA de los animales del lote.
 *
 * Es lo que contesta "¿hace cuánto que no se trabaja este grupo?". Acá no hay
 * eventos propios del lote —como en RodeoControl— porque el evento se registra
 * en cada animal (Masivos), así que el último del lote es el último de sus
 * animales. `null` si ninguno tiene nada: eso NO es "hace 0 días".
 */
export const ultimoEventoDeLote = (
  propios: Caballo[],
  eventos: EventoDeAnimal[],
): { fecha: string; etiqueta: string } | null => {
  const ids = new Set(propios.map((c) => c.id));
  let ultimo: { fecha: string; etiqueta: string } | null = null;
  for (const e of eventos) {
    if (!e.caballoId || !ids.has(e.caballoId)) continue;
    const fecha = e.fecha.slice(0, 10);
    if (!ultimo || fecha > ultimo.fecha) ultimo = { fecha, etiqueta: e.etiqueta };
  }
  return ultimo;
};

/** Días enteros entre dos fechas `YYYY-MM-DD`, sin pasar por la zona horaria. */
export const diasEntreFechas = (desde: string, hasta: string): number => {
  const utc = (iso: string) => {
    const [a, m, d] = iso.slice(0, 10).split('-').map(Number);
    return Date.UTC(a, m - 1, d);
  };
  return Math.round((utc(hasta) - utc(desde)) / 86_400_000);
};

export type OrdenLotes = 'RECIENTE' | 'VIEJO';

/**
 * Ordena por ACTIVIDAD: cuánto hace del último evento.
 *
 * El lote donde nunca se registró nada cuenta como el MÁS VIEJO de todos, no
 * como el más nuevo — misma regla que el potrero sin labores. Con el mismo
 * día, por nombre, para que el orden no baile entre una carga y otra.
 */
export const ordenarPorActividad = <T extends { nombre: string; ultimaFecha: string | null }>(
  lotes: T[],
  orden: OrdenLotes,
): T[] => [...lotes].sort((a, b) => {
  const fa = a.ultimaFecha ?? '';
  const fb = b.ultimaFecha ?? '';
  if (fa !== fb) return orden === 'RECIENTE' ? fb.localeCompare(fa) : fa.localeCompare(fb);
  return a.nombre.localeCompare(b.nombre, 'es');
});
