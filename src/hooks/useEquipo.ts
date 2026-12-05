import { useCallback, useState } from 'react';
import { notifications } from '@mantine/notifications';
import { supabase } from '../supabase';
import { mensajeDeError } from '../errores';
import type { InvitacionCampo, MiembroCampo, RolMiembro } from '../types';

/** Lo que devuelve sacar un código: el código, o por qué no salió. */
export type ResultadoGenerarCodigo =
  | { estado: 'ok'; codigo: string; expira: string }
  /** El campo ya tiene 20 códigos sin usar: hay que anular alguno. */
  | { estado: 'demasiados' }
  | { estado: 'error' };

/**
 * El equipo del campo activo: quiénes trabajan, los códigos sin usar y las
 * acciones de un admin (sacar código, anularlo, cambiar un apodo, sacar a
 * alguien). Portado de `useEquipo` de RodeoControl, sin el link.
 *
 * Lo que decide quién entra y quién puede hacer qué vive en la BASE
 * (migración 023): `obtener_miembros_campo` no le devuelve nada a quien no es
 * admin, y `generar_codigo_campo` lo rechaza. Acá sólo se llama y se avisa.
 *
 * Las acciones devuelven si anduvieron: la ventana que las llamó se cierra
 * sólo si se guardó. Un "sacar del equipo" que la RLS rechaza con 0 filas
 * cuenta como fallar — la pantalla no puede decir "listo" sin haberlo hecho.
 */
export function useEquipo() {
  const [miembros, setMiembros] = useState<MiembroCampo[]>([]);
  const [invitaciones, setInvitaciones] = useState<InvitacionCampo[]>([]);
  /* `loading` es SÓLO la primera carga: arranca en true y no vuelve a
     prenderse. Las recargas de después de una acción (sacar un código,
     anularlo, sacar a alguien) van calladas. Si se prendiera en cada una, la
     vista se cambiaba por "Cargando el equipo" y desmontaba la ventana
     abierta: al sacar el primer código la pantalla entera parpadeaba y el
     código recién sacado se cerraba y volvía a abrir. EquipoView se monta con
     key={campoId}, así que cambiar de campo vuelve a arrancar en true. */
  const [loading, setLoading] = useState(true);

  const fetchEquipo = useCallback(async (campoId: string): Promise<void> => {
    const [m, i] = await Promise.all([
      supabase.rpc('obtener_miembros_campo', { p_campo_id: campoId }),
      /* Sólo los vigentes: uno vencido ya no sirve y no hay nada que anular.
         Es un timestamptz, así que `toISOString()` está bien acá (no es una
         columna DATE, que es donde corre el día). */
      supabase
        .from('campo_invitaciones')
        .select('id, establecimiento_id, rol, codigo, usado, creado_por, created_at, expires_at')
        .eq('establecimiento_id', campoId)
        .eq('usado', false)
        .not('codigo', 'is', null)
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false }),
    ]);
    setLoading(false);

    const error = m.error ?? i.error;
    if (error) {
      notifications.show({ color: 'red', message: mensajeDeError(error, 'No se pudo cargar el equipo.') });
      return;
    }
    setMiembros((m.data as MiembroCampo[]) ?? []);
    setInvitaciones((i.data as InvitacionCampo[]) ?? []);
  }, []);

  /** Sortea un código de 6 números para `rol`. Lo sortea la base, nunca el cliente. */
  const generarCodigo = async (campoId: string, rol: RolMiembro): Promise<ResultadoGenerarCodigo> => {
    const { data, error } = await supabase.rpc('generar_codigo_campo', {
      p_establecimiento_id: campoId,
      p_rol: rol,
    });
    if (error) {
      notifications.show({ color: 'red', message: mensajeDeError(error, 'No se pudo sacar el código.') });
      return { estado: 'error' };
    }
    const r = data as { ok?: boolean; codigo?: string; expira?: string; motivo?: string } | null;
    if (r?.ok && r.codigo && r.expira) {
      void fetchEquipo(campoId);
      return { estado: 'ok', codigo: r.codigo, expira: r.expira };
    }
    if (r?.motivo === 'demasiados_codigos') {
      notifications.show({
        color: 'orange',
        title: 'Hay muchos códigos sin usar',
        message: 'Este campo ya tiene 20 códigos sin usar. Anulá alguno en "Códigos sin usar" y probá de nuevo.',
      });
      return { estado: 'demasiados' };
    }
    console.error('[generarCodigo]', r);
    notifications.show({ color: 'red', message: 'No se pudo sacar el código.' });
    return { estado: 'error' };
  };

  /** Anula un código que todavía no se usó: queda como usado y no vuelve. */
  const anularCodigo = async (campoId: string, id: string): Promise<boolean> => {
    const { data, error } = await supabase
      .from('campo_invitaciones')
      .update({ usado: true })
      .eq('id', id)
      .select('id');
    if (error || !data?.length) {
      notifications.show({ color: 'red', message: mensajeDeError(error ?? 'sin filas', 'No se pudo anular el código.') });
      return false;
    }
    void fetchEquipo(campoId);
    return true;
  };

  /** El apodo con que el campo conoce a alguien. Vacío = sin apodo (NULL, nunca ""). */
  const guardarApodo = async (campoId: string, userId: string, apodo: string): Promise<boolean> => {
    const { data, error } = await supabase
      .from('campo_miembros')
      .update({ apodo: apodo.trim() || null })
      .eq('establecimiento_id', campoId)
      .eq('user_id', userId)
      .select('user_id');
    if (error || !data?.length) {
      notifications.show({ color: 'red', message: mensajeDeError(error ?? 'sin filas', 'No se pudo guardar el apodo.') });
      return false;
    }
    void fetchEquipo(campoId);
    return true;
  };

  /** Saca a alguien del equipo. Se lo puede volver a invitar con otro código. */
  const quitarMiembro = async (campoId: string, userId: string): Promise<boolean> => {
    const { data, error } = await supabase
      .from('campo_miembros')
      .delete()
      .eq('establecimiento_id', campoId)
      .eq('user_id', userId)
      .select('user_id');
    if (error || !data?.length) {
      notifications.show({ color: 'red', message: mensajeDeError(error ?? 'sin filas', 'No se pudo sacar del equipo.') });
      return false;
    }
    notifications.show({
      color: 'verde',
      message: 'Ya no está en el equipo. Si hace falta, lo podés volver a invitar.',
    });
    void fetchEquipo(campoId);
    return true;
  };

  return {
    miembros,
    invitaciones,
    loading,
    fetchEquipo,
    generarCodigo,
    anularCodigo,
    guardarApodo,
    quitarMiembro,
  };
}
