// Croquis del caballo: la reseña gráfica que dibuja el veterinario.
//
// Lógica pura, sin React ni DOM: se ejercita desde un script con datos
// ficticios (scripts/verificar-croquis.ts).
//
// LA DECISIÓN DE FONDO: el dibujo se guarda como DATOS —una lista de trazos—,
// no como una imagen aplastada sobre la foto. Es el mismo criterio que ya usan
// los potreros, que guardan GeoJSON y no una captura del mapa, y por los mismos
// motivos:
//
//   - Un croquis se corrige. Aplastado, cambiar una marca obliga a rehacerlo
//     entero; como datos, se sigue editando para siempre.
//   - Pesa nada: unos KB de JSON contra otra foto.
//   - La versión aplastada se genera cuando hace falta (el PDF de la ficha),
//     partiendo de los datos. Al revés no se puede.

/**
 * Un punto del trazo, NORMALIZADO entre 0 y 1 sobre el alto y el ancho del
 * dibujo.
 *
 * ESTA ES LA TRAMPA DE TODO EL MÓDULO, igual que el `[lng,lat]` vs `[lat,lng]`
 * de los potreros: si se guardaran píxeles, un croquis dibujado en un celular
 * de 320px se vería corrido y diminuto al abrirlo en una computadora de 1400px.
 * Normalizado, el mismo dato se dibuja bien en cualquier pantalla.
 *
 * No tira ninguna excepción hacerlo mal — sólo dibuja las marcas en el lugar
 * equivocado del animal, que en una reseña es exactamente el error que importa.
 */
export interface Punto {
  x: number;
  y: number;
}

export interface Trazo {
  color: string;
  /**
   * Grosor en unidades del lienzo (ver LIENZO), NO en píxeles de pantalla.
   * En píxeles, el mismo trazo se vería el doble de grueso en un celular que
   * en una computadora.
   */
  grosor: number;
  puntos: Punto[];
}

/**
 * Lo que se guarda en `caballos.croquis`.
 *
 * `version` está desde el día uno a propósito: el día que cambie el formato de
 * los trazos, las filas viejas siguen en la base y hay que poder distinguirlas
 * sin adivinar por la forma.
 */
export interface Croquis {
  version: 1;
  /**
   * Foto sobre la que se dibujó, si el veterinario subió una. En null se
   * dibuja sobre la plantilla de reseña que trae la app.
   *
   * Va acá y no en la tabla `imagenes` porque es UNA sola y pertenece al
   * croquis: los trazos sin su fondo no significan nada, y separarlos deja
   * abierta la puerta a que queden marcas dibujadas sobre una foto que ya no
   * está.
   */
  fotoUrl: string | null;
  trazos: Trazo[];
}

/**
 * Lado del lienzo en el que se expresan los grosores y el `viewBox` del SVG.
 *
 * Los PUNTOS van en 0..1 y se multiplican por esto al dibujar. Tener un número
 * redondo hace que los grosores se lean como lo que son: 8 es "ocho milésimos
 * del ancho", no un valor mágico.
 */
export const LIENZO = 1000;

export const CROQUIS_VACIO: Croquis = { version: 1, fotoUrl: null, trazos: [] };

/**
 * Colores de dibujo. Pocos y con nombre: una paleta grande en una pantalla
 * que se usa con guantes en el campo es una lista para errar el dedo.
 *
 * El petróleo es el que se usa por defecto porque una reseña se lee como un
 * documento, no como un dibujo. El rojo queda para lo que hay que destacar
 * (una lesión, una cicatriz).
 */
export const COLORES_CROQUIS = [
  { valor: '#2C3E50', nombre: 'Petróleo' },
  { valor: '#C92A2A', nombre: 'Rojo' },
  { valor: '#0F766E', nombre: 'Verde' },
  { valor: '#B8860B', nombre: 'Dorado' },
] as const;

export const GROSORES = [
  { valor: 4, nombre: 'Fino' },
  { valor: 9, nombre: 'Medio' },
  { valor: 18, nombre: 'Grueso' },
] as const;

export const COLOR_POR_DEFECTO = COLORES_CROQUIS[0].valor;
export const GROSOR_POR_DEFECTO = GROSORES[1].valor;

/** Recorta a 0..1. Un dedo que se va del borde no puede guardar un -0.3. */
const acotar = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

export const normalizar = (x: number, y: number): Punto => ({
  x: acotar(x),
  y: acotar(y),
});

