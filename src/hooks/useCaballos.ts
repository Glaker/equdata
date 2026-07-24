import { useState } from 'react';
import { notifications } from '@mantine/notifications';
import { supabase } from '../supabase';
import type { Caballo } from '../types';

// Recordar: la lista incluye todos los estados; para vistas de hacienda
// activa filtrar con esCaballoActivo() de types.ts, nunca a mano.
export function useCaballos() {
  const [caballos, setCaballos] = useState<Caballo[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchCaballos = async (establecimientoId: string): Promise<void> => {
    setLoading(true);
    const { data, error } = await supabase
      .from('caballos')
      .select(
        `*, padre:padre_id(id, nombre), madre:madre_id(id, nombre), receptora:receptora_id(id, nombre), dador:dador_id(id, nombre), potrero:potrero_id(id, nombre)`,
      )
      .eq('establecimiento_id', establecimientoId)
      .order('nombre', { ascending: true });
    setLoading(false);

    if (error) {
      notifications.show({ title: 'Error', message: error.message, color: 'red' });
      return;
    }
    setCaballos((data as Caballo[]) ?? []);
  };

  return { caballos, loading, fetchCaballos };
}
