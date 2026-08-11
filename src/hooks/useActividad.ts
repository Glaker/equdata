import { useState } from 'react';
import { notifications } from '@mantine/notifications';
import { supabase } from '../supabase';
import { tipoMovimientoDeEvento } from '../types';

export interface ActividadItem {
  id: string;
  fecha: string;
  categoria: 'ALTA' | 'EVENTO' | 'CAJA';
  titulo: string;
  detalle?: string | null;
  caballoId?: string | null;
  caballoNombre?: string | null;
  monto?: number | null;
  tipoCaja?: 'INGRESO' | 'EGRESO';
}

export function useActividad() {
  const [items, setItems] = useState<ActividadItem[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchActividad = async (establecimientoId: string): Promise<void> => {
    setLoading(true);

    const [altasRes, eventosRes, cajaRes] = await Promise.all([
      supabase.from('caballos')
        .select('id, nombre, created_at')
        .eq('establecimiento_id', establecimientoId),
      supabase.from('eventos')
        .select('id, tipo, fecha_evento, descripcion, costo, caballo_id, caballos:caballo_id(nombre)')
        .eq('establecimiento_id', establecimientoId),
      supabase.from('caja')
        .select('id, tipo, categoria, detalle, monto, fecha')
        .eq('establecimiento_id', establecimientoId)
        .is('caballo_id', null),
    ]);

    setLoading(false);

    if (altasRes.error || eventosRes.error || cajaRes.error) {
      notifications.show({
        color: 'red',
        message: altasRes.error?.message || eventosRes.error?.message || cajaRes.error?.message,
      });
      return;
    }

    const deAltas: ActividadItem[] = (altasRes.data ?? []).map((c) => ({
      id: `alta-${c.id}`,
      fecha: (c.created_at as string).slice(0, 10),
      categoria: 'ALTA' as const,
      titulo: `Alta de ${c.nombre}`,
      caballoId: c.id,
      caballoNombre: c.nombre,
    }));

    const deEventos: ActividadItem[] = (eventosRes.data ?? []).map((e: any) => ({
      id: `evento-${e.id}`,
      fecha: e.fecha_evento,
      categoria: 'EVENTO' as const,
      titulo: `${e.tipo} — ${e.caballos?.nombre ?? 'Animal eliminado'}`,
      detalle: e.descripcion,
      caballoId: e.caballo_id,
      caballoNombre: e.caballos?.nombre ?? null,
      monto: e.costo,
      // De qué lado cae el importe del evento, con la misma regla que usa la
      // caja. Sin esto quedaba en undefined y la vista pintaba de VERDE el
      // costo de una vacunación, como si fuera plata que entra.
      tipoCaja: tipoMovimientoDeEvento(e.tipo),
    }));

    const deCaja: ActividadItem[] = (cajaRes.data ?? []).map((m) => ({
      id: `caja-${m.id}`,
      fecha: m.fecha,
      categoria: 'CAJA' as const,
      titulo: `${m.tipo === 'INGRESO' ? 'Ingreso' : 'Egreso'}: ${m.categoria}`,
      detalle: m.detalle,
      monto: m.monto,
      tipoCaja: m.tipo,
    }));

    const todos = [...deAltas, ...deEventos, ...deCaja]
      .sort((a, b) => b.fecha.localeCompare(a.fecha));

    setItems(todos);
  };

  return { items, loading, fetchActividad };
}
