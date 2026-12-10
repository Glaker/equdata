/* Datos de cobro de CabalData.
 *
 * Viven acá y no adentro de un componente porque el CBU se muestra en más de un
 * lugar en cuanto exista el modal de solicitud de pago (la card "Datos para
 * transferir" de Mi Plan y el paso de transferencia del modal). Duplicar la
 * cadena es exactamente cómo se termina con un CBU viejo en una de las dos
 * pantallas y una transferencia perdida.
 *
 * SON LOS MISMOS DE RODEOCONTROL, por decisión de Gero (14/08/2026): es la misma
 * cuenta la que cobra. Si algún día CabalData factura por separado, se cambian acá
 * y en ningún otro lado. */

export const CBU_COBRO = '0000003100012241790004';
export const ALIAS_COBRO = 'Rodeocontrol';

/** Número de soporte en formato wa.me (sin +, sin espacios, sin guiones). */
export const WHATSAPP_SOPORTE = '5492345416162';

/** Casilla propia de CabalData desde el 10/12/2026 (antes era la de RodeoControl).
 *  La landing la repite a mano: si cambia, cambiar también public/inicio/index.html. */
export const EMAIL_SOPORTE = 'cabaldata.app@gmail.com';

/** Link `mailto:` al soporte con asunto y mensaje ya escritos. */
export const linkMailSoporte = (asunto: string, mensaje: string) =>
  `mailto:${EMAIL_SOPORTE}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(mensaje)}`;

/** Link de WhatsApp al soporte con el mensaje ya escrito. */
export const linkWhatsApp = (mensaje: string) =>
  `https://wa.me/${WHATSAPP_SOPORTE}?text=${encodeURIComponent(mensaje)}`;
