import { mensajeDeError } from '../errores';
import { useState } from 'react';
import { notifications } from '@mantine/notifications';
import { supabase } from '../supabase';
import type { Establecimiento, RolCampo } from '../types';
import { MOTIVOS_CODIGO_CAMPO } from '../codigoCampo';
import type { MotivoCodigoCampo } from '../codigoCampo';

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

/** Lo que contesta entrar con el código del campo. */
export type ResultadoEntrarConCodigo =
  | { estado: 'ok'; campoId: string; rol: RolCampo; nombre: string }
  | { estado: 'rechazado'; motivo: MotivoCodigoCampo }
  /** Sin señal o una respuesta que no se entiende: el detalle va a la consola. */
  | { estado: 'error' };

// Estado global del campo activo y el rol del usuario en cada campo.
export function useEstablecimientos() {
  const [establecimientos, setEstablecimientos] = useState<Establecimiento[]>([]);
  const [rolesPorCampo, setRolesPorCampo] = useState<Record<string, RolCampo>>({});
  const [campoId, setCampoId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const rolActual: RolCampo | null =
    campoId != null ? (rolesPorCampo[campoId] ?? null) : null;

  /**
   * Trae los campos propios y aquellos donde el usuario es miembro, con su rol
   * en cada uno.
   *
   * Dos consultas en paralelo y una tercera con `.in()`, como en RodeoControl.
   * NO con la consulta anidada `campo_miembros.select('rol, establecimientos(*)')`:
   * allá está documentado que falla en silencio por RLS/PostgREST, y un campo
   * ajeno que no llega se lee como "me sacaron del equipo".
   *
   * `preferido`: el campo que tiene que quedar activo si existe (el que se
   * acaba de sumar con un código). Sin él se conserva el actual.
   */
  const loadEstablecimientos = async (userId: string, preferido?: string): Promise<void> => {
    setLoading(true);

    const [propiosRes, membresiasRes] = await Promise.all([
      supabase
        .from('establecimientos')
        .select('*')
        .eq('user_id', userId),
      supabase
        .from('campo_miembros')
        .select('establecimiento_id, rol')
        .eq('user_id', userId),
    ]);
    const propios = (propiosRes.data as Establecimiento[] | null) ?? [];
    const membresias = (membresiasRes.data as { establecimiento_id: string; rol: RolCampo }[] | null) ?? [];

    let ajenos: Establecimiento[] = [];
    if (membresias.length > 0) {
      const { data } = await supabase
        .from('establecimientos')
        .select('*')
        .in('id', membresias.map((m) => m.establecimiento_id));
      ajenos = (data as Establecimiento[] | null) ?? [];
    }

    const lista: Establecimiento[] = [...propios, ...ajenos];

    const mapa: Record<string, RolCampo> = {};
    for (const e of propios) mapa[e.id] = 'DUENO';
    for (const m of membresias) {
      if (!mapa[m.establecimiento_id]) mapa[m.establecimiento_id] = m.rol;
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
      if (preferido && lista.some((e) => e.id === preferido)) return preferido;
      if (actual && lista.some((e) => e.id === actual)) return actual;
      return lista[0]?.id ?? null;
    });
    setLoading(false);
  };

  /**
   * Entra a un campo ajeno con el código de 6 números (migración 023).
   *
   * Lo que decide si entra es `entrar_con_codigo_campo` en la base (tope de
   * intentos incluido); acá se traduce la respuesta. Si entró, se recargan
   * los campos y el nuevo queda ACTIVO, y recién entonces se devuelve: con la
   * lista todavía vacía, quien viene de la bienvenida volvería a verla.
   */
  const entrarConCodigo = async (
    userId: string,
    codigo: string,
  ): Promise<ResultadoEntrarConCodigo> => {
    const { data, error } = await supabase.rpc('entrar_con_codigo_campo', { p_codigo: codigo });
    if (error) {
      console.error('[entrarConCodigo]', error);
      return { estado: 'error' };
    }
    const r = data as { ok?: boolean; rol?: RolCampo; establecimiento_id?: string; motivo?: string } | null;
    if (r?.ok && r.establecimiento_id && r.rol) {
      // El nombre se lee ANTES de recargar: la recarga desmonta la pantalla
      // que lo pidió, y el aviso de bienvenida al campo lo necesita.
      const { data: est } = await supabase
        .from('establecimientos')
        .select('nombre')
        .eq('id', r.establecimiento_id)
        .maybeSingle();
      await loadEstablecimientos(userId, r.establecimiento_id);
      return { estado: 'ok', campoId: r.establecimiento_id, rol: r.rol, nombre: est?.nombre ?? '' };
    }
    if (r?.motivo && (MOTIVOS_CODIGO_CAMPO as readonly string[]).includes(r.motivo)) {
      return { estado: 'rechazado', motivo: r.motivo as MotivoCodigoCampo };
    }
    console.error('[entrarConCodigo]', r);
    return { estado: 'error' };
  };

  /**
   * Alta de un establecimiento. Es la única implementación del alta —la usan
   * tanto el onboarding (primer campo) como "Mis Establecimientos".
   *
   * **Ya no crea la fila de `suscripciones`.** Antes la insertaba desde acá si
   * faltaba; desde la migración 007 la crea un trigger sobre `auth.users` al
   * registrarse y la tabla quedó sin policy de INSERT, así que este cliente no
   * podría escribirla aunque quisiera. Ese cambio es lo que impide que un
   * usuario se fabrique una suscripción con los límites que se le antojen.
   */
  const crearEstablecimiento = async (
    userId: string,
    datos: DatosEstablecimiento,
  ): Promise<boolean> => {
    const { error } = await supabase
      .from('establecimientos')
      .insert({ nombre: datos.nombre, renspa: datos.renspa, user_id: userId });

    if (error) {
      notifications.show({ title: 'Error', message: mensajeDeError(error), color: 'red' });
      return false;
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
      notifications.show({ title: 'Error', message: mensajeDeError(error), color: 'red' });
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
      notifications.show({ title: 'Error', message: mensajeDeError(conError.error), color: 'red' });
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
      notifications.show({ title: 'Error', message: mensajeDeError(error), color: 'red' });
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
    entrarConCodigo,
    crearEstablecimiento,
    updateEstablecimiento,
    contarDependencias,
    eliminarEstablecimiento,
    loading,
  };
}