/**
 * ¿Esto que vino de la base es un croquis usable?
 *
 * Se valida SIEMPRE antes de dibujar, por el mismo motivo que
 * `esPoligonoValido()` en los potreros: la columna es `jsonb` y el CHECK de la
 * migración sólo mira lo grueso, así que una fila tocada a mano puede tener
 * cualquier cosa adentro. Un croquis roto no puede tumbar la ficha entera.
 */
export function esCroquisValido(valor: unknown): valor is Croquis {
  if (typeof valor !== 'object' || valor === null) return false;
  const c = valor as Partial<Croquis>;
  if (c.version !== 1) return false;
  if (c.fotoUrl !== null && typeof c.fotoUrl !== 'string') return false;
  if (!Array.isArray(c.trazos)) return false;

  return c.trazos.every((t) => (
    typeof t === 'object' && t !== null
    && typeof t.color === 'string'
    && typeof t.grosor === 'number' && Number.isFinite(t.grosor) && t.grosor > 0
    && Array.isArray(t.puntos)
    && t.puntos.every((p) => (
      typeof p === 'object' && p !== null
      && typeof p.x === 'number' && Number.isFinite(p.x)
      && typeof p.y === 'number' && Number.isFinite(p.y)
    ))
  ));
}

/**
 * Lo que vino de la base, o un croquis vacío si no sirve.
 *
 * Nunca devuelve null: la ficha siempre tiene algo que dibujar, y obligar a
 * cada componente a manejar el caso "todavía no hay" multiplica los `if` sin
 * agregar información.
 */
export const croquisDe = (valor: unknown): Croquis =>
  (esCroquisValido(valor) ? valor : CROQUIS_VACIO);

/**
 * El trazo como atributo `d` de un `<path>` de SVG.
 *
 * Un solo punto se dibuja como una línea de longitud cero: con
 * `stroke-linecap="round"` eso da un puntito redondo, que es lo que el
 * veterinario espera cuando toca la pantalla una vez para marcar un remolino.
 * Sin ese caso, un toque simple no dejaba nada y parecía que la app lo ignoró.
 */
export function trazoAPath(trazo: Trazo): string {
  const pts = trazo.puntos;
  if (pts.length === 0) return '';

  const aLienzo = (p: Punto) =>
    `${(p.x * LIENZO).toFixed(1)} ${(p.y * LIENZO).toFixed(1)}`;

  if (pts.length === 1) return `M ${aLienzo(pts[0])} L ${aLienzo(pts[0])}`;

  return `M ${aLienzo(pts[0])} ` + pts.slice(1).map((p) => `L ${aLienzo(p)}`).join(' ');
}

/**
 * Distancia mínima entre dos puntos guardados, en unidades de 0..1.
 *
 * Sin esto, un `pointermove` guarda 60 puntos por segundo y un croquis de
 * cinco marcas termina pesando cientos de KB de JSON — sobre una conexión de
 * campo, eso es una ficha que no carga. A 0.004 (4 milésimos del ancho) el
 * trazo se sigue viendo continuo.
 */
export const DISTANCIA_MINIMA = 0.004;

export const lejosDelUltimo = (trazo: Trazo, p: Punto): boolean => {
  const ultimo = trazo.puntos[trazo.puntos.length - 1];
  if (!ultimo) return true;
  return Math.hypot(p.x - ultimo.x, p.y - ultimo.y) >= DISTANCIA_MINIMA;
};

/** Cuántas marcas tiene el croquis. Lo usa la ficha para el estado vacío. */
export const estaVacio = (c: Croquis): boolean =>
  c.trazos.length === 0 && c.fotoUrl === null;

/**
 * Ruta del archivo de la foto dentro del bucket `croquis`.
 *
 * FUENTE ÚNICA, y de esto depende la seguridad entera del bucket: las policies
 * de la migración 010 leen el id del campo de la PRIMERA carpeta de la ruta
 * (`storage.foldername(name)[1]`) para decidir quién puede ver o subir. Una
 * ruta armada a mano en otro lado con otra estructura queda fuera del alcance
 * de esas reglas.
 *
 * Una sola foto por caballo, con nombre determinístico: volver a subir pisa la
 * anterior en vez de dejar huérfanos acumulándose en el bucket.
 */
export const rutaFotoCroquis = (
  campoId: string,
  caballoId: string,
  extension: string,
): string => `${campoId}/${caballoId}.${extension}`;

/** Extensión a partir del tipo MIME. El bucket sólo acepta estos tres. */
export const extensionDe = (mime: string): string | null => {
  if (mime === 'image/png') return 'png';
  if (mime === 'image/jpeg') return 'jpg';
  if (mime === 'image/webp') return 'webp';
  return null;
};
