/**
 * El CÓDIGO DEL CAMPO — PURO (migración 023, portado de RodeoControl).
 *
 * Seis números que el dueño o un administrador saca en Equipo y le dicta a
 * quien se suma. Acá NO se decide nada de quién entra: el código lo sortea la
 * base (`generar_codigo_campo`) y lo valida la base (`entrar_con_codigo_campo`,
 * con el tope de intentos). Este módulo sólo lee lo tipeado, lo muestra como
 * se dicta, arma el mensaje para mandar y dice en palabras por qué no entró.
 *
 * En CabalData no hay link de invitación, a diferencia de RodeoControl
 * (decisión de Gero, 05/12/2026): el código es la única puerta.
 */
import { LABEL_ROL, soloDigitos } from './formato';
import type { RolCampo } from './types';

export const DIGITOS_CODIGO_CAMPO = 6;

/** Cuánto dura un código, en horas. Espejo de `generar_codigo_campo`. */
export const HORAS_CODIGO_CAMPO = 48;

/** Lo tipeado o pegado → sólo los dígitos, hasta 6. Acepta espacios, guiones y puntos. */
export const digitosCodigoCampo = (texto: string): string =>
  soloDigitos(texto).slice(0, DIGITOS_CODIGO_CAMPO);

/**
 * "482913" → "482 913", de a tres, como se dicta por teléfono.
 *
 * Mismo criterio que `formatearRenspa()`: se arma SIEMPRE desde los dígitos, y
 * el espacio aparece recién con el cuarto número. Puesto apenas se completa el
 * tercero ("482 "), el backspace borraría el espacio y el campo lo volvería a
 * poner en el acto, con el cursor trabado.
 */
export function formatearCodigoCampo(texto: string): string {
  const d = digitosCodigoCampo(texto);
  return d.length > 3 ? `${d.slice(0, 3)} ${d.slice(3)}` : d;
}

/** Ya tiene los 6 números (habilita "Entrar"). */
export const codigoCampoCompleto = (texto: string): boolean =>
  digitosCodigoCampo(texto).length === DIGITOS_CODIGO_CAMPO;

/**
 * El mensaje que se manda con el código. Sin número de teléfono: se elige a
 * quién en WhatsApp. Lleva el rol para que quien lo recibe sepa con qué mano
 * entra, y el vencimiento para que no lo guarde para la semana que viene.
 */
export function mensajeCodigoCampo(
  nombreCampo: string,
  codigo: string,
  rol: RolCampo,
  origen: string,
): string {
  const campo = nombreCampo.trim() ? `"${nombreCampo.trim()}"` : 'mi campo';
  return `Para entrar a ${campo} en CabalData como ${LABEL_ROL[rol]}: creá tu cuenta en ${origen} `
    + `(o entrá con la tuya) y poné este código del campo: ${formatearCodigoCampo(codigo)}. `
    + `Vence en ${HORAS_CODIGO_CAMPO} horas y sirve para una sola persona.`;
}

export const linkWhatsAppCodigoCampo = (
  nombreCampo: string, codigo: string, rol: RolCampo, origen: string,
): string =>
  `https://wa.me/?text=${encodeURIComponent(mensajeCodigoCampo(nombreCampo, codigo, rol, origen))}`;

/**
 * Fecha y hora de vencimiento para mostrar ("05/12 01:17"). El código dura 48
 * horas, así que la hora importa. Va en la hora de Argentina sea cual sea el
 * aparato, como `hoy_argentina()` en la base.
 */
export function venceCodigoCampo(expira: string): string {
  /* Por partes y no `toLocaleString`: el ICU de `es-AR` escribe "5/12" aunque
     se pida el día con dos cifras, y el separador entre fecha y hora cambia
     entre navegadores. */
  const partes = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Argentina/Buenos_Aires',
    day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(expira));
  const p = (t: Intl.DateTimeFormatPartTypes) => partes.find((x) => x.type === t)?.value ?? '';
  return `${p('day')}/${p('month')} ${p('hour')}:${p('minute')}`;
}

/** Por qué la base no dejó entrar. Los mismos de `entrar_con_codigo_campo`. */
export type MotivoCodigoCampo =
  | 'formato'
  | 'demasiados_intentos'
  | 'codigo_invalido'
  | 'ya_miembro'
  | 'es_dueno'
  | 'no_autenticado';

export const MOTIVOS_CODIGO_CAMPO: readonly MotivoCodigoCampo[] = [
  'formato', 'demasiados_intentos', 'codigo_invalido', 'ya_miembro', 'es_dueno', 'no_autenticado',
];

/**
 * El cartel de cada rechazo, en palabras del campo. Nunca el texto de la base.
 *
 * `dentroDeLaApp`: se entra desde Mis Establecimientos (ya tiene campos y el
 * selector a mano), no desde la bienvenida. Cambia qué hacer cuando ya está en
 * ese campo o es suyo.
 */
export function textoRechazoCodigo(
  motivo: MotivoCodigoCampo | 'error',
  dentroDeLaApp = false,
): { titulo: string; texto: string } {
  switch (motivo) {
    case 'codigo_invalido':
      return {
        titulo: 'Ese código no anda',
        texto: 'Revisá los números o pedile uno nuevo a quien te invitó: duran 48 horas y sirven para una sola persona.',
      };
    case 'demasiados_intentos':
      return {
        titulo: 'Probaste muchas veces',
        texto: 'Esperá una hora y probá de nuevo. Si no anda, pedile un código nuevo a quien te invitó.',
      };
    case 'formato':
      return { titulo: 'Faltan números', texto: 'El código del campo tiene 6 números.' };
    case 'ya_miembro':
      return {
        titulo: 'Ya estás en ese campo',
        texto: dentroDeLaApp
          ? 'Ya sos parte del equipo de ese campo: lo elegís en el selector de establecimiento.'
          : 'Ya sos parte del equipo de ese campo. Cerrá la app y volvé a entrar.',
      };
    case 'es_dueno':
      return {
        titulo: 'Ese campo es tuyo',
        texto: dentroDeLaApp
          ? 'Ese código es de un campo del que sos el dueño: ya está en tu lista.'
          : 'Ese código es de un campo del que sos el dueño. Cerrá la app y volvé a entrar.',
      };
    case 'no_autenticado':
      return { titulo: 'Se cerró tu sesión', texto: 'Volvé a entrar con tu cuenta y probá de nuevo.' };
    default:
      return { titulo: 'No se pudo entrar', texto: 'Revisá que tengas internet y probá de nuevo.' };
  }
}

/** El aviso de que entró: el campo y con qué rol, para que sepa qué va a ver. */
export const textoEntroAlCampo = (nombreCampo: string, rol: RolCampo): string =>
  `¡Ya sos parte de ${nombreCampo.trim() || 'el campo'}! Entraste como ${LABEL_ROL[rol]}.`;
