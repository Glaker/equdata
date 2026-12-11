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
 * "Sin lote" en el filtro de lote. Mismo truco que `SIN_POTRERO`: en los
 * criterios `null` ya significa "todos", así que "los que no están en ningún
 * lote" necesita un valor propio. Estar sin lote es lo normal, no un dato que
 * falta: por eso se llama "Sin lote" y no "Sin registro".
 */
export const SIN_LOTE = 'SIN_LOTE';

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
  /** Un id de lote, o SIN_LOTE. */
  loteId: string | null;
  /**
   * Las generaciones elegidas; vacío = todas. Es una LISTA desde el
   * 11/12/2026: la consulta tipo del relevamiento es "los hijos de Suspiro
   * nacidos en el 23, 24 y 25", y con una sola generación por vez había que
   * pedirla tres veces y juntar los papeles a mano.
   */
  generaciones: string[];
  /**
   * El padre o la madre, como CLAVE de vínculo (`claveDeVinculo`): `id:<uuid>`
   * para un animal del campo, `nombre:<normalizado>` para uno de otro campo.
   * Un mismo campo de la ficha guarda una cosa o la otra (migración 017), y
   * el filtro tiene que poder pedir las dos.
   */
  padre: string | null;
  madre: string | null;
  /**
   * Nacidos entre estas dos fechas (`YYYY-MM-DD`, las dos incluidas). Puede
   * ir una sola: "nacidos desde marzo". Un animal SIN fecha de nacimiento no
   * entra: no se sabe si nació en el rango, y decir que sí es inventarlo.
   */
  nacidoDesde: string | null;
  nacidoHasta: string | null;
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
  loteId: null,
  generaciones: [],
  padre: null,
  madre: null,
  nacidoDesde: null,
  nacidoHasta: null,
  estado: null,
  condicion: null,
  estadoReproductivo: null,
  calificacion: null,
  soloFavoritos: false,
};

/** Cuántos filtros hay puestos. El buscador NO cuenta: se ve solo. */
export function contarFiltros(c: CriteriosBusqueda): number {
  const selects = [
    c.categoria, c.sexo, c.potreroId, c.loteId, c.estado, c.condicion,
    c.estadoReproductivo, c.calificacion, c.padre, c.madre,
  ].filter((v) => v !== null).length;
  // Tres generaciones son UN filtro puesto, y el rango de nacimiento también
  // aunque tenga dos puntas: el contador dice cuántos controles hay que mirar.
  return selects
    + (c.generaciones.length > 0 ? 1 : 0)
    + (c.nacidoDesde || c.nacidoHasta ? 1 : 0)
    + (c.soloFavoritos ? 1 : 0);
}

export type Vinculo = 'padre' | 'madre';

/**
 * La clave del padre o la madre de un animal para el filtro, o `null` si no
 * tiene cargado. Un vínculo del campo se identifica por id (sobrevive a que le
 * cambien el nombre); uno de afuera, por el nombre normalizado, igual que lo
 * comparan los duplicados y la genealogía ("Suspiro" y "suspiro " son el mismo).
 */
