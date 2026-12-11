import { mensajeDeError } from '../errores';
import { useState } from 'react';
import { notifications } from '@mantine/notifications';
import { supabase } from '../supabase';
import type { AgendaItem } from '../types';

interface AddTareaPayload {
  establecimiento_id: string;
  titulo: string;
  descripcion?: string;
  fecha_programada: string;
  tipo?: string;
  caballo_id?: string | null;
  dias_anticipacion: number;
}

export function useAgenda() {
  const [tareas, setTareas] = useState<AgendaItem[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchAgenda = async (establecimientoId: string): Promise<void> => {
    setLoading(true);
    const { data, error } = await supabase
      .from('agenda')
      .select(`*, caballos:caballo_id (id, nombre)`)
      .eq('establecimiento_id', establecimientoId)
      .order('fecha_programada', { ascending: true });
    setLoading(false);

    if (error) {
      notifications.show({ color: 'red', message: mensajeDeError(error) });
      return;
    }
    setTareas((data as AgendaItem[]) ?? []);
  };

  const addTarea = async (payload: AddTareaPayload): Promise<boolean> => {
    const { error } = await supabase.from('agenda').insert({
      establecimiento_id: payload.establecimiento_id,
      titulo: payload.titulo,
      descripcion: payload.descripcion || null,
      fecha_programada: payload.fecha_programada,
      tipo: payload.tipo || null,
      caballo_id: payload.caballo_id || null,
      dias_anticipacion: payload.dias_anticipacion,
      completado: false,
    });

    if (error) {
      notifications.show({ color: 'red', message: mensajeDeError(error) });
      return false;
    }
    return true;
  };

  const updateTarea = async (id: string, payload: AddTareaPayload): Promise<boolean> => {
    const { error } = await supabase
      .from('agenda')
      .update({
        titulo: payload.titulo,
        descripcion: payload.descripcion || null,
        fecha_programada: payload.fecha_programada,
        tipo: payload.tipo || null,
        caballo_id: payload.caballo_id || null,
        dias_anticipacion: payload.dias_anticipacion,
      })
      .eq('id', id);

    if (error) {
      notifications.show({ color: 'red', message: mensajeDeError(error) });
      return false;
    }
    return true;
  };

  const toggleCompletado = async (id: string, completado: boolean): Promise<boolean> => {
    const { error } = await supabase
      .from('agenda')
      .update({ completado })
      .eq('id', id);

    if (error) {
      notifications.show({ color: 'red', message: mensajeDeError(error) });
      return false;
    }
    return true;
  };

  /**
   * Marca varias como hechas en UN solo UPDATE: "Sacarlos de la lista" de los
   * partos sin registrar, que pueden ser diez yeguas de una paridera.
   */
  const completarVarias = async (ids: string[]): Promise<boolean> => {
    if (ids.length === 0) return true;
    const { error } = await supabase
      .from('agenda')
      .update({ completado: true })
      .in('id', ids);

    if (error) {
      notifications.show({ color: 'red', message: mensajeDeError(error) });
      return false;
    }
    return true;
  };

  const deleteTarea = async (id: string): Promise<boolean> => {
    const { error } = await supabase.from('agenda').delete().eq('id', id);

    if (error) {
      notifications.show({ color: 'red', message: mensajeDeError(error) });
      return false;
    }
    return true;
  };

  return {
    tareas, loading, fetchAgenda, addTarea, updateTarea, toggleCompletado, completarVarias, deleteTarea,
  };
}
