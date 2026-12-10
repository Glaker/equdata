/**
 * La DIRECCIÓN de cada pantalla — PURO.
 *
 * Antes la barra del navegador decía `/?ingresar` (el botón de la landing) pase
 * lo que pase: no se podía recargar sin volver a Inicio, ni mandarle a alguien
 * el link de una sección, ni usar el botón de atrás. Acá se traduce en los dos
 * sentidos entre la vista de App y la dirección; `hooks/useRuta.ts` es el que
 * escribe en el historial.
 *
 * Inicio es `/panel` y NO `/inicio`: `/inicio/` es la landing pública
 * (`public/inicio/`, ver docs/reglas/landing.md). Con la misma palabra, un F5
 * en el tablero abriría la propaganda.
 */
import type { VistaKey } from './navegacion';

export interface Ruta {
  vista: VistaKey;
  /** Sólo en la ficha: qué animal. */
  caballoId: string | null;
}

/** Cada pantalla con su dirección. Sin barra final: es lo que se ve arriba. */
const RUTA_DE_VISTA: Record<Exclude<VistaKey, 'fichaCaballo'>, string> = {
  inicio: '/panel',
  hacienda: '/hacienda',
  archivados: '/hacienda/archivados',
  altaCaballo: '/hacienda/nuevo',
  lotes: '/lotes',
  masivos: '/eventos-masivos',
  agenda: '/agenda',
  potreros: '/potreros',
  caja: '/caja',
  equipo: '/equipo',
  actividad: '/actividad',
  misEstablecimientos: '/establecimientos',
  miPlan: '/mi-plan',
  miCuenta: '/mi-cuenta',
};

/** La ficha lleva el animal en la dirección: así se puede recargar o compartir. */
const PREFIJO_FICHA = '/hacienda/animal/';

export const INICIO: Ruta = { vista: 'inicio', caballoId: null };

/** La dirección de una pantalla. Una ficha sin animal cae en la hacienda. */
export function rutaDe({ vista, caballoId }: Ruta): string {
  if (vista === 'fichaCaballo') {
    return caballoId ? PREFIJO_FICHA + encodeURIComponent(caballoId) : RUTA_DE_VISTA.hacienda;
  }
  return RUTA_DE_VISTA[vista];
}

/**
 * La pantalla de una dirección, o `null` si no es de la app (la raíz, la del
 * botón de la landing, una vieja o una mal escrita). Tolera la barra final y
 * las mayúsculas: alguien la va a tipear a mano.
 */
export function leerRuta(pathname: string): Ruta | null {
  const limpia = pathname.replace(/\/+$/, '').toLowerCase();
  if (limpia.startsWith(PREFIJO_FICHA)) {
    // El id se lee de la dirección ORIGINAL: el toLowerCase es para comparar
    // el prefijo, no para tocar el dato.
    const id = decodeURIComponent(pathname.replace(/\/+$/, '').slice(PREFIJO_FICHA.length));
    return id && !id.includes('/') ? { vista: 'fichaCaballo', caballoId: id } : null;
  }
  for (const [vista, ruta] of Object.entries(RUTA_DE_VISTA)) {
    if (ruta === limpia) return { vista: vista as VistaKey, caballoId: null };
  }
  return null;
}
