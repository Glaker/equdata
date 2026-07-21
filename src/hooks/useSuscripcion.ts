import { supabase } from '../supabase';

interface LimiteResultado {
  permitido: boolean;
  limite: number;
  actual: number;
}

// Verifica el límite de caballos del plan del DUEÑO del campo, no del
// usuario logueado (veterinarios/cuidadores acceden bajo su suscripción).
export function useSuscripcion() {
  const verificarLimite = async (establecimientoId: string): Promise<LimiteResultado> => {
    const { data: campo } = await supabase
      .from('establecimientos')
      .select('user_id')
      .eq('id', establecimientoId)
      .single();

    const [{ data: sus }, { count }] = await Promise.all([
      supabase
        .from('suscripciones')
        .select('limite_caballos')
        .eq('user_id', campo?.user_id ?? '')
        .single(),
      supabase
        .from('caballos')
        .select('*', { count: 'exact', head: true })
        .eq('establecimiento_id', establecimientoId)
        .not('estado', 'eq', 'ELIMINADO'),
    ]);

    const limite = sus?.limite_caballos ?? 10;
    const actual = count ?? 0;
    return { permitido: actual < limite, limite, actual };
  };

  return { verificarLimite };
}
