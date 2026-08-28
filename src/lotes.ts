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
