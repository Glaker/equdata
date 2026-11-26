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
   * El movimiento de Caja sí se sincroniza: es la misma plata mirada desde el
   * otro libro, y si el costo se corrigió a mano en la labor pero no en Caja,
   * los informes dejan de cerrar. El `.eq('labor_id', id)` no toca nada cuando
   * la labor no tenía costo, y cuando pasa a tener uno se inserta la fila que
   * faltaba.
   */
  const updateLabor = async (
    id: string,
    payload: LaborPayload,
    establecimientoId: string,
  ): Promise<boolean> => {
    const { error } = await supabase
      .from('labores')
      .update({
        fecha: payload.fecha,
        actividad: payload.actividad,
        cultivo: payload.cultivo,
        detalle: payload.detalle,
        costo: payload.costo,
      })
      .eq('id', id);

    if (error) {
      notifications.show({ color: 'red', message: mensajeDeError(error) });
      return false;
    }

    const movimiento = {
      fecha: payload.fecha,
      categoria: payload.actividad,
      detalle: payload.detalle || payload.cultivo || payload.actividad,
      monto: payload.costo,
    };

    if (payload.costo > 0) {
      const { data: existente } = await supabase
        .from('caja')
        .select('id')
        .eq('labor_id', id)
        .maybeSingle();

      const { error: cajaError } = existente
        ? await supabase.from('caja').update(movimiento).eq('id', existente.id)
        : await supabase.from('caja').insert({
            ...movimiento,
            establecimiento_id: establecimientoId,
            tipo: 'EGRESO',
            labor_id: id,
          });
      if (cajaError) console.warn('[updateLabor:caja]', cajaError);
    } else {
      // El costo se corrigió a cero: el gasto deja de existir. Borrarlo y no
      // dejarlo en $0 — un egreso de cero en el libro es ruido que después hay
      // que explicar.
      const { error: cajaError } = await supabase.from('caja').delete().eq('labor_id', id);
      if (cajaError) console.warn('[updateLabor:caja]', cajaError);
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
    const { error } = await supabase.from('labores').delete().eq('id', id);
    if (error) {
      notifications.show({ color: 'red', message: mensajeDeError(error) });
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