export function claveDeVinculo(c: Caballo, vinculo: Vinculo): string | null {
  const id = vinculo === 'padre' ? c.padre_id : c.madre_id;
  if (id) return `id:${id}`;
  const nombre = (vinculo === 'padre' ? c.padre_nombre : c.madre_nombre)?.trim();
  return nombre ? `nombre:${normalizarTexto(nombre)}` : null;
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

    if (criterios.loteId === SIN_LOTE) {
      if (c.lote_id) return false;
    } else if (criterios.loteId && c.lote_id !== criterios.loteId) {
      return false;
    }

    // Por `normalizarTexto` y no por igual: es texto libre, y "P-24" y "p-24"
    // son la misma generación cargada por dos personas distintas. Con varias
    // elegidas alcanza con que sea UNA de ellas.
    if (criterios.generaciones.length > 0) {
      const g = normalizarTexto(c.generacion ?? '');
      if (!criterios.generaciones.some((x) => normalizarTexto(x) === g)) return false;
    }

    if (criterios.padre && claveDeVinculo(c, 'padre') !== criterios.padre) return false;
    if (criterios.madre && claveDeVinculo(c, 'madre') !== criterios.madre) return false;

    // ISO: comparar como texto es comparar fechas. Sin fecha, afuera.
    if (criterios.nacidoDesde || criterios.nacidoHasta) {
      const f = c.fecha_nacimiento?.slice(0, 10);
      if (!f) return false;
      if (criterios.nacidoDesde && f < criterios.nacidoDesde) return false;
      if (criterios.nacidoHasta && f > criterios.nacidoHasta) return false;
    }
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
 * Lotes que realmente tienen animales en la lista dada, más "Sin lote" al
 * final si hay alguno suelto. Mismo criterio que `opcionesDePotrero`: salen de
 * los caballos, así no se ofrece un lote que devuelve cero.
 */
export function opcionesDeLote(
  caballos: Caballo[],
): { value: string; label: string }[] {
  const porId = new Map<string, string>();
  let haySinLote = false;

  for (const c of caballos) {
    if (c.lote_id && c.lote?.nombre) porId.set(c.lote_id, c.lote.nombre);
    else if (!c.lote_id) haySinLote = true;
  }

  const opciones = [...porId.entries()]
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label, 'es'));

  // "Sin lote" sólo si además hay algún lote: con todos sueltos, la única
  // opción sería la que trae a todos.
  if (haySinLote && opciones.length > 0) opciones.push({ value: SIN_LOTE, label: 'Sin lote' });
  return opciones;
}

/**
 * Generaciones cargadas, ordenadas. Es texto libre (`P-24`, `P-25`), así que
 * la única forma de listarlas es mirando qué hay cargado.
 *
 * Una opción por generación aunque esté escrita de varias formas ("P-24",
 * "p-24", "P-24 "): se agrupan por `normalizarTexto`, igual que las compara el
 * filtro, y se muestra la escritura MÁS USADA (empate: la primera en orden).
 * Con una opción por escritura, elegir una dejaba afuera a los de la otra.
 */
export function opcionesDeGeneracion(caballos: Caballo[]): string[] {
  const porClave = new Map<string, Map<string, number>>();
  for (const c of caballos) {
    const g = c.generacion?.trim();
    if (!g) continue;
    const clave = normalizarTexto(g);
    const escrituras = porClave.get(clave) ?? new Map<string, number>();
    escrituras.set(g, (escrituras.get(g) ?? 0) + 1);
    porClave.set(clave, escrituras);
  }
  const elegida = (escrituras: Map<string, number>) => [...escrituras.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'))[0][0];
  return [...porClave.values()].map(elegida).sort((a, b) => a.localeCompare(b, 'es'));
}

/**
 * Los padres (o las madres) que tienen hijos en la lista, para el filtro.
 *
 * Salen de los animales y no de la base, mismo criterio que potrero y lote: no
 * se ofrece un padrillo que no tiene ningún hijo a la vista. El del campo se
 * nombra con su nombre ACTUAL (el join, como la ficha); el de afuera, con la
 * escritura más usada y "(otro campo)" al lado — sin eso, un "Suspiro" del
 * campo y uno de afuera con el mismo nombre serían dos opciones iguales.
 */
export function opcionesDeVinculo(
  caballos: Caballo[],
  vinculo: Vinculo,
): { value: string; label: string }[] {
  const porClave = new Map<string, Map<string, number>>();
  for (const c of caballos) {
    const clave = claveDeVinculo(c, vinculo);
    if (!clave) continue;
    const animal = vinculo === 'padre' ? c.padre : c.madre;
    const texto = clave.startsWith('id:')
      // Un id que ya no resuelve es un animal borrado: misma palabra que la ficha.
      ? animal?.nombre ?? 'Animal eliminado'
      : `${(vinculo === 'padre' ? c.padre_nombre : c.madre_nombre)!.trim()} (otro campo)`;
    const escrituras = porClave.get(clave) ?? new Map<string, number>();
    escrituras.set(texto, (escrituras.get(texto) ?? 0) + 1);
    porClave.set(clave, escrituras);
  }
  return [...porClave.entries()]
    .map(([value, escrituras]) => ({
      value,
      label: [...escrituras.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'))[0][0],
    }))
    .sort((a, b) => a.label.localeCompare(b.label, 'es'));
}
