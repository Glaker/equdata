import { useState } from 'react';
import { IconHorse } from '@tabler/icons-react';
import { NAV_ACENTO } from '../navegacion';

interface Props {
  /**
   * Alto y ancho en px. El header usa 44: es el máximo que entra en sus 64px
   * de alto dejando aire arriba y abajo, así que agrandarlo más obliga a subir
   * la altura del header. El login no usa este prop para el tamaño final —lo
   * gobierna `login.module.css`, que necesita cambiarlo por breakpoint.
   */
  size?: number;
  /**
   * `true` cuando el logo va sobre el marino (header, panel del login).
   * Ver abajo por qué cambia el color y no sólo el fondo.
   */
  sobreOscuro?: boolean;
}

/**
 * Ruta del logo real.
 *
 * Vive en `public/`, no en `src/assets/`, a propósito: desde `public` se sirve
 * tal cual en la raíz y NO pasa por el bundler, así que si el archivo todavía
 * no está el build sigue compilando. Importándolo, un archivo faltante rompe
 * `npm run build` entero.
 */
const RUTA_LOGO = '/logo-cabaldata.png';

/**
 * Pasa el PNG a blanco puro, conservando la transparencia.
 *
 * NO ES DECORACIÓN: el logo es turquesa oscuro (~#1D5C6B) y el header es
 * marino `#2C3E50`. Eso da **1.4:1** — el caballo se pierde adentro del fondo.
 * En blanco da 10.8:1.
 *
 * `brightness(0)` lleva todo píxel opaco a negro (descarta el color de
 * origen), e `invert(1)` lo sube a blanco. El canal alfa no se toca, así que
 * el fondo transparente sigue transparente y no aparece un cuadrado.
 *
 * Se eligió blanco y no el dorado de la marca por dos razones: el dorado da
 * 5.3:1 contra 10.8:1, y el nombre "CabalData" que va al lado ya se dibuja en
 * blanco — el logo dorado y el texto blanco se leían como dos piezas sueltas.
 * El dorado sigue siendo el filo y la separadora, que es su lugar.
 */
const A_BLANCO = 'brightness(0) invert(1)';

/**
 * Marca de CabalData: cabeza de caballo sobre una flecha ascendente.
 *
 * PARA CAMBIARLO se reemplaza `public/logo-cabaldata.png` — este archivo no se
 * toca. Nadie más importa el ícono de la marca, así que el reemplazo no llega
 * ni al header ni a ninguna vista.
 *
 * El `IconHorse` queda SÓLO como respaldo por si la imagen no carga (404, red
 * caída a campo): sin él, el header muestra el ícono roto del navegador justo
 * arriba a la izquierda, que se lee como "la app se rompió".
 *
 * Va `aria-hidden` y con `alt=""`: la marca ya está escrita al lado, y un
 * lector de pantalla no tiene que anunciarla dos veces.
 */
function LogoCabalData({ size = 30, sobreOscuro = false }: Props) {
  const [fallo, setFallo] = useState(false);

  if (fallo) {
    return (
      <IconHorse
        size={size}
        stroke={1.8}
        // Sobre blanco el dorado da 2.0:1 y no se ve; ahí va el marino.
        color={sobreOscuro ? NAV_ACENTO : '#2C3E50'}
        aria-hidden
        style={{ flexShrink: 0 }}
      />
    );
  }

  return (
    <img
      src={RUTA_LOGO}
      alt=""
      aria-hidden
      width={size}
      height={size}
      onError={() => setFallo(true)}
      style={{
        flexShrink: 0,
        display: 'block',
        objectFit: 'contain',
        filter: sobreOscuro ? A_BLANCO : undefined,
      }}
    />
  );
}

export default LogoCabalData;
