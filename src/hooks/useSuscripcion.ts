import { useCallback, useState } from 'react';
import { notifications } from '@mantine/notifications';
import { supabase } from '../supabase';
import { ESTADOS_INACTIVOS } from '../types';
import type { Plan, Suscripcion } from '../types';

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
  /** Suscripción del dueño del campo activo. `null` mientras no se cargó. */
  const [suscripcion, setSuscripcion] = useState<Suscripcion | null>(null);
  /** Catálogo de planes vendibles. Vacío mientras no haya planes definidos. */
  const [planes, setPlanes] = useState<Plan[]>([]);
  const [cargandoSuscripcion, setCargandoSuscripcion] = useState(true);

  /**
   * Trae la suscripción del DUEÑO del establecimiento, no la del usuario
   * logueado. Es lo que hace que un veterinario invitado a un campo al día
   * trabaje normalmente aunque su propio campo esté vencido, y al revés.
   *
   * `maybeSingle()` y no `single()`: con `single()`, cero filas devuelve el
   * mismo `PGRST116` que devolverían filas duplicadas, así que las dos
   * situaciones quedan indistinguibles. Desde la migración 007 hay
   * `UNIQUE(user_id)` y un trigger que crea la fila al registrarse, así que no
   * tener ninguna significa que algo se borró — y se avisa, no se tapa.
   */
  const cargarSuscripcion = useCallback(async (ownerUserId: string | null) => {
    if (!ownerUserId) {
      setSuscripcion(null);
      setCargandoSuscripcion(false);
      return;
    }
    setCargandoSuscripcion(true);

    const { data, error } = await supabase
      .from('suscripciones')
      .select('*')
      .eq('user_id', ownerUserId)
      .maybeSingle();

    if (data) {
      setSuscripcion(data as Suscripcion);
      setCargandoSuscripcion(false);
      return;
    }

    console.error('[cargarSuscripcion]', error ?? `sin fila para ${ownerUserId}`);
    notifications.show({
      title: 'No pudimos leer el plan de este campo',
      message:
        'Estás viendo los límites mínimos por precaución. Si tu plan es otro, avisanos antes de cargar datos.',
      color: 'red',
      autoClose: false,
    });

    /**
     * El fallback NO es `null` y eso es a propósito. Los candados de límite
     * tienen la forma `if (suscripcion && ...)`: con `null` se desactivarían y
     * se podría cargar sin tope. Este default es más restrictivo que cualquier
     * plan pago, nunca menos — y va sin fecha de vencimiento para no bloquearle
     * el campo a alguien por un error de lectura nuestro.
     */
    setSuscripcion({
      id: '',
      user_id: ownerUserId,
      plan_nombre: 'PRUEBA',
      estado: 'ACTIVO',
      fecha_vencimiento: null,
      limite_caballos: LIMITE_CABALLOS_DEFAULT,
      limite_establecimientos: LIMITE_ESTABLECIMIENTOS_DEFAULT,
    });
    setCargandoSuscripcion(false);
  }, []);

  /**
   * Catálogo de planes. No depende del campo activo: se trae una vez por
   * sesión, no dentro del efecto de `campoId`.
   *
   * Si falla, queda vacío y la vista muestra su propio aviso. **No inventar
   * precios de reemplazo**: un precio viejo hace que el usuario transfiera un
   * monto equivocado, que es peor que no mostrar nada.
   */
  const cargarPlanes = useCallback(async () => {
    const { data, error } = await supabase
      .from('planes')
      .select('*')
      .order('orden');

    if (error) {
      console.error('[cargarPlanes]', error);
      return;
    }
    setPlanes((data ?? []) as Plan[]);
  }, []);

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
   * Desde la migración 007 la fila de `suscripciones` la crea un trigger al
   * registrarse, así que siempre existe. Si aun así no aparece, no se bloquea:
   * dejar a alguien sin poder crear su primer campo por un problema nuestro de
   * lectura es peor que permitirle uno de más.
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

  return {
    suscripcion,
    planes,
    cargandoSuscripcion,
    cargarSuscripcion,
    cargarPlanes,
    verificarLimite,
    verificarLimiteEstablecimientos,
  };
}
