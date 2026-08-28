// Búsqueda y filtrado de la hacienda.
//
// Lógica pura, sin React: se ejercita desde un script con datos ficticios.
// El filtrado es en memoria a propósito — useCaballos ya trae la lista
// completa del campo y el plan tope hoy en 20 animales, así que no hay nada
// que ganar mandándolo a la base y sí algo que perder (una query por tecla).
import { empiezaAlgunaPalabra, normalizarTexto, soloDigitos } from './formato';
import type {
  Caballo, Calificacion, CategoriaCaballo, CondicionCaballo, EstadoCaballo,
  EstadoReproductivo, SexoCaballo,
} from './types';

/** Valor centinela del filtro de potrero para "los que no tienen ninguno". */
export const SIN_POTRERO = 'SIN_POTRERO';

/**
 * Valor centinela del filtro de condición para "los que no tienen ninguna".
 *
 * Hace falta por lo mismo que `SIN_POTRERO`: en los criterios, `null` ya
 * significa "este filtro no está puesto", así que sin un centinela no habría
 * forma de pedir explícitamente los animales sin novedad — que es justamente el
 * complemento útil de "mostrame los enfermos".
 */
export const SIN_NOVEDAD = 'SIN_NOVEDAD';

/**
 * Valor centinela de los filtros de estado reproductivo y calificación para
 * "los que todavía no tienen ninguno cargado".
 *
 * Es el mismo truco que `SIN_NOVEDAD` y `SIN_POTRERO`, pero significa otra
 * cosa: allá el vacío es un estado real ("está sano"), acá es la ausencia del
 * dato ("nadie lo revisó todavía"). Por eso se llama "Sin registro" en pantalla
 * y no "Sin novedad" — misma distinción que hace `ficha.ts`.
 */
export const SIN_REGISTRO = 'SIN_REGISTRO';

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
  /**
   * Enfermo / lesionado / preñada, o `SIN_NOVEDAD` para los que no tienen
   * ninguna. Es el filtro que hace útil a la condición: sin él se puede ver
   * quién está preñada mirando fila por fila, pero no pedir la lista.
   *
   * Filtra por PERTENENCIA, no por igualdad: un animal puede tener varias, y
   * pedir "las preñadas" tiene que traer también a la que además está enferma.
   */
  condicion: CondicionCaballo | typeof SIN_NOVEDAD | null;
  /**
   * Cómo viene la yegua. `SIN_REGISTRO` trae las que nadie revisó todavía, que
   * es justamente la lista con la que se sale a trabajar: sin esa opción, "las
   * que faltan revisar" no se puede pedir de ninguna forma.
   */
  estadoReproductivo: EstadoReproductivo | typeof SIN_REGISTRO | null;
  /** De A a E. `SIN_REGISTRO` trae las que faltan calificar. */
  calificacion: Calificacion | typeof SIN_REGISTRO | null;
  /**
   * Deja SÓLO los animales marcados con estrella.
   *
   * Es un criterio y no un prop suelto para que entre en las mismas reglas que
   * el resto: lo cuenta "Mostrando N de M", lo borra "Limpiar todo" y hace que
   * el vacío diga "ninguno coincide" en vez de "no hay animales".
   *
   * Vive acá aunque la lista de favoritos NO esté en los criterios: quién es
   * favorito se guarda por dispositivo (useFavoritos) y se le pasa aparte a
   * filtrarCaballos. Meter los ids acá obligaría a cada vista a inyectarlos en
   * el estado del filtro, que es peor.
   */
  soloFavoritos: boolean;
}

export const CRITERIOS_VACIOS: CriteriosBusqueda = {
  texto: '',
  categoria: null,
  sexo: null,
  potreroId: null,
  generacion: null,
  estado: null,
  condicion: null,
  estadoReproductivo: null,
  calificacion: null,
  soloFavoritos: false,
};

/** Cuántos filtros hay puestos. El buscador NO cuenta: se ve solo. */
export function contarFiltros(c: CriteriosBusqueda): number {
  const selects = [
    c.categoria, c.sexo, c.potreroId, c.generacion, c.estado, c.condicion,
    c.estadoReproductivo, c.calificacion,
  ].filter((v) => v !== null).length;
  return selects + (c.soloFavoritos ? 1 : 0);
}

