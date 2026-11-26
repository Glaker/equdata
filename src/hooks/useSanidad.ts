import { mensajeDeError } from '../errores';
import { useCallback, useState } from 'react';
import { notifications } from '@mantine/notifications';
import { supabase } from '../supabase';
import { TIPOS_SANIDAD } from '../sanidad';
import type { Evento } from '../types';

export type EventoSanidad = Pick<Evento, 'caballo_id' | 'tipo' | 'fecha_evento'>;

/**
 * Trae sólo los eventos sanitarios del campo. No trae los caballos a
 * propósito: quien lo consume ya los tiene (useCaballos) y los cruza con
 * calcularSanidad() — así no se piden dos veces los mismos animales.
 */
export function useSanidad() {
  const [eventosSanidad, setEventosSanidad] = useState<EventoSanidad[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchSanidad = useCallback(
    async (establecimientoId: string): Promise<void> => {
      setLoading(true);
      const { data, error } = await supabase
        .from('eventos')
        .select('caballo_id, tipo, fecha_evento')
        .eq('establecimiento_id', establecimientoId)
        .in('tipo', TIPOS_SANIDAD);
      setLoading(false);

      if (error) {
        notifications.show({ color: 'red', message: mensajeDeError(error) });
        return;
      }
      setEventosSanidad((data as EventoSanidad[]) ?? []);
    },
    [],
  );

  return { eventosSanidad, loading, fetchSanidad };
}
