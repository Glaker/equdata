import { IconHorse } from '@tabler/icons-react';
import { NAV_ACENTO } from '../navegacion';

interface Props {
  /** Alto y ancho en px. El header usa 30. */
  size?: number;
}

/**
 * Marca de EquData.
 *
 * PLACEHOLDER: hoy es un ícono de tabler hasta que exista el logo real.
 *
 * PARA REEMPLAZARLO cambiar SOLO este archivo — por un `<img src="/logo.svg">`
 * o un `<svg>` inline. Nadie más importa el ícono de la marca, así que el
 * reemplazo no toca ni el header ni ninguna vista.
 *
 * El mismo `IconHorse` se usa en el nav para "Hacienda Activa". Es a
 * propósito y no hay que "arreglarlo": son contextos distintos (marca vs
 * destino) y en cuanto entre el logo real la coincidencia desaparece sola.
 *
 * El dorado sobre el marino del header da 5.3:1, por encima del piso de 4.5.
 * Igual va `aria-hidden`: la marca ya está escrita al lado, y un lector de
 * pantalla no tiene que anunciarla dos veces.
 */
function LogoEquData({ size = 30 }: Props) {
  return (
    <IconHorse
      size={size}
      stroke={1.8}
      color={NAV_ACENTO}
      aria-hidden
      style={{ flexShrink: 0 }}
    />
  );
}

export default LogoEquData;
