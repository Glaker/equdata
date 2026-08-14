import { useState } from 'react';
import { notifications } from '@mantine/notifications';
import { supabase } from '../supabase';
import type { Establecimiento, RolCampo } from '../types';

/** Datos editables de un establecimiento. NO incluye `imagen_mapa_url`:
 *  ese campo depende de Storage y se carga por otro flujo. */
export interface DatosEstablecimiento {
  nombre: string;
  renspa: string | null;
}

/**
 * Cuánto cuelga de un establecimiento. Derivado (no persistido), por eso vive
 * acá y no en types.ts. Lo consume el modal de borrado para decir exactamente
 * qué se pierde antes de pedir la confirmación.
 */
export interface DependenciasCampo {
  caballos: number;
  eventos: number;
  movimientos: number;
  potreros: number;
  tareas: number;
}

// Estado global del campo activo y el rol del usuario en cada campo.
export function useEstablecimientos() {
  const [establecimientos, setEstablecimientos] = useState<Establecimiento[]>([]);
  const [rolesPorCampo, setRolesPorCampo] = useState<Record<string, RolCampo>>({});
  const [campoId, setCampoId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const rolActual: RolCampo | null =
    campoId != null ? (rolesPorCampo[campoId] ?? null) : null;

  const loadEstablecimientos = async (userId: string): Promise<void> => {
    setLoading(true);

    const [{ data: propios }, { data: membresias }] = await Promise.all([
      supabase
        .from('establecimientos')
        .select('*')
        .eq('user_id', userId),
      supabase
        .from('campo_miembros')
        .select('rol, establecimientos(*)')
        .eq('user_id', userId),
    ]);

    const lista: Establecimiento[] = [
      ...(propios ?? []),
      ...((membresias ?? []).map((m) => m.establecimientos as unknown as Establecimiento)),
    ];

    const mapa: Record<string, RolCampo> = {};
    for (const e of propios ?? []) mapa[e.id] = 'DUENO';
    for (const m of membresias ?? []) {
      const est = m.establecimientos as unknown as Establecimiento;
      if (est?.id) mapa[est.id] = m.rol as RolCampo;
    }

    setEstablecimientos(lista);
    setRolesPorCampo(mapa);
    // Siempre queda uno elegido. Se conserva el actual mientras siga
    // existiendo —después de borrar un campo, `campoId` no puede quedar
    // apuntando a algo que no está más— y si no, entra el primero de la lista.
    //
    // Antes, con más de un establecimiento y ninguno elegido, esto devolvía
    // null y la app abría en "Seleccioná un campo": una pantalla vacía como
    // primera impresión, cuando la respuesta obvia era mostrar el primero.
    setCampoId((actual) => {
      if (actual && lista.some((e) => e.id === actual)) return actual;
      return lista[0]?.id ?? null;
    });
    setLoading(false);
  };

  /**
   * Alta de un establecimiento. Es la única implementación del alta —la usan
   * tanto el onboarding (primer campo) como "Mis Establecimientos".
   *
   * El alta crea también la fila de `suscripciones` del usuario si todavía no
   * tiene una (es lo que hacía el onboarding). Se inserta SÓLO si falta: la
   * tabla no tiene UNIQUE por user_id, así que insertarla en cada alta dejaría
   * dos filas y `verificarLimite` —que usa `.single()`— empezaría a fallar.
   * Es best-effort: si falla, el campo ya quedó creado y no se bloquea al
   * usuario por esto.
   */
  const crearEstablecimiento = async (
    userId: string,
    datos: DatosEstablecimiento,
  ): Promise<boolean> => {
    const { error } = await supabase
      .from('establecimientos')
      .insert({ nombre: datos.nombre, renspa: datos.renspa, user_id: userId });

    if (error) {
      notifications.show({ title: 'Error', message: error.message, color: 'red' });
      return false;
    }

    const { count, error: errorConsulta } = await supabase
      .from('suscripciones')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId);

    if (!errorConsulta && (count ?? 0) === 0) {
      const { error: errorSuscripcion } = await supabase
        .from('suscripciones')
        .insert({ user_id: userId });
      if (errorSuscripcion) console.warn(errorSuscripcion);
    }

    return true;
  };

  /** Edición de nombre y RENSPA. RLS ya limita el UPDATE al dueño. */
  const updateEstablecimiento = async (
    id: string,
    datos: DatosEstablecimiento,
  ): Promise<boolean> => {
    const { error } = await supabase
      .from('establecimientos')
      .update({ nombre: datos.nombre, renspa: datos.renspa })
      .eq('id', id);

    if (error) {
      notifications.show({ title: 'Error', message: error.message, color: 'red' });
      return false;
    }
    return true;
  };

  /** Cuánto se pierde si se borra este campo. Cuenta TODAS las filas, también
   *  los animales dados de baja: el borrado se los lleva igual. */
  const contarDependencias = async (
    establecimientoId: string,
  ): Promise<DependenciasCampo | null> => {
    const tablas = ['caballos', 'eventos', 'caja', 'potreros', 'agenda'] as const;

    const resultados = await Promise.all(
      tablas.map((tabla) =>
        supabase
          .from(tabla)
          .select('*', { count: 'exact', head: true })
          .eq('establecimiento_id', establecimientoId),
      ),
    );

    const conError = resultados.find((r) => r.error);
    if (conError?.error) {
      notifications.show({ title: 'Error', message: conError.error.message, color: 'red' });
      return null;
    }

    const [caballos, eventos, movimientos, potreros, tareas] =
      resultados.map((r) => r.count ?? 0);
    return { caballos, eventos, movimientos, potreros, tareas };
  };

  /**
   * Borrado definitivo. Va SIEMPRE por la función SQL `eliminar_establecimiento`
   * (migración 006) y nunca por un `.delete()` desde el cliente: la función
   * verifica del lado del servidor que quien llama sea el dueño y arrastra en
   * una sola transacción todo lo que cuelga del campo.
   */
  const eliminarEstablecimiento = async (id: string): Promise<boolean> => {
    const { data, error } = await supabase.rpc('eliminar_establecimiento', {
      p_establecimiento_id: id,
    });

    if (error) {
      notifications.show({ title: 'Error', message: error.message, color: 'red' });
      return false;
    }

    const respuesta = data as { ok: boolean; error?: string } | null;
    if (!respuesta?.ok) {
      notifications.show({
        title: 'No se pudo eliminar',
        message: respuesta?.error ?? 'Error desconocido.',
        color: 'red',
      });
      return false;
    }
    return true;
  };

  return {
    establecimientos,
    rolesPorCampo,
    rolActual,
    campoId,
    setCampoId,
    loadEstablecimientos,
    crearEstablecimiento,
    updateEstablecimiento,
    contarDependencias,
    eliminarEstablecimiento,
    loading,
  };
}