export const hayAlgoAplicado = (c: CriteriosBusqueda): boolean =>
  c.texto.trim() !== '' || contarFiltros(c) > 0;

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

  if (empiezaAlgunaPalabra(normalizarTexto(caballo.nombre), buscado)) return true;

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
  /**
   * Los ids marcados con estrella. Sólo se usa si `soloFavoritos` está puesto.
   * Es opcional porque el historial de bajas no ofrece favoritos.
   */
  favoritos: string[] = [],
): Caballo[] {
  return caballos.filter((c) => {
    if (criterios.soloFavoritos && !favoritos.includes(c.id)) return false;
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

    // `?? []` porque la columna es nueva: los animales cargados antes de la
    // migración la traen `undefined`, y sin normalizar no entrarían en "sin
    // novedad" —que es exactamente lo que son—.
    const condiciones = c.condiciones ?? [];
    if (criterios.condicion === SIN_NOVEDAD) {
      if (condiciones.length > 0) return false;
    } else if (criterios.condicion && !condiciones.includes(criterios.condicion)) {
      return false;
    }

    // Los dos filtros nuevos de la migración 016. A diferencia del de
    // condición, éstos comparan por IGUALDAD y no por pertenencia: un animal
    // tiene UN estado reproductivo y UNA calificación, no un conjunto.
    //
    // `SIN_REGISTRO` es el complemento que los hace útiles: pedir "las que
    // faltan revisar" o "los que faltan calificar" es la consulta con la que se
    // sale a trabajar, y sin la opción no se puede expresar. Mismo motivo por
    // el que el filtro de condición tiene "Sin novedad".
    if (criterios.estadoReproductivo === SIN_REGISTRO) {
      if (c.estado_reproductivo != null) return false;
    } else if (criterios.estadoReproductivo
        && c.estado_reproductivo !== criterios.estadoReproductivo) {
      return false;
    }

    if (criterios.calificacion === SIN_REGISTRO) {
      if (c.calificacion != null) return false;
    } else if (criterios.calificacion && c.calificacion !== criterios.calificacion) {
      return false;
    }

    return true;
  });
}

// ---------------------------------------------------------------------------
// Orden y favoritos
// ---------------------------------------------------------------------------

export type Orden = 'nombre' | 'masViejos' | 'masJovenes';

export const ORDEN_POR_DEFECTO: Orden = 'nombre';

export const LABEL_ORDEN: Record<Orden, string> = {
  nombre: 'Nombre (A-Z)',
  masViejos: 'Más viejos primero',
  masJovenes: 'Más jóvenes primero',
};

const porNombre = (a: Caballo, b: Caballo) => a.nombre.localeCompare(b.nombre, 'es');

/**
 * Ordena la lista según el criterio elegido.
 *
 * Los animales SIN fecha de nacimiento van siempre al final, en los dos
 * sentidos. No es un detalle: si se los dejara ordenar como cadena vacía
 * quedarían primeros en "más viejos", o sea la app diría que el animal más
 * viejo del campo es uno del que no sabemos cuándo nació. Entre ellos, por
 * nombre, para que la lista no baile en cada render.
 */
export function ordenarCaballos(caballos: Caballo[], orden: Orden): Caballo[] {
  const copia = [...caballos];
  if (orden === 'nombre') return copia.sort(porNombre);

  return copia.sort((a, b) => {
    const fa = a.fecha_nacimiento;
    const fb = b.fecha_nacimiento;
    if (!fa && !fb) return porNombre(a, b);
    if (!fa) return 1;
    if (!fb) return -1;
    // Formato ISO: comparar como texto equivale a comparar fechas. Fecha
    // menor = nació antes = más viejo.
    return orden === 'masViejos' ? fa.localeCompare(fb) : fb.localeCompare(fa);
  });
}

/**
 * Los favoritos primero, siempre, y el resto según el orden elegido.
 *
 * Dos reglas que no son obvias:
 *
 * - **El orden NO mueve a los favoritos.** Si cambiar a "más jóvenes primero"
 *   los reacomodara, dejarían de estar donde el usuario los dejó, que es todo
 *   el punto de fijarlos arriba. Entre ellos van por nombre, que es estable.
 * - **Los filtros SÍ los afectan.** La lista que llega acá ya viene filtrada:
 *   si filtrás por potrillos y tus favoritos son yeguas, no aparecen. Un
 *   favorito que se saltea el filtro convierte la lista en una mentira.
 */
export function conFavoritosArriba(
  caballos: Caballo[],
  favoritos: string[],
  orden: Orden,
): Caballo[] {
  const esFavorito = (c: Caballo) => favoritos.includes(c.id);
  const marcados = caballos.filter(esFavorito);

  // Sin nada que separar —ningún favorito, o TODOS favoritos porque está
  // puesto "Sólo favoritos"— fijar arriba no significa nada, y lo único que
  // lograría es pisar el orden que el usuario eligió con el mismo botón.
  if (marcados.length === 0 || marcados.length === caballos.length) {
    return ordenarCaballos(caballos, orden);
  }

  return [
    ...marcados.sort(porNombre),
    ...ordenarCaballos(caballos.filter((c) => !esFavorito(c)), orden),
  ];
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
