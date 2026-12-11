import { mensajeDeError } from '../errores';
import { useState } from 'react';
import { notifications } from '@mantine/notifications';
import { supabase } from '../supabase';
import { tipoMovimientoDeEvento } from '../types';
import { TIPO_PARTO_ESTIMADO } from '../parto';
import type { FilaAgendaParto } from '../parto';
import type { PlanMasivo } from '../masivos';
import type {
  CategoriaCaballo, CondicionCaballo, EstadoCaballo, EstadoReproductivo, Evento, TipoEvento,
} from '../types';

interface AddEventoPayload {
  caballo_id: string;
  establecimiento_id: string;
  tipo: TipoEvento;
  fecha_evento: string;
  descripcion?: string;
  resultado?: string;
  costo?: number;
  /** Lo propio de cada tipo que no tiene columna (los datos del certificado de AIE). */
  datos_extra?: Record<string, unknown> | null;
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
      notifications.show({ color: 'red', message: mensajeDeError(error) });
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
      datos_extra: payload.datos_extra ?? null,
    });

    if (error) {
      notifications.show({ color: 'red', message: mensajeDeError(error) });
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
      notifications.show({ color: 'red', message: mensajeDeError(error) });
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
  /**
   * Escribe lo que un evento derivó sobre el animal, en UN SOLO UPDATE.
   *
   * Un mismo evento puede tocar hasta tres columnas —un destete cambia la
   * etapa, un tacto el estado reproductivo, un alta médica las condiciones— y
   * con un update por columna serían tres viajes sobre la señal de un campo,
   * con la posibilidad de que el segundo falle y el animal quede a medio
   * actualizar. Es el mismo criterio que `moverAPotrero` en lote.
   *
   * Un parche vacío no escribe nada y devuelve `true`: "no había nada que
   * cambiar" no es un error, y es el caso más frecuente (un herrado no deriva
   * nada). Sin esto, cada evento común mandaría un UPDATE al pedo.
   */
  const updateDerivadosCaballo = async (
    caballoId: string,
    parche: {
      condiciones?: CondicionCaballo[];
      // `null` es un valor y no "no lo toques": es volver a "todavía no se
      // sabe", que la corrección manual necesita poder escribir. La ausencia
      // de la clave es lo que significa "no lo toques".
      estado_reproductivo?: EstadoReproductivo | null;
      categoria?: CategoriaCaballo;
      // Sólo un MOVIMIENTO (src/datosEvento.ts): el potrero nuevo y la parcela
      // del viejo en null. `potrero_desde` lo escribe el trigger de la 011.
      potrero_id?: string;
      parcela_id?: null;
    },
  ): Promise<boolean> => {
    if (Object.keys(parche).length === 0) return true;

    const { error } = await supabase
      .from('caballos')
      .update(parche)
      .eq('id', caballoId);

    if (error) {
      notifications.show({ color: 'red', message: mensajeDeError(error) });
      return false;
    }
    return true;
  };

  /** Atajo del anterior para la corrección manual de la ficha, que toca una sola. */
  const updateCondicionesCaballo = (
    caballoId: string,
    condiciones: CondicionCaballo[],
  ): Promise<boolean> => updateDerivadosCaballo(caballoId, { condiciones });

  /**
   * Anota en la Agenda el parto estimado de una o varias yeguas. Las filas las
   * arma SIEMPRE `filaAgendaParto()` de `parto.ts` —el único armador, como en
   * RodeoControl—; acá sólo se escriben.
   *
   * **Un tacto nuevo REEMPLAZA el parto pendiente que la yegua ya tenía.** Se
   * re-tacta a la yegua varias veces en la gestación, y cada vez la estimación
   * es mejor que la anterior: con dos "Parto: Guapa" en la Agenda, uno de los
   * dos miente y no hay forma de saber cuál. Los hechos no se tocan.
   *
   * Best-effort, como la caja: el evento ya está escrito y no se vuelve atrás
   * por un recordatorio. Pero NO en silencio: sin el aviso, quien cargó el
   * tacto cree que el parto quedó anotado y se entera el día que no aparece.
   * Si no se pudo borrar el anterior, tampoco se escribe el nuevo: dos partos
   * de la misma yegua es justo lo que se quiere evitar.
   */
  const agendarPartos = async (filas: FilaAgendaParto[]): Promise<boolean> => {
    if (filas.length === 0) return true;

    const avisar = (error: unknown) => {
      console.warn(error);
      notifications.show({
        color: 'orange',
        title: 'El evento quedó registrado, pero el parto no se anotó en la Agenda',
        message: mensajeDeError(error),
      });
    };

    const { error: borrarError } = await supabase
      .from('agenda')
      .delete()
      .in('caballo_id', filas.map((f) => f.caballo_id))
      .eq('tipo', TIPO_PARTO_ESTIMADO)
      .eq('completado', false);
    if (borrarError) {
      avisar(borrarError);
      return false;
    }

    const { error } = await supabase.from('agenda').insert(filas);
    if (error) {
      avisar(error);
      return false;
    }
    return true;
  };

  /**
   * Registra un evento sobre MUCHOS animales de una sola vez.
   *
   * No decide nada: recibe el plan ya armado por `planearEventoMasivo()` de
   * `masivos.ts` y lo manda. Todo lo que se puede equivocar —qué animales
   * entran, cómo se reparte el costo, qué le queda cambiado a cada uno— vive
   * en funciones puras que se verifican con un script, y acá queda sólo el
   * viaje a la base.
   *
   * El ORDEN importa y es al revés que en la ficha: **primero los eventos**.
   * El evento es el hecho que se está registrando y lo que queda en el
   * historial; los derivados son su consecuencia. Si fallan los eventos no se
   * toca a ningún animal y no queda nada a medio hacer; si fallan los
   * derivados, los eventos ya están escritos con su `previo` adentro y se
   * puede reintentar o revertir, que es más de lo que queda si se pierde el
   * historial.
   *
   * Los derivados van AGRUPADOS: treinta yeguas que quedan preñadas del mismo
   * tacto son un solo UPDATE, no treinta. Mismo criterio que `moverAPotrero`.
   *
   * La caja es best-effort, igual que en `addEvento`: el evento ya está
   * escrito y no se vuelve atrás por un movimiento que se puede cargar a mano.
   */
  const registrarEventoMasivo = async (plan: PlanMasivo): Promise<boolean> => {
    if (plan.eventos.length === 0) return true;

    const { error } = await supabase.from('eventos').insert(plan.eventos);
    if (error) {
      notifications.show({ color: 'red', message: mensajeDeError(error) });
      return false;
    }

    if (plan.caja.length > 0) {
      const { error: cajaError } = await supabase.from('caja').insert(plan.caja);
      if (cajaError) console.warn(cajaError);
    }

    for (const grupo of plan.grupos) {
      const { error: derivadoError } = await supabase
        .from('caballos')
        .update(grupo.parche)
        .in('id', grupo.ids);

      if (derivadoError) {
        notifications.show({
          color: 'red',
          title: 'El evento quedó registrado, pero no se actualizó a todos',
          message: mensajeDeError(derivadoError),
        });
        return false;
      }
    }

    // Al final y best-effort: el parto es una consecuencia del evento, como
    // los derivados, y su falla ya se avisa adentro.
    await agendarPartos(plan.partos);

    return true;
  };

  return {
    eventos, loading, fetchEventos, addEvento, registrarEventoMasivo, agendarPartos,
    updateEstadoCaballo, updateCondicionesCaballo, updateDerivadosCaballo,
  };
}
