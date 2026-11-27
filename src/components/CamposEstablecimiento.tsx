import { TextInput } from '@mantine/core';
import { DIGITOS_RENSPA, formatearRenspa } from '../formato';
import { sinError } from '../validaciones';
import type { ErroresCampo } from '../validaciones';

/** Lo que se tipea de un establecimiento. Strings crudos: el recorte y el
 *  paso a NULL de los vacíos lo hace `esquemaEstablecimiento`. */
export interface FormEstablecimiento {
  nombre: string;
  renspa: string;
}

interface Props {
  valores: FormEstablecimiento;
  setValores: (f: (prev: FormEstablecimiento) => FormEstablecimiento) => void;
  errores: ErroresCampo;
  setErrores: (f: (prev: ErroresCampo) => ErroresCampo) => void;
  /** `lg` en la bienvenida, igual que el login: es la primera pantalla. */
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Los dos campos de un establecimiento, compartidos por el alta del
 * onboarding (`CrearEstablecimientoView`) y el alta/edición de
 * "Mis Establecimientos". Mismo criterio que CaballoForm: un solo lugar donde
 * dice qué se pide y cómo se llama cada cosa.
 *
 * `imagen_mapa_url` NO va acá: depende de tener Storage configurado y se carga
 * por otro flujo.
 */
function CamposEstablecimiento({ valores, setValores, errores, setErrores, size }: Props) {
  return (
    <>
      <TextInput
        size={size}
        label="Nombre del campo"
        placeholder="Haras El Ombú"
        value={valores.nombre}
        onChange={(e) => {
          const nombre = e.currentTarget.value;
          setValores((prev) => ({ ...prev, nombre }));
          setErrores((prev) => sinError(prev, 'nombre'));
        }}
        required
        error={errores.nombre}
      />
      {/* Los puntos y la barra los pone `formatearRenspa()` a medida que se
          tipea: son trece dígitos con cuatro separadores en posiciones fijas y
          ponerlos a mano es donde se cuela el error que después nadie encuentra
          —un punto de más, la barra donde va un punto— en el número con el que
          el campo está inscripto en SENASA.

          El formato vive en `formato.ts` y no acá porque es del DATO y no de
          esta pantalla: el día que el RENSPA se muestre en otro lado tiene que
          verse igual. `inputMode="numeric"` levanta el teclado numérico del
          celular, que es donde más se equivoca. */}
      <TextInput
        size={size}
        label="RENSPA"
        placeholder="01.118.0.01327/00"
        description="Opcional — podés completarlo después. Los puntos y la barra se ponen solos."
        inputMode="numeric"
        // Trece dígitos más los cuatro separadores. El formateo ya corta, pero
        // el tope también frena un pegado largo antes de que entre.
        maxLength={DIGITOS_RENSPA + 4}
        value={valores.renspa}
        onChange={(e) => {
          const renspa = formatearRenspa(e.currentTarget.value);
          setValores((prev) => ({ ...prev, renspa }));
          setErrores((prev) => sinError(prev, 'renspa'));
        }}
        error={errores.renspa}
      />
    </>
  );
}

export default CamposEstablecimiento;
