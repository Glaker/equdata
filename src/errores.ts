// Qué se le dice al usuario cuando algo falla — PURO salvo `mensajeDeError`,
// que además deja el error crudo en la consola. Lo ejercita
// `scripts/verificar-errores.ts`.
//
// Antes cada hook mostraba `error.message` tal cual: "duplicate key value
// violates unique constraint", "new row violates row-level security policy",
// "Failed to fetch". Al veterinario no le dice nada, no sabe si fue él, la app
// o la señal, y lo único que puede hacer es llamar. Acá se traducen los casos
// que se conocen a una frase que dice QUÉ pasó y QUÉ hacer; lo que no se
// reconoce cae en un genérico y el detalle queda en la consola para soporte.
//
// El orden importa: la falta de señal va primero porque es lo más frecuente a
// campo, y cualquier otro texto de error puede venir envuelto en ella.

/** El genérico: lo que se dice cuando el error no es uno de los conocidos. */
export const ERROR_GENERICO = 'No se pudo completar. Probá de nuevo en un momento.';

interface ErrorConCodigo {
  message?: unknown;
  code?: unknown;
  status?: unknown;
}

const textoDe = (error: unknown): string => {
  if (typeof error === 'string') return error;
  if (error && typeof error === 'object' && 'message' in error) {
    const m = (error as ErrorConCodigo).message;
    return typeof m === 'string' ? m : '';
  }
  return '';
};

const codigoDe = (error: unknown): string => {
  if (error && typeof error === 'object' && 'code' in error) {
    const c = (error as ErrorConCodigo).code;
    return typeof c === 'string' ? c : '';
  }
  return '';
};

/** [condición sobre el texto o el código, lo que se dice]. El primero que coincide gana. */
const CASOS: [(texto: string, codigo: string) => boolean, string][] = [
  // Señal. `fetch` lo dice distinto en cada navegador.
  [(t) => /failed to fetch|networkerror|network request failed|load failed|fetch failed/i.test(t),
    'No hay conexión. Revisá la señal y probá de nuevo.'],

  // Sesión.
  [(t, c) => /jwt expired|invalid jwt|refresh token/i.test(t) || c === 'PGRST301',
    'Tu sesión venció. Volvé a entrar con tu email y contraseña.'],

  // Permisos: RLS o un GRANT que falta.
  [(t, c) => c === '42501' || /row-level security|permission denied/i.test(t),
    'No tenés permiso para hacer esto en este establecimiento.'],

  // Restricciones de Postgres. Las que tienen un mensaje propio (el CHECK del
  // estado reproductivo, el del sexo) se frenan antes en el formulario: si
  // llegan acá es porque algún camino no pasó por la validación.
  [(_, c) => c === '23505', 'Ya hay un registro igual cargado. Revisá que no esté repetido.'],
  [(_, c) => c === '23503', 'Está vinculado a otros datos, así que no se puede cambiar ni borrar así.'],
  [(_, c) => c === '23514' || c === '23502' || c === '22P02',
    'Algún dato no es válido para guardar. Revisá el formulario y probá de nuevo.'],

  // Auth: login, registro y contraseña.
  [(t) => /invalid login credentials/i.test(t), 'El email o la contraseña no son correctos.'],
  [(t) => /email not confirmed/i.test(t),
    'Todavía no confirmaste tu email. Buscá el mail de CabalData en tu casilla (o en spam).'],
  [(t) => /already registered|already been registered/i.test(t), 'Ya hay una cuenta con ese email.'],
  [(t) => /should be different from the old/i.test(t),
    'La contraseña nueva tiene que ser distinta de la anterior.'],
  [(t) => /password should be at least/i.test(t), 'La contraseña es muy corta: tiene que tener al menos 6 caracteres.'],
  [(t) => /invalid format|unable to validate email/i.test(t), 'El email no tiene un formato válido.'],
  [(t, c) => /rate limit|too many requests|for security purposes/i.test(t) || c === 'over_email_send_rate_limit',
    'Hubo muchos intentos seguidos. Esperá un minuto y probá de nuevo.'],

  // Storage.
  [(t) => /payload too large|exceeded the maximum allowed size|entity too large/i.test(t),
    'El archivo es demasiado grande.'],
];

/**
 * El error dicho para el usuario. `siNo` es el genérico de ESE lugar
 * ("No se pudo generar el Excel"): un genérico con contexto dice al menos qué
 * fue lo que falló.
 */
export function traducirError(error: unknown, siNo: string = ERROR_GENERICO): string {
  const texto = textoDe(error);
  const codigo = codigoDe(error);
  for (const [coincide, mensaje] of CASOS) {
    if (coincide(texto, codigo)) return mensaje;
  }
  return siNo;
}

/**
 * Lo mismo que `traducirError`, pero deja el error CRUDO en la consola. Es lo
 * que permite que soporte vea qué pasó de verdad cuando el usuario sólo vio el
 * genérico. Es la que usan las vistas y los hooks.
 */
export function mensajeDeError(error: unknown, siNo?: string): string {
  console.error(error);
  return traducirError(error, siNo);
}
