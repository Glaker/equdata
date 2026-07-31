import { notifications } from '@mantine/notifications';
import { supabase } from '../supabase';
import { useSuscripcion } from '../hooks/useSuscripcion';
import CaballoForm from '../components/CaballoForm';
import type { CaballoPayload } from '../types';

interface Props {
  campoId: string;
  onVolver: () => void;
  onCreado: () => void;
}

/**
 * Alta de un animal. Los campos y las validaciones viven en CaballoForm,
 * compartido con la edición desde la ficha; acá queda solo lo propio del
 * alta: verificar el límite del plan e insertar.
 */
function AltaCaballoView({ campoId, onVolver, onCreado }: Props) {
  const { verificarLimite } = useSuscripcion();

  const handleGuardar = async (payload: CaballoPayload): Promise<boolean> => {
    // Solo al crear: editar un animal existente no cambia el total.
    const { permitido, limite } = await verificarLimite(campoId);
    if (!permitido) {
      notifications.show({
        message: `Tu plan permite ${limite} animales. Límite alcanzado.`,
        color: 'orange',
      });
      return false;
    }

    const { error } = await supabase.from('caballos').insert({
      ...payload,
      estado: 'ACTIVO',
      establecimiento_id: campoId,
    });

    if (error) {
      notifications.show({ message: error.message, color: 'red' });
      return false;
    }
    notifications.show({ title: 'Animal registrado', message: '', color: 'verde' });
    onCreado();
    return true;
  };

  return (
    <CaballoForm
      campoId={campoId}
      titulo="Nuevo animal"
      textoBoton="Guardar animal"
      onVolver={onVolver}
      onGuardar={handleGuardar}
    />
  );
}

export default AltaCaballoView;
