import { mensajeDeError } from '../errores';
import { useState } from 'react';
import { notifications } from '@mantine/notifications';
import { supabase } from '../supabase';
import type { MovimientoCaja } from '../types';

interface AddMovimientoPayload {
  establecimiento_id: string;
  fecha: string;
  tipo: 'INGRESO' | 'EGRESO';
  categoria: string;
  detalle?: string;
  monto: number;
}

export function useCaja() {
  const [movimientos, setMovimientos] = useState<MovimientoCaja[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchMovimientos = async (establecimientoId: string): Promise<void> => {
    setLoading(true);
    const { data, error } = await supabase
      .from('caja')
      .select('*')
      .eq('establecimiento_id', establecimientoId)
      .order('fecha', { ascending: false });
    setLoading(false);

    if (error) {
      notifications.show({ color: 'red', message: mensajeDeError(error) });
      return;
    }
    setMovimientos((data as MovimientoCaja[]) ?? []);
  };

  const addMovimiento = async (payload: AddMovimientoPayload): Promise<boolean> => {
    const { error } = await supabase.from('caja').insert({
      establecimiento_id: payload.establecimiento_id,
      fecha: payload.fecha,
      tipo: payload.tipo,
      categoria: payload.categoria,
      detalle: payload.detalle || null,
      monto: payload.monto,
      caballo_id: null,
      caballo_nombre_en_momento: null,
    });

    if (error) {
      notifications.show({ color: 'red', message: mensajeDeError(error) });
      return false;
    }
    return true;
  };

  /**
   * Corrige un movimiento cargado a mano. Los automáticos (de un evento o de
   * una labor) no pasan por acá: ver `esEditableDesdeCaja()` en `caja.ts`.
   * La RLS deja el UPDATE sólo al admin, que es el único que ve Caja.
   */
  const updateMovimiento = async (
    id: string,
    cambios: Omit<AddMovimientoPayload, 'establecimiento_id'>,
  ): Promise<boolean> => {
    const { error } = await supabase.from('caja').update({
      fecha: cambios.fecha,
      tipo: cambios.tipo,
      categoria: cambios.categoria,
      detalle: cambios.detalle || null,
      monto: cambios.monto,
    }).eq('id', id);

    if (error) {
      notifications.show({ color: 'red', message: mensajeDeError(error) });
      return false;
    }
    return true;
  };

  /** Borra un movimiento cargado a mano. Mismo criterio que `updateMovimiento`. */
  const deleteMovimiento = async (id: string): Promise<boolean> => {
    const { error } = await supabase.from('caja').delete().eq('id', id);
    if (error) {
      notifications.show({ color: 'red', message: mensajeDeError(error) });
      return false;
    }
    return true;
  };

  return {
    movimientos, loading, fetchMovimientos, addMovimiento, updateMovimiento, deleteMovimiento,
  };
}
