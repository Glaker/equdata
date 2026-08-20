import { useState } from 'react';
import { notifications } from '@mantine/notifications';
import { supabase } from '../supabase';
import { tipoMovimientoDeEvento } from '../types';
import type { CondicionCaballo, EstadoCaballo, Evento, TipoEvento } from '../types';

interface AddEventoPayload {
  caballo_id: string;
  establecimiento_id: string;
  tipo: TipoEvento;
  fecha_evento: string;
  descripcion?: string;
  resultado?: string;
  costo?: number;
  caballo_nombre: string;
}

export function useEventos() {
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchEventos = async (caballoId: string): Promise<void> => {
    setLoading(true);
    const { data, error } = await supabase
      .from('eventos')
      .select('*')
      .eq('caballo_id', caballoId)
      .order('fecha_evento', { ascending: false });
    setLoading(false);

    if (error) {
      notifications.show({ color: 'red', message: error.message });
      return;
    }
    setEventos((data as Evento[]) ?? []);
  };

  const addEvento = async (payload: AddEventoPayload): Promise<boolean> => {
    const { error } = await supabase.from('eventos').insert({
      caballo_id: payload.caballo_id,
      establecimiento_id: payload.establecimiento_id,
      tipo: payload.tipo,
      fecha_evento: payload.fecha_evento,
      descripcion: payload.descripcion || null,
      resultado: payload.resultado || null,
      costo: payload.costo || null,
    });

    if (error) {
      notifications.show({ color: 'red', message: error.message });
      return false;
    }

    // El importe se guarda siempre en `eventos.costo` (así se llama la columna),
    // pero de qué lado cae en caja lo decide el TIPO de evento, no el signo del
    // número: en una VENTA ese importe es el precio de venta y entra.
    if (payload.costo && payload.costo > 0) {
      const { error: cajaError } = await supabase.from('caja').insert({
        establecimiento_id: payload.establecimiento_id,
        fecha: payload.fecha_evento,
        tipo: tipoMovimientoDeEvento(payload.tipo),
        categoria: payload.tipo,
        detalle: payload.descripcion || payload.tipo,
        monto: payload.costo,
        caballo_id: payload.caballo_id,
        caballo_nombre_en_momento: payload.caballo_nombre,
      });
      if (cajaError) console.warn(cajaError);
    }

    return true;
  };

  const updateEstadoCaballo = async (
    caballoId: string,
    estado: EstadoCaballo,
    detalle?: string,
  ): Promise<boolean> => {
    const { error } = await supabase
      .from('caballos')
      .update({ estado, detalle_baja: detalle || null })
      .eq('id', caballoId);

    if (error) {
      notifications.show({ color: 'red', message: error.message });
      return false;
    }

    // Cascada: al dar de baja, limpiar tareas pendientes vinculadas.
    // Best-effort: el UPDATE del caballo ya ocurrió, no bloquear por esto.
    const { error: agendaError } = await supabase
      .from('agenda')
      .delete()
      .eq('caballo_id', caballoId)
      .eq('completado', false);
    if (agendaError) console.warn(agendaError);

    return true;
  };

  /**
   * Escribe el CONJUNTO de condiciones del animal (enfermo / lesionado /
   * preñada), o un array vacío para dejarlo sin novedad.
   *
   * Se escribe el conjunto entero y no "sumá esta condición": el cálculo de
   * qué queda lo hace `efectoEnCondicion()` sobre lo que la ficha ya tiene
   * cargado, en un solo lugar. Un update incremental desde el cliente
   * necesitaría leer, calcular y escribir con una carrera en el medio.
   *
   * Aparte de `updateEstadoCaballo` a propósito: aquélla es la baja, y arrastra
   * la cascada que borra las tareas pendientes de la agenda. Una yegua que
   * queda preñada no tiene que perder sus tareas — es justo cuando más
   * seguimiento necesita.
   *
   * QUÉ condición corresponde no se decide acá: sale de `efectoEnCondicion()`
   * en types.ts, que es la única fuente de la regla.
   */
  const updateCondicionesCaballo = async (
    caballoId: string,
    condiciones: CondicionCaballo[],
  ): Promise<boolean> => {
    const { error } = await supabase
      .from('caballos')
      .update({ condiciones })
      .eq('id', caballoId);

    if (error) {
      notifications.show({ color: 'red', message: error.message });
      return false;
    }
    return true;
  };

  return {
    eventos, loading, fetchEventos, addEvento,
    updateEstadoCaballo, updateCondicionesCaballo,
  };
}
