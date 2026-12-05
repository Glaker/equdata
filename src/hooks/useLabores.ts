import { mensajeDeError } from '../errores';
import { useState } from 'react';
import { notifications } from '@mantine/notifications';
import { supabase } from '../supabase';
import type { EstadoPotrero, Labor, LaborPayload } from '../types';
import { efectoEnPotrero } from '../potrero';

/**
 * Las labores del campo.
 *
 * Se traen TODAS las del establecimiento y no las de un potrero: la lista las
 * necesita para la última labor de cada tarjeta, y la ficha filtra las suyas de
 * acá. Una sola consulta en vez de una por potrero al pintar la grilla, y de
 * paso el historial ya está cargado cuando se entra a la ficha.
 */
export function useLabores() {
  const [labores, setLabores] = useState<Labor[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchLabores = async (establecimientoId: string): Promise<void> => {
    setLoading(true);
    const { data, error } = await supabase
      .from('labores')
      .select('*')
      .eq('establecimiento_id', establecimientoId)
      // Segundo orden por `created_at`: dos labores del mismo día tienen que
      // salir siempre en el mismo orden, o la lista se reordena sola entre dos
      // cargas y parece que se movió algo.
      .order('fecha', { ascending: false })
      .order('created_at', { ascending: false });
    setLoading(false);

    if (error) {
      notifications.show({ color: 'red', message: mensajeDeError(error) });
      return;
    }
    setLabores((data as Labor[]) ?? []);
  };

  /**
   * Registra una labor y, si tiene costo, su gasto en Caja.
   *
   * Tres cosas pasan acá y ninguna se puede mover a un componente:
   *
   *  1. El insert de la labor.
   *  2. El movimiento de Caja, ligado por `labor_id`. En CabalData la caja es
   *     el único libro: un gasto que no esté ahí no existe para los informes.
   *     Va con la FK y no suelto para que borrar la labor borre el gasto en la
   *     misma transacción, sin egresos huérfanos que nadie pueda rastrear.
   *  3. El efecto sobre el estado del potrero, que decide `efectoEnPotrero()`
   *     y nunca un `if` acá adentro.
   *
   * El movimiento de Caja es best-effort igual que el de los eventos: la labor
   * ya se guardó y no se puede deshacer sin dejar al usuario peor de lo que
   * estaba. Se avisa, eso sí — el gasto que no entró es plata que después no va
   * a cerrar.
   */
  const addLabor = async (
    payload: LaborPayload,
    potreroId: string,
    establecimientoId: string,
    autor?: { id?: string | null; nombre?: string | null },
  ): Promise<boolean> => {
    const { data, error } = await supabase
      .from('labores')
      .insert({
        potrero_id: potreroId,
        establecimiento_id: establecimientoId,
        fecha: payload.fecha,
        actividad: payload.actividad,
        cultivo: payload.cultivo,
        detalle: payload.detalle,
        costo: payload.costo,
        creado_por: autor?.id ?? null,
        creado_por_nombre_en_momento: autor?.nombre ?? null,
      })
      .select('id')
      .single();

    if (error) {
      notifications.show({ color: 'red', message: mensajeDeError(error) });
      return false;
    }

    if (payload.costo > 0) {
      const { error: cajaError } = await supabase.from('caja').insert({
        establecimiento_id: establecimientoId,
        fecha: payload.fecha,
        // Siempre EGRESO: no hay labor por la que entre plata. Una cosecha que
        // se vende es una venta y se carga en Caja como tal — la labor registra
        // el trabajo de levantarla, no lo que se cobró por el grano.
        tipo: 'EGRESO',
        categoria: payload.actividad,
        detalle: payload.detalle || payload.cultivo || payload.actividad,
        monto: payload.costo,
        // Sin `caballo_id`: la labor es del potrero y no de un animal. Ese NULL
        // más el `labor_id` cargado son los que la distinguen de un movimiento
        // de evento y de uno cargado a mano.
        labor_id: data.id,
      });
      if (cajaError) {
        console.warn('[addLabor:caja]', cajaError);
        notifications.show({
          color: 'orange',
          title: 'La labor se guardó, el gasto no',
          message: 'Cargalo a mano en Caja para que los informes cierren.',
        });
      }
    }

    return true;
  };

  /**
   * Guarda los cambios de una labor ya registrada.
   *
   * NO re-aplica el efecto sobre el estado del potrero, a propósito: eso es
   * exclusivo del alta. Editar la fecha de una siembra de hace dos campañas no
   * puede cambiar en qué estado está el potrero HOY.
   *
   * El movimiento de Caja sí se sincroniza —es la misma plata mirada desde el
   * otro libro, y si el costo se corrigió en la labor pero no en Caja los
   * informes dejan de cerrar—, pero lo hace la base (ver adentro).
   */
  const updateLabor = async (id: string, payload: LaborPayload): Promise<boolean> => {
    // El movimiento de Caja de la labor lo sincroniza la BASE
    // (`trg_labores_sincronizar_caja`, migración 023): costo > 0 lo actualiza
    // o lo crea, costo en cero lo borra —un egreso de $0 en el libro es ruido
    // que después hay que explicar—. Antes lo hacía este hook, y desde que el
    // peón y el veterinario editan sus labores no puede: no leen la caja, así
    // que no encontraban el movimiento y le metían uno duplicado.
    //
    // `.select()` para enterarse de las 0 filas: si la RLS no deja editar
    // (una labor de otro, sin ser admin) no hay error, sólo no pasa nada.
    const { data, error } = await supabase
      .from('labores')
      .update({
        fecha: payload.fecha,
        actividad: payload.actividad,
        cultivo: payload.cultivo,
        detalle: payload.detalle,
        costo: payload.costo,
      })
      .eq('id', id)
      .select('id');

    if (error || !data?.length) {
      notifications.show({
        color: 'red',
        message: mensajeDeError(error ?? 'sin filas', 'No se pudo guardar la labor.'),
      });
      return false;
    }

    return true;
  };

  /**
   * Borra la labor. El gasto en Caja se va SOLO, por la FK CASCADE de la
   * migración 015 — no hay que borrarlo desde acá, y no hacerlo desde acá es lo
   * que garantiza que tampoco quede huérfano si algún día la labor se borra por
   * otro camino.
   */
  const deleteLabor = async (id: string): Promise<boolean> => {
    // Borrar es de admin (migración 023); sin `.select()` un rechazo de la
    // RLS volvería "bien" con 0 filas y la pantalla diría "Labor borrada".
    const { data, error } = await supabase.from('labores').delete().eq('id', id).select('id');
    if (error || !data?.length) {
      notifications.show({ color: 'red', message: mensajeDeError(error ?? 'sin filas', 'No se pudo borrar la labor.') });
      return false;
    }
    return true;
  };

  /**
   * Aplica sobre el potrero lo que la labor recién dada de alta implica.
   *
   * Devuelve el estado nuevo para que quien lo llame pueda refrescar la vista
   * sin volver a consultar, y `null` cuando la labor no cambia nada — así el
   * caso normal (una fumigada, una desmalezada) no escribe en la base al pedo.
   */
  const aplicarEfectoEnPotrero = async (
    potreroId: string,
    actividad: LaborPayload['actividad'],
    cultivo: string | null,
  ): Promise<{ estado: EstadoPotrero; cultivo_actual: string | null } | null> => {
    const efecto = efectoEnPotrero(actividad, cultivo);
    if (!efecto) return null;

    const { error } = await supabase.from('potreros').update(efecto).eq('id', potreroId);
    if (error) {
      console.warn('[aplicarEfectoEnPotrero]', error);
      return null;
    }
    return efecto;
  };

  return {
    labores,
    loading,
    fetchLabores,
    addLabor,
    updateLabor,
    deleteLabor,
    aplicarEfectoEnPotrero,
  };
}
