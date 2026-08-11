import { TextInput } from '@mantine/core';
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
function CamposEstablecimiento({ valores, setValores, errores, setErrores }: Props) {
  return (
    <>
      <TextInput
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
      <TextInput
        label="RENSPA"
        placeholder="11.222.3.33333/44"
        description="Opcional — podés completarlo después."
        value={valores.renspa}
        onChange={(e) => {
          const renspa = e.currentTarget.value;
          setValores((prev) => ({ ...prev, renspa }));
          setErrores((prev) => sinError(prev, 'renspa'));
        }}
        error={errores.renspa}
      />
    </>
  );
}

export default CamposEstablecimiento;
