import { mensajeDeError } from '../errores';
import { useState } from 'react';
import { notifications } from '@mantine/notifications';
import { supabase } from '../supabase';
import { LABEL_EVENTO } from '../formato';
import { LABEL_TIPO_MOVIMIENTO, textoCategoriaCaja } from '../caja';
import { tipoMovimientoDeEvento } from '../types';
import type { TipoEvento } from '../types';

export interface ActividadItem {
  id: string;
  fecha: string;
  /** Timestamp completo de cuándo se cargó el registro (`created_at`), no
   *  el día del evento/movimiento que tipeó el usuario — ese es `fecha`. */
  registradoEn: string;
  categoria: 'ALTA' | 'EVENTO' | 'CAJA';
  /**
   * Qué pasó, en una palabra (ALTA, VENTA, PARTO, INGRESO…). Sale del tipo
   * crudo del evento, que hasta ahora quedaba enterrado dentro de `titulo`
   * ("VENTA — Trueno") y no se podía leer por separado.
   */
  etiqueta: string;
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

  /**
   * `verPlata`: dueño o administrador (migración 023). El peón y el
   * veterinario CARGAN costos pero no los ven después (decisión de Gero,
   * 05/12/2026): para ellos los importes de los eventos llegan en `null` —que
   * la vista ya pinta como "sin importe"— y la caja ni se consulta, que de
   * todos modos la RLS no les deja leer. Se corta ACÁ y no en cada vista: así
   * Inicio, el registro y su PDF no pueden mostrar un monto que el otro
   * esconde.
   */
  const fetchActividad = async (establecimientoId: string, verPlata = true): Promise<void> => {
    setLoading(true);

    const [altasRes, eventosRes, cajaRes] = await Promise.all([
      supabase.from('caballos')
        .select('id, nombre, created_at')
        .eq('establecimiento_id', establecimientoId),
      supabase.from('eventos')
        .select('id, tipo, fecha_evento, descripcion, costo, caballo_id, created_at, caballos:caballo_id(nombre)')
        .eq('establecimiento_id', establecimientoId),
      verPlata
        ? supabase.from('caja')
          .select('id, tipo, categoria, detalle, monto, fecha, created_at')
          .eq('establecimiento_id', establecimientoId)
          .is('caballo_id', null)
        : Promise.resolve({ data: [], error: null }),
    ]);

    setLoading(false);

    if (altasRes.error || eventosRes.error || cajaRes.error) {
      notifications.show({
        color: 'red',
        message: mensajeDeError(altasRes.error ?? eventosRes.error ?? cajaRes.error),
      });
      return;
    }

    const deAltas: ActividadItem[] = (altasRes.data ?? []).map((c) => ({
      id: `alta-${c.id}`,
      fecha: (c.created_at as string).slice(0, 10),
      registradoEn: c.created_at as string,
      categoria: 'ALTA' as const,
      etiqueta: 'ALTA',
      titulo: `Alta de ${c.nombre}`,
      caballoId: c.id,
      caballoNombre: c.nombre,
    }));

    const deEventos: ActividadItem[] = (eventosRes.data ?? []).map((e: any) => ({
      id: `evento-${e.id}`,
      fecha: e.fecha_evento,
      registradoEn: e.created_at,
      categoria: 'EVENTO' as const,
      // Etiqueta legible y no el enum crudo: en pantalla se lee
      // "Desparasitación — Trueno", no `DESPARASITACION — Trueno`. El `??` es
      // por si la base tuviera un tipo viejo que el enum de la app ya no
      // conoce: se muestra tal cual antes que dejar la fila sin nombre.
      etiqueta: LABEL_EVENTO[e.tipo as TipoEvento] ?? e.tipo,
      titulo: `${LABEL_EVENTO[e.tipo as TipoEvento] ?? e.tipo} — ${e.caballos?.nombre ?? 'Animal eliminado'}`,
      detalle: e.descripcion,
      caballoId: e.caballo_id,
      caballoNombre: e.caballos?.nombre ?? null,
      monto: verPlata ? e.costo : null,
      // De qué lado cae el importe del evento, con la misma regla que usa la
      // caja. Sin esto quedaba en undefined y la vista pintaba de VERDE el
      // costo de una vacunación, como si fuera plata que entra.
      tipoCaja: tipoMovimientoDeEvento(e.tipo),
    }));

    const deCaja: ActividadItem[] = (cajaRes.data ?? []).map((m) => ({
      id: `caja-${m.id}`,
      fecha: m.fecha,
      registradoEn: m.created_at,
      categoria: 'CAJA' as const,
      etiqueta: m.tipo,
      titulo: `${LABEL_TIPO_MOVIMIENTO[m.tipo as 'INGRESO' | 'EGRESO']}: ${textoCategoriaCaja(m.categoria)}`,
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
