import { useCallback, useState } from 'react';
import { notifications } from '@mantine/notifications';
import { supabase } from '../supabase';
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

/**
 * Límites del plan del DUEÑO del campo, no del usuario logueado
 * (administradores, veterinarios y peones acceden bajo la suscripción del dueño).
 *
 * **`limite_caballos` es el TOTAL de la cuenta, la suma de todos los campos del
 * dueño** (migración 022, decisión de Gero del 05/12/2026, que revierte la del
 * 13/08 de contarlo por establecimiento). Los planes se venden por tamaño de
 * hacienda: un Pro de 100 animales y 3 campos admite 100 entre los tres, no
 * 100 en cada uno.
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

  /**
   * Cupo de animales del DUEÑO del campo: su límite y cuántos activos tiene
   * entre TODOS sus campos (migración 022). Lo cuenta la RPC `cupo_caballos` y
   * no una query del cliente: un veterinario invitado a uno solo de los campos
   * no ve los otros por RLS, y contando desde acá le daría un total más bajo
   * que el real.
   *
   * Si la consulta falla NO se bloquea: dejar a alguien sin poder cargar un
   * animal por un problema nuestro de lectura es peor que dejarle uno de más
   * (mismo criterio que `verificarLimiteEstablecimientos`).
   */
  const verificarLimite = async (establecimientoId: string): Promise<LimiteResultado> => {
    const { data, error } = await supabase
      .rpc('cupo_caballos', { p_establecimiento_id: establecimientoId })
      .single<{ limite: number; actual: number }>();

    if (error || !data) {
      console.error('[verificarLimite]', error);
      return { permitido: true, limite: LIMITE_CABALLOS_DEFAULT, actual: 0 };
    }
    return { permitido: data.actual < data.limite, limite: data.limite, actual: data.actual };
  };

  /**
   * Límite de establecimientos PROPIOS del usuario. A diferencia de
   * `verificarLimite`, acá el dueño es el propio usuario logueado: los campos
   * en los que participa como miembro (administrador, veterinario o peón) no cuentan contra su plan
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
