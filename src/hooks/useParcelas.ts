import { mensajeDeError } from '../errores';
import { useState } from 'react';
import { notifications } from '@mantine/notifications';
import { supabase } from '../supabase';
import type { Parcela } from '../types';

/** Lo editable de una parcela. Sin `potrero_id`: una parcela no cambia de potrero. */
export interface DatosParcela {
  nombre: string;
  hectareas: number | null;
}

/**
 * Las parcelas del campo, todas juntas por el mismo motivo que las labores: la
 * ficha del potrero filtra las suyas, y la lista de la tropa necesita resolver
 * el nombre de la parcela de cada animal sin una consulta por fila.
 */
export function useParcelas() {
  const [parcelas, setParcelas] = useState<Parcela[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchParcelas = async (establecimientoId: string): Promise<void> => {
    setLoading(true);
    const { data, error } = await supabase
      .from('parcelas')
      .select('*')
      .eq('establecimiento_id', establecimientoId)
      .order('nombre', { ascending: true });
    setLoading(false);

    if (error) {
      notifications.show({ color: 'red', message: mensajeDeError(error) });
      return;
    }
    setParcelas((data as Parcela[]) ?? []);
  };

  const addParcela = async (
    datos: DatosParcela,
    potreroId: string,
    establecimientoId: string,
  ): Promise<boolean> => {
    const { error } = await supabase.from('parcelas').insert({
      nombre: datos.nombre.trim(),
      hectareas: datos.hectareas,
      potrero_id: potreroId,
      establecimiento_id: establecimientoId,
    });

    if (error) {
      notifications.show({ color: 'red', message: mensajeDeError(error) });
      return false;
    }
    return true;
  };

  const updateParcela = async (id: string, datos: DatosParcela): Promise<boolean> => {
    const { error } = await supabase
      .from('parcelas')
      .update({ nombre: datos.nombre.trim(), hectareas: datos.hectareas })
      .eq('id', id);

    if (error) {
      notifications.show({ color: 'red', message: mensajeDeError(error) });
      return false;
    }
    return true;
  };

  /**
   * Borra la parcela. Los animales que estaban adentro NO se borran: la FK de
   * `caballos.parcela_id` es ON DELETE SET NULL y quedan asignados al potrero
   * general, que es exactamente lo que la confirmación le promete al usuario.
   */
  const deleteParcela = async (id: string): Promise<boolean> => {
    const { error } = await supabase.from('parcelas').delete().eq('id', id);
    if (error) {
      notifications.show({ color: 'red', message: mensajeDeError(error) });
      return false;
    }
    return true;
  };

  return { parcelas, loading, fetchParcelas, addParcela, updateParcela, deleteParcela };
}
