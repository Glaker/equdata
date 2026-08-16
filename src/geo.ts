// Geometría de los potreros: superficie, centro y encuadre del mapa.
//
// Módulo PURO — no importa Leaflet, ni React, ni Supabase. Eso es lo que
// permite verificar la superficie de un potrero con `scripts/verificar-geo.ts`
// contra un lote de medidas conocidas, sin abrir un navegador.
//
// ---------------------------------------------------------------------------
// EL ORDEN DE LAS COORDENADAS — leer esto antes de tocar nada
// ---------------------------------------------------------------------------
// Hay dos convenciones dando vueltas y son OPUESTAS:
//
//   GeoJSON (lo que se guarda en la base) → [longitud, latitud]
//   Leaflet (lo que dibuja el mapa)       → [latitud, longitud]
//
// Este archivo es el ÚNICO lugar de la app que traduce entre las dos
// (`aLeaflet` / `aGeoJSON`). Si la conversión se hiciera suelta en cada
// componente, alcanza con olvidarla una vez para que un potrero de 25 de Mayo
// aparezca dibujado en China — y el error no tira ninguna excepción, sólo
// dibuja mal, que es la clase de bug que sobrevive meses.

/** Un punto en el orden de GeoJSON: [longitud, latitud]. */
export type PuntoGeoJSON = [number, number];

/** Un punto en el orden de Leaflet: [latitud, longitud]. */
export type PuntoLeaflet = [number, number];

/**
 * Polígono en GeoJSON estándar, tal cual se guarda en `potreros.geometria`.
 *
 * `coordinates` es un array de anillos: el primero es el contorno y los
 * siguientes serían huecos. Sólo se usa el primero — un potrero con un hueco
 * adentro (una laguna, un monte cercado) no está contemplado hoy; si aparece,
 * el formato ya lo soporta y hay que tocar el dibujo, no el guardado.
 */
export interface PoligonoPotrero {
  type: 'Polygon';
  coordinates: PuntoGeoJSON[][];
}

/** Rectángulo que envuelve una geometría, en el orden de Leaflet. */
export interface Limites {
  suroeste: PuntoLeaflet;
  noreste: PuntoLeaflet;
}

// ---------------------------------------------------------------------------
// Punto de partida del mapa
// ---------------------------------------------------------------------------

/**
 * 25 de Mayo, provincia de Buenos Aires.
 *
 * Es el respaldo de último recurso para encuadrar el mapa la primera vez, y no
 * es una coordenada arbitraria: la mayoría de los usuarios de CabalData son de
 * la zona, así que abrir ahí les deja el campo a un par de arrastres en vez de
 * a media vuelta al mundo. El orden de preferencia lo aplica `MapaPotreros`:
 *
 *   1. Los potreros ya dibujados (el encuadre real del campo).
 *   2. La ubicación del GPS, si el usuario la concede.
 *   3. Esto.
 */
export const UBICACION_POR_DEFECTO: PuntoLeaflet = [
  -35.43220770167336, -60.17095632874135,
];

/** Zoom inicial cuando no hay nada dibujado: se ven varios campos enteros. */
export const ZOOM_POR_DEFECTO = 13;

/** Zoom al que se centra el GPS: se distingue un alambrado. */
export const ZOOM_UBICACION = 16;

/**
 * Tope de acercamiento al encuadrar sobre los potreros dibujados.
 *
 * Sin tope, un campo con un solo potrero chico abre pegado al piso: se ve el
 * pasto y nada alrededor, así que no hay forma de saber qué parte del campo se
 * está mirando ni hacia dónde queda el resto. Con varios potreros el encuadre
 * real casi nunca llega a este número — actúa sólo en el caso del primero.
 */
export const ZOOM_MAXIMO_ENCUADRE = 16;

// ---------------------------------------------------------------------------
// Paleta
// ---------------------------------------------------------------------------

/**
 * Colores con los que se pinta un potrero en el mapa.
 *
 * Elegidos bien separados en tono para que dos potreros linderos no se lean
 * como uno solo. A diferencia de `COLOR_CATEGORIA` del gráfico de hacienda,
 * acá el color NO es el único canal de información: cada polígono lleva su
 * nombre escrito encima, así que un usuario que no distingue dos tonos igual
 * sabe qué potrero está mirando.
 */
