import { mensajeDeError } from '../errores';
import { useState } from 'react';
import { notifications } from '@mantine/notifications';
import { supabase } from '../supabase';
import type { PoligonoPotrero } from '../geo';
import type { Potrero } from '../types';

/** Lo editable de un potrero. Sin `id` ni `establecimiento_id`: no se cambian. */
export interface DatosPotrero {
  nombre: string;
  hectareas: number | null;
  geometria: PoligonoPotrero | null;
  color: string | null;
}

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
      notifications.show({ color: 'red', message: mensajeDeError(error) });
      return;
    }
    setPotreros((data as Potrero[]) ?? []);
  };

  const addPotrero = async (
    datos: DatosPotrero,
    establecimientoId: string,
  ): Promise<boolean> => {
    const { error } = await supabase.from('potreros').insert({
      nombre: datos.nombre.trim(),
      hectareas: datos.hectareas,
      geometria: datos.geometria,
      color: datos.color,
      establecimiento_id: establecimientoId,
    });

    if (error) {
      notifications.show({ color: 'red', message: mensajeDeError(error) });
      return false;
    }
    return true;
  };

  const updatePotrero = async (id: string, datos: DatosPotrero): Promise<boolean> => {
    const { error } = await supabase
      .from('potreros')
      .update({
        nombre: datos.nombre.trim(),
        hectareas: datos.hectareas,
        geometria: datos.geometria,
        color: datos.color,
      })
      .eq('id', id);

    if (error) {
      notifications.show({ color: 'red', message: mensajeDeError(error) });
      return false;
    }
    return true;
  };

  /**
   * Guarda sólo la forma, sin tocar el nombre.
   *
   * Existe aparte de `updatePotrero` porque el mapa edita la geometría sin que
   * haya un formulario abierto: al soltar un vértice se guarda y listo. Mandar
   * el objeto entero desde el mapa obligaría a arrastrar el resto de los campos
   * hasta ahí, y cualquiera que quedara desactualizado pisaría el valor bueno.
   */
  const updateGeometria = async (
    id: string,
    geometria: PoligonoPotrero | null,
    hectareas: number | null,
  ): Promise<boolean> => {
    const { error } = await supabase
      .from('potreros')
      .update({ geometria, hectareas })
      .eq('id', id);

    if (error) {
      notifications.show({ color: 'red', message: mensajeDeError(error) });
      return false;
    }
    return true;
  };

  const deletePotrero = async (id: string): Promise<boolean> => {
    const { error } = await supabase.from('potreros').delete().eq('id', id);

    if (error) {
      notifications.show({ color: 'red', message: mensajeDeError(error) });
      return false;
    }
    return true;
  };

  return {
    potreros,
    loading,
    fetchPotreros,
    addPotrero,
    updatePotrero,
    updateGeometria,
    deletePotrero,
  };
}
