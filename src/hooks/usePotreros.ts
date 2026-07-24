import { useState } from 'react';
import { notifications } from '@mantine/notifications';
import { supabase } from '../supabase';
import type { Potrero } from '../types';

export function usePotreros() {
  const [potreros, setPotreros] = useState<Potrero[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchPotreros = async (establecimientoId: string): Promise<void> => {
    setLoading(true);
    const { data, error } = await supabase
      .from('potreros')
      .select('*')
      .eq('establecimiento_id', establecimientoId)
      .order('nombre', { ascending: true });
    setLoading(false);

    if (error) {
      notifications.show({ color: 'red', message: error.message });
      return;
    }
    setPotreros((data as Potrero[]) ?? []);
  };

  const addPotrero = async (
    nombre: string,
    hectareas: number | null,
    establecimientoId: string,
  ): Promise<boolean> => {
    const { error } = await supabase.from('potreros').insert({
      nombre: nombre.trim(),
      hectareas,
      establecimiento_id: establecimientoId,
    });

    if (error) {
      notifications.show({ color: 'red', message: error.message });
      return false;
    }
    return true;
  };

  const updatePotrero = async (
    id: string,
    nombre: string,
    hectareas: number | null,
  ): Promise<boolean> => {
    const { error } = await supabase
      .from('potreros')
      .update({ nombre: nombre.trim(), hectareas })
      .eq('id', id);

    if (error) {
      notifications.show({ color: 'red', message: error.message });
      return false;
    }
    return true;
  };

  const deletePotrero = async (id: string): Promise<boolean> => {
    const { error } = await supabase.from('potreros').delete().eq('id', id);

    if (error) {
      notifications.show({ color: 'red', message: error.message });
      return false;
    }
    return true;
  };

  return { potreros, loading, fetchPotreros, addPotrero, updatePotrero, deletePotrero };
}
