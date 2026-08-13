import { supabase } from '../supabase';
import { ESTADOS_INACTIVOS } from '../types';

export interface LimiteResultado {
  permitido: boolean;
  limite: number;
  actual: number;
}

/**
 * Límites cuando el usuario todavía no tiene fila en `suscripciones`. Son los
 * mismos defaults de las columnas en la migración 001 — si cambian allá,
 * cambian acá.
 */
const LIMITE_ESTABLECIMIENTOS_DEFAULT = 1;
const LIMITE_CABALLOS_DEFAULT = 20;

// Lista negada para el count: no se puede llamar a `esCaballoActivo()` dentro
// de una query, así que se arma el filtro desde la misma constante de types.ts
// para no tener dos definiciones de "activo" que puedan separarse.
const FILTRO_INACTIVOS = `(${ESTADOS_INACTIVOS.join(',')})`;

/**
 * Límites del plan del DUEÑO del campo, no del usuario logueado
 * (veterinarios/cuidadores acceden bajo la suscripción del dueño).
 *
 * **`limite_caballos` es POR ESTABLECIMIENTO, no la suma de todos.** Un plan de
 * 3 campos × 50 animales admite 150 en total, pero 50 en cada uno: el que tiene
 * un campo lleno no puede seguir cargando ahí porque le sobre lugar en otro.
 */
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
        .maybeSingle(),
      // Sólo la hacienda activa ocupa cupo: un animal vendido o muerto es
      // historial, y cobrarle al usuario por su historial lo empuja a borrarlo.
      supabase
        .from('caballos')
        .select('*', { count: 'exact', head: true })
        .eq('establecimiento_id', establecimientoId)
        .not('estado', 'in', FILTRO_INACTIVOS),
    ]);

    const limite = sus?.limite_caballos ?? LIMITE_CABALLOS_DEFAULT;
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
