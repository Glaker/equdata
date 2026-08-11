import { supabase } from '../supabase';

interface LimiteResultado {
  permitido: boolean;
  limite: number;
  actual: number;
}

/**
 * Límite de establecimientos cuando el usuario todavía no tiene fila en
 * `suscripciones`. Es el mismo default de la columna en la migración 001 —
 * si cambia allá, cambia acá.
 */
const LIMITE_ESTABLECIMIENTOS_DEFAULT = 1;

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

  /**
   * Límite de establecimientos PROPIOS del usuario. A diferencia de
   * `verificarLimite`, acá el dueño es el propio usuario logueado: los campos
   * en los que participa como veterinario o cuidador no cuentan contra su plan
   * (los paga el dueño de cada uno).
   *
   * Si todavía no hay fila en `suscripciones` es porque es el primer
   * establecimiento: no se bloquea, la fila default se crea en el mismo alta
   * (ver `crearEstablecimiento` en useEstablecimientos).
   */
  const verificarLimiteEstablecimientos = async (
    userId: string,
  ): Promise<LimiteResultado> => {
    const [{ data: sus }, { count }] = await Promise.all([
      supabase
        .from('suscripciones')
        .select('limite_establecimientos')
        .eq('user_id', userId)
        .maybeSingle(),
      supabase
        .from('establecimientos')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId),
    ]);

    const actual = count ?? 0;
    if (!sus) {
      return { permitido: true, limite: LIMITE_ESTABLECIMIENTOS_DEFAULT, actual };
    }

    const limite = sus.limite_establecimientos ?? LIMITE_ESTABLECIMIENTOS_DEFAULT;
    return { permitido: actual < limite, limite, actual };
  };

  return { verificarLimite, verificarLimiteEstablecimientos };
}
