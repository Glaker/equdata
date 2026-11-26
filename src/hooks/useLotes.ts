import { mensajeDeError } from '../errores';
import { useState } from 'react';
import { notifications } from '@mantine/notifications';
import { supabase } from '../supabase';
import type { Lote, LotePayload } from '../types';

/**
 * Los lotes del campo: grupos de MANEJO de animales.
 *
 * Trae todos los del establecimiento y no los de un lote puntual, igual que
 * `useLabores`: la lista los necesita para el conteo de cada tarjeta y la ficha
 * filtra el suyo de acá. Con un fetch por pantalla se desincronizan y agregar
 * un animal desde la ficha deja la lista diciendo el conteo viejo al volver.
 */
export function useLotes() {
  const [lotes, setLotes] = useState<Lote[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchLotes = async (establecimientoId: string): Promise<void> => {
    setLoading(true);
    const { data, error } = await supabase
      .from('lotes')
      .select('*')
      .eq('establecimiento_id', establecimientoId)
      .order('nombre', { ascending: true });
    setLoading(false);

    if (error) {
      notifications.show({ title: 'Error', message: mensajeDeError(error), color: 'red' });
      return;
    }
    setLotes((data as Lote[]) ?? []);
  };

  const addLote = async (
    establecimientoId: string,
    datos: LotePayload,
  ): Promise<Lote | null> => {
    const { data, error } = await supabase
      .from('lotes')
      .insert({ ...datos, establecimiento_id: establecimientoId })
      .select()
      .single();

    if (error) {
      notifications.show({ title: 'Error', message: mensajeDeError(error), color: 'red' });
      return null;
    }
    return data as Lote;
  };

  const updateLote = async (id: string, datos: LotePayload): Promise<boolean> => {
    const { error } = await supabase.from('lotes').update(datos).eq('id', id);
    if (error) {
      notifications.show({ title: 'Error', message: mensajeDeError(error), color: 'red' });
      return false;
    }
    return true;
  };

  /**
   * Borra el lote. Los animales quedan SIN lote, no borrados: la FK
   * `caballos.lote_id` es ON DELETE SET NULL, que es exactamente lo que la
   * confirmación le promete al usuario.
   *
   * Es un DELETE de verdad y no un soft-delete, a diferencia de los caballos:
   * un lote no tiene historial propio que preservar —los eventos cuelgan de
   * cada animal— y un grupo de manejo que ya no se usa es ruido en todos los
   * desplegables donde aparece.
   */
  const deleteLote = async (id: string): Promise<boolean> => {
    const { error } = await supabase.from('lotes').delete().eq('id', id);
    if (error) {
      notifications.show({ title: 'Error', message: mensajeDeError(error), color: 'red' });
      return false;
    }
    return true;
  };

  /**
   * Mete o saca a varios animales de un lote, en UN SOLO UPDATE.
   *
   * Mismo criterio que `moverAPotrero` de `useCaballos`: con un `for` de
   * updates sueltos son veinte viajes sobre la señal de un campo, y si el
   * décimo falla queda medio grupo armado sin que nadie sepa cuál.
   *
   * `null` es sacarlos del lote, no "no lo toques": es la acción que hace el
   * botón "Sacar del lote", y por eso el parámetro no es opcional.
   *
   * NO toca `potrero_id` ni `potrero_desde`: entrar o salir de un grupo de
   * manejo no mueve al animal de lugar y no puede reiniciarle el contador de
   * días de pastoreo. Es el mismo motivo por el que `asignarParcela` va aparte
   * de `moverAPotrero`.
   */
  const asignarLote = async (
    ids: string[],
    loteId: string | null,
  ): Promise<boolean> => {
    if (ids.length === 0) return true;

    const { error } = await supabase
      .from('caballos')
      .update({ lote_id: loteId })
      .in('id', ids);

    if (error) {
      notifications.show({ title: 'Error', message: mensajeDeError(error), color: 'red' });
      return false;
    }
    return true;
  };

  return { lotes, loading, fetchLotes, addLote, updateLote, deleteLote, asignarLote };
}
