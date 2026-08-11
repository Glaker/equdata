// Búsqueda y filtrado de la hacienda.
//
// Lógica pura, sin React: se ejercita desde un script con datos ficticios.
// El filtrado es en memoria a propósito — useCaballos ya trae la lista
// completa del campo y el plan tope hoy en 20 animales, así que no hay nada
// que ganar mandándolo a la base y sí algo que perder (una query por tecla).
import { normalizarTexto, soloDigitos } from './formato';
import type { Caballo, CategoriaCaballo, EstadoCaballo, SexoCaballo } from './types';

/** Valor centinela del filtro de potrero para "los que no tienen ninguno". */
export const SIN_POTRERO = 'SIN_POTRERO';

export interface CriteriosBusqueda {
  /** Se compara contra nombre y microchip a la vez. */
  texto: string;
  categoria: CategoriaCaballo | null;
  sexo: SexoCaballo | null;
  /** Un id de potrero, o SIN_POTRERO. */
  potreroId: string | null;
  generacion: string | null;
  /**
   * Sólo tiene sentido en el listado de bajas: separar los vendidos de los
   * muertos. En la hacienda activa todos están ACTIVO, así que el filtro no
   * discriminaría nada y la vista no lo muestra.
   */
  estado: EstadoCaballo | null;
}

export const CRITERIOS_VACIOS: CriteriosBusqueda = {
  texto: '',
  categoria: null,
  sexo: null,
  potreroId: null,
  generacion: null,
  estado: null,
};

/** Cuántos filtros hay puestos. El buscador NO cuenta: se ve solo. */
export function contarFiltros(c: CriteriosBusqueda): number {
  return [c.categoria, c.sexo, c.potreroId, c.generacion, c.estado]
    .filter((v) => v !== null).length;
}

export const hayAlgoAplicado = (c: CriteriosBusqueda): boolean =>
  c.texto.trim() !== '' || contarFiltros(c) > 0;

/**
 * El nombre EMPIEZA con lo buscado, no lo contiene.
 *
 * Escribir "t" trae a Trueno; escribir "u" no, aunque la "u" esté adentro.
 * Buscar por el medio de la palabra devuelve coincidencias que el usuario no
 * pidió y ensucia la lista justo cuando la está achicando.
 *
 * Se prueba palabra por palabra para que un animal llamado "Don Trueno"
 * aparezca tanto con "don" como con "trueno" — pero nunca con "rueno".
 */
const empiezaConLoBuscado = (nombre: string, buscado: string): boolean =>
  nombre.split(/\s+/).some((palabra) => palabra.startsWith(buscado));

/**
 * ¿El texto buscado corresponde al nombre o al microchip?
 *
 * Son dos comparaciones distintas a propósito:
 *
 * - **Nombre**: por el comienzo (ver arriba), sin tildes ni mayúsculas, porque
 *   nadie tipea "Relámpago" con el acento cuando está buscando apurado.
 * - **Microchip**: por cualquier parte, y sólo dígitos de los dos lados. Acá
 *   sí conviene buscar por el medio: un chip son 15 dígitos y la gente se
 *   acuerda de los últimos, o lee un pedazo de la libreta. Además se tipea con
 *   puntos, guiones o nada, así que si un lado normaliza y el otro no, buscar
 *   el chip que tenés en la mano falla.
 *
 * Un texto sin dígitos nunca se compara contra el microchip: buscar "yegua"
 * no tiene por qué traer animales por su número.
 */
export function coincideTexto(caballo: Pick<Caballo, 'nombre' | 'microchip'>, texto: string): boolean {
  const buscado = normalizarTexto(texto);
  if (buscado === '') return true;

  if (empiezaConLoBuscado(normalizarTexto(caballo.nombre), buscado)) return true;

  const digitos = soloDigitos(texto);
  if (digitos !== '' && caballo.microchip) {
    return soloDigitos(caballo.microchip).includes(digitos);
  }
  return false;
}

/**
 * Aplica todos los criterios. Un criterio en null no filtra nada — así el
 * caso "sin filtros" devuelve la lista entera sin ningún caso especial.
 */
export function filtrarCaballos(
  caballos: Caballo[],
  criterios: CriteriosBusqueda,
): Caballo[] {
  return caballos.filter((c) => {
    if (!coincideTexto(c, criterios.texto)) return false;
    if (criterios.categoria && c.categoria !== criterios.categoria) return false;
    if (criterios.sexo && c.sexo !== criterios.sexo) return false;

    if (criterios.potreroId === SIN_POTRERO) {
      if (c.potrero_id) return false;
    } else if (criterios.potreroId && c.potrero_id !== criterios.potreroId) {
      return false;
    }

    if (criterios.generacion && c.generacion !== criterios.generacion) return false;
    if (criterios.estado && c.estado !== criterios.estado) return false;

    return true;
  });
}

/**
 * Potreros que realmente tienen animales en la lista dada.
 *
 * Se derivan de los caballos y no se piden a la base: además de ahorrar una
 * query, evita ofrecer un filtro que no devuelve nada. Si hay algún animal
 * sin potrero, se agrega la opción "Sin potrero" al final.
 */
export function opcionesDePotrero(
  caballos: Caballo[],
): { value: string; label: string }[] {
  const porId = new Map<string, string>();
  let haySinPotrero = false;

  for (const c of caballos) {
    if (c.potrero_id && c.potrero?.nombre) porId.set(c.potrero_id, c.potrero.nombre);
    else if (!c.potrero_id) haySinPotrero = true;
  }

  const opciones = [...porId.entries()]
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label, 'es'));

  if (haySinPotrero) opciones.push({ value: SIN_POTRERO, label: 'Sin potrero' });
  return opciones;
}

/**
 * Generaciones cargadas, ordenadas. Es texto libre (`P-24`, `P-25`), así que
 * la única forma de listarlas es mirando qué hay cargado.
 */
export function opcionesDeGeneracion(caballos: Caballo[]): string[] {
  const vistas = new Set<string>();
  for (const c of caballos) {
    const g = c.generacion?.trim();
    if (g) vistas.add(g);
  }
  return [...vistas].sort((a, b) => a.localeCompare(b, 'es'));
}