export const COLORES_POTRERO = [
  { valor: 'amarillo', hex: '#FFD43B', label: 'Amarillo' },
  { valor: 'verde', hex: '#40C057', label: 'Verde' },
  { valor: 'celeste', hex: '#4DABF7', label: 'Celeste' },
  { valor: 'naranja', hex: '#FF922B', label: 'Naranja' },
  { valor: 'violeta', hex: '#9775FA', label: 'Violeta' },
  { valor: 'rosa', hex: '#F06595', label: 'Rosa' },
  { valor: 'turquesa', hex: '#20C997', label: 'Turquesa' },
  { valor: 'rojo', hex: '#FA5252', label: 'Rojo' },
] as const;

/** El hex de un color guardado. Cae al primero de la paleta si no lo reconoce. */
export function hexDeColor(valor: string | null | undefined): string {
  return COLORES_POTRERO.find((c) => c.valor === valor)?.hex ?? COLORES_POTRERO[0].hex;
}

/**
 * Color sugerido para el potrero número `indice`, dando la vuelta a la paleta.
 * Con más potreros que colores se repiten, que es preferible a inventar tonos
 * nuevos cada vez más parecidos entre sí.
 */
export function colorSugerido(indice: number): string {
  return COLORES_POTRERO[indice % COLORES_POTRERO.length].valor;
}

// ---------------------------------------------------------------------------
// Conversión entre convenciones
// ---------------------------------------------------------------------------

/** GeoJSON → Leaflet: el contorno del polígono, listo para dibujar. */
export function aLeaflet(poligono: PoligonoPotrero): PuntoLeaflet[] {
  const anillo = poligono.coordinates[0] ?? [];
  return anillo.map(([lng, lat]) => [lat, lng] as PuntoLeaflet);
}

/**
 * Leaflet → GeoJSON: el contorno que devuelve el mapa, listo para guardar.
 *
 * Cierra el anillo (repite el primer punto al final) porque el estándar lo
 * exige y Leaflet no lo hace: entrega los vértices sin repetir el de cierre.
 * Un anillo sin cerrar es GeoJSON inválido y, peor, hace que el cálculo de
 * superficie pierda el último triángulo.
 */
export function aGeoJSON(puntos: PuntoLeaflet[]): PoligonoPotrero {
  const anillo: PuntoGeoJSON[] = puntos.map(([lat, lng]) => [lng, lat]);

  const primero = anillo[0];
  const ultimo = anillo[anillo.length - 1];
  if (primero && ultimo && (primero[0] !== ultimo[0] || primero[1] !== ultimo[1])) {
    anillo.push([primero[0], primero[1]]);
  }

  return { type: 'Polygon', coordinates: [anillo] };
}

// ---------------------------------------------------------------------------
// Validación
// ---------------------------------------------------------------------------

/**
 * ¿Esto es un polígono dibujable y medible?
 *
 * Se usa al leer de la base, no sólo al escribir: `geometria` es `jsonb` y el
 * CHECK de la migración 009 sólo mira el `type`, así que una fila tocada a mano
 * desde el dashboard puede traer cualquier cosa. Sin este guard, un dato feo
 * rompe el render del mapa entero — y con él, la vista completa de Potreros.
 */
export function esPoligonoValido(valor: unknown): valor is PoligonoPotrero {
  if (typeof valor !== 'object' || valor === null) return false;

  const p = valor as Partial<PoligonoPotrero>;
  if (p.type !== 'Polygon' || !Array.isArray(p.coordinates)) return false;

  const anillo = p.coordinates[0];
  if (!Array.isArray(anillo)) return false;

  // Un triángulo son 3 vértices + el de cierre = 4 posiciones. Menos que eso
  // no encierra superficie: es un punto o una línea, no un potrero.
  if (anillo.length < 4) return false;

  return anillo.every(
    (punto) =>
      Array.isArray(punto) &&
      punto.length >= 2 &&
      Number.isFinite(punto[0]) &&
      Number.isFinite(punto[1]) &&
      Math.abs(punto[0]) <= 180 &&
      Math.abs(punto[1]) <= 90,
  );
}

// ---------------------------------------------------------------------------
// Superficie
// ---------------------------------------------------------------------------

/** Radio ecuatorial de la Tierra en metros (WGS84, el datum del GPS). */
const RADIO_TIERRA = 6378137;

const aRadianes = (grados: number) => (grados * Math.PI) / 180;

