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

export const EMAIL_SOPORTE = 'rodeocontrol.app@gmail.com';

/** Link de WhatsApp al soporte con el mensaje ya escrito. */
export const linkWhatsApp = (mensaje: string) =>
  `https://wa.me/${WHATSAPP_SOPORTE}?text=${encodeURIComponent(mensaje)}`;
