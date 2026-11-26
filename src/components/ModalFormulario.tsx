import { Modal } from '@mantine/core';
import type { ModalProps } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';

interface Props extends ModalProps {
  /**
   * ¿Hay algo escrito? Mientras lo haya, tocar AFUERA no cierra la ventana.
   * Por defecto se asume que sí: perder medio formulario por rozar el fondo es
   * peor que tener que tocar la X de una ventana vacía. La X y Escape cierran
   * siempre.
   */
  sucio?: boolean;
}

/**
 * La ventana de un FORMULARIO (cargar, editar, registrar). Dos reglas que
 * RodeoControl ya aplica en todos los suyos y acá se repetían a mano —o no se
 * aplicaban—:
 *
 * - **En el celular va a pantalla completa** (`48em`, el corte del AppShell).
 *   Centrada, en 360px queda una caja chica con el teclado tapando la mitad,
 *   y el botón de guardar fuera de la vista.
 * - **No se cierra tocando afuera si hay algo escrito** (`sucio`).
 *
 * Las CONFIRMACIONES ("¿Borrar…?") siguen con `Modal` común: son dos botones,
 * a pantalla completa quedan perdidas en el medio de la nada.
 */
export default function ModalFormulario({ sucio = true, children, ...props }: Props) {
  const enCelular = useMediaQuery('(max-width: 48em)', false, { getInitialValueInEffect: false }) ?? false;
  return (
    <Modal fullScreen={enCelular} closeOnClickOutside={!sucio} {...props}>
      {children}
    </Modal>
  );
}