/**
 * Superficie de un anillo en metros cuadrados, sobre la esfera.
 *
 * Es la integral de área esférica, la misma que usan las librerías del rubro
 * (turf.js entre ellas). El resultado viene CON SIGNO —positivo o negativo
 * según el sentido en que se dibujó el contorno— y por eso el que llama toma
 * el valor absoluto: al usuario le da igual si marcó el potrero en el sentido
 * de las agujas del reloj o al revés, y es imposible pedirle que se fije.
 *
 * Se calcula sobre la esfera y no sobre el elipsoide: la diferencia es del
 * orden del 0,5%, muy por debajo del error de pulso de alguien marcando un
 * alambrado con el dedo en un celular. Fingir más precisión que esa sería
 * mentirle al que lee el número.
 */
function areaDelAnillo(anillo: PuntoGeoJSON[]): number {
  if (anillo.length <= 2) return 0;

  let total = 0;
  for (let i = 0; i < anillo.length; i++) {
    const anterior = anillo[i];
    const medio = anillo[(i + 1) % anillo.length];
    const siguiente = anillo[(i + 2) % anillo.length];

    total +=
      (aRadianes(siguiente[0]) - aRadianes(anterior[0])) * Math.sin(aRadianes(medio[1]));
  }

  return (total * RADIO_TIERRA * RADIO_TIERRA) / 2;
}

/**
 * Superficie del potrero en hectáreas, redondeada a un decimal.
 *
 * Un decimal y no más: el que dibuja siguiendo un alambrado desde una foto
 * satelital no tiene precisión de metros, y "12,4 ha" es honesto donde
 * "12,437 ha" simula una exactitud que no existe.
 */
export function hectareasDe(poligono: PoligonoPotrero): number {
  const metrosCuadrados = Math.abs(areaDelAnillo(poligono.coordinates[0] ?? []));
  return Math.round((metrosCuadrados / 10_000) * 10) / 10;
}

// ---------------------------------------------------------------------------
// Encuadre
// ---------------------------------------------------------------------------

/** Rectángulo que envuelve un polígono, para encuadrar el mapa. */
export function limitesDe(poligono: PoligonoPotrero): Limites | null {
  const puntos = aLeaflet(poligono);
  if (puntos.length === 0) return null;

  let minLat = puntos[0][0];
  let maxLat = puntos[0][0];
  let minLng = puntos[0][1];
  let maxLng = puntos[0][1];

  for (const [lat, lng] of puntos) {
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
  }

  return { suroeste: [minLat, minLng], noreste: [maxLat, maxLng] };
}

/**
 * Rectángulo que envuelve TODOS los potreros dibujados del campo.
 *
 * Es lo que hace que la segunda vez que el usuario entra, el mapa abra en su
 * campo y no en 25 de Mayo. Devuelve `null` si todavía no dibujó ninguno, que
 * es la señal para caer al GPS o al respaldo.
 */
export function limitesDeVarios(poligonos: PoligonoPotrero[]): Limites | null {
  const limites = poligonos.map(limitesDe).filter((l): l is Limites => l !== null);
  if (limites.length === 0) return null;

  return limites.reduce((acumulado, actual) => ({
    suroeste: [
      Math.min(acumulado.suroeste[0], actual.suroeste[0]),
      Math.min(acumulado.suroeste[1], actual.suroeste[1]),
    ],
    noreste: [
      Math.max(acumulado.noreste[0], actual.noreste[0]),
      Math.max(acumulado.noreste[1], actual.noreste[1]),
    ],
  }));
}

/**
 * Centro de un polígono — el promedio de sus vértices.
 *
 * Alcanza para colgar la etiqueta con el nombre del potrero. No es el
 * centroide geométrico exacto: en una forma muy irregular (una "L" larga) el
 * promedio puede caer un poco corrido, incluso fuera del polígono. Se acepta
 * porque la etiqueta es una ayuda visual, no una medición; el día que haya que
 * poner algo que SÍ tiene que caer adentro (un marcador de tranquera, un punto
 * de aguada), esto no sirve y hay que calcular el centroide de verdad.
 */
export function centroDe(poligono: PoligonoPotrero): PuntoLeaflet | null {
  const puntos = aLeaflet(poligono);
  if (puntos.length === 0) return null;

  // El último punto repite el primero (anillo cerrado): si se cuenta, ese
  // vértice pesa doble y corre el centro hacia él.
  const sinCierre =
    puntos.length > 1 &&
    puntos[0][0] === puntos[puntos.length - 1][0] &&
    puntos[0][1] === puntos[puntos.length - 1][1]
      ? puntos.slice(0, -1)
      : puntos;

  const suma = sinCierre.reduce(
    (acumulado, [lat, lng]) => [acumulado[0] + lat, acumulado[1] + lng],
    [0, 0],
  );

  return [suma[0] / sinCierre.length, suma[1] / sinCierre.length];
}
