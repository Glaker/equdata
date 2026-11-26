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

  return { movimientos, loading, fetchMovimientos, addMovimiento };
}
