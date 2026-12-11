import { mensajeDeError } from '../errores';
import { useCallback, useState } from 'react';
import { notifications } from '@mantine/notifications';
import dayjs from 'dayjs';
import { supabase } from '../supabase';
import {
  calcularSanidad,
  soloVencidas,
  TIPOS_SANIDAD,
} from '../sanidad';
import { textoVencimiento, urgenciaSuscripcion } from '../suscripcion';
import { describirFecha } from '../agenda';
import { esParto, indexarCaballos, partosParaAvisar, yeguas } from '../parto';
import {
  esCaballoActivo,
  textoCountdown,
  urgenciaTarea,
} from '../types';
import type { AgendaItem, Caballo, Evento, Notificacion } from '../types';

/**
 * Avisos del campo, derivados de datos que ya existen (no hay tabla
 * `notificaciones`): tareas de agenda que necesitan atención, el límite de
 * caballos del plan y el vencimiento de la suscripción.
 *
 * El estado de "leído" vive en localStorage porque no hay dónde guardarlo del
 * lado del servidor: es por dispositivo, no por cuenta. Está asumido — el día
 * que se cree la tabla, cambia sólo este hook.
 */

const claveLeidas = (userId: string, campoId: string) =>
  `equdata:avisos-leidos:${userId}:${campoId}`;

function leerLeidas(clave: string): string[] {
  try {
    const crudo = localStorage.getItem(clave);
    return crudo ? (JSON.parse(crudo) as string[]) : [];
  } catch {
    // localStorage bloqueado o JSON corrupto: se degrada a "nada leído",
    // que es el lado seguro (mostrar de más, no de menos).
    return [];
  }
}

/** Umbral a partir del cual se avisa que el plan se está por llenar. */
const AVISO_LIMITE = 0.8;

function deAgenda(tareas: AgendaItem[]): Notificacion[] {
  return tareas
    .filter((t) => !t.completado)
    .filter((t) => urgenciaTarea(t) !== 'futura')
    .map((t) => {
      const urg = urgenciaTarea(t);
      return {
        // Incluye la urgencia a propósito: cuando una tarea próxima pasa a
        // vencida cambia de id y vuelve a aparecer como no leída.
        id: `agenda-${t.id}-${urg}`,
        origen: 'AGENDA' as const,
        severidad: urg === 'vencida' ? ('alta' as const) : ('media' as const),
        titulo: t.titulo,
        detalle: textoCountdown(t) + (t.caballos?.nombre ? ` · ${t.caballos.nombre}` : ''),
        fecha: t.fecha_programada,
      };
    });
}

export function useNotificaciones() {
  const [avisos, setAvisos] = useState<Notificacion[]>([]);
  const [leidas, setLeidas] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchNotificaciones = useCallback(
    async (establecimientoId: string, userId: string, esAdmin = true): Promise<void> => {
      setLoading(true);

      // Two-query pattern: nada de joins anidados contra RLS.
      const [agendaRes, campoRes, caballosRes, sanidadRes] = await Promise.all([
        supabase
          .from('agenda')
          .select('*, caballos:caballo_id (id, nombre)')
          .eq('establecimiento_id', establecimientoId)
          .eq('completado', false)
          .order('fecha_programada', { ascending: true }),
        supabase
          .from('establecimientos')
          .select('user_id')
          .eq('id', establecimientoId)
          .single(),
        supabase
          .from('caballos')
          // estado_reproductivo: un parto de una yegua que ya parió no avisa.
          .select('id, nombre, estado, estado_reproductivo')
          .eq('establecimiento_id', establecimientoId),
        supabase
          .from('eventos')
          .select('caballo_id, tipo, fecha_evento')
          .eq('establecimiento_id', establecimientoId)
          .in('tipo', TIPOS_SANIDAD),
      ]);

      if (agendaRes.error) {
        setLoading(false);
        notifications.show({ color: 'red', message: mensajeDeError(agendaRes.error) });
        return;
      }

      const agenda = (agendaRes.data as AgendaItem[]) ?? [];
      // Los partos estimados NO entran como tareas sueltas: van en UN aviso
      // agregado y sólo alrededor de la fecha (src/parto.ts, como en
      // RodeoControl). Contados como tareas, un tacto de diez yeguas prendía
      // la campana con diez avisos a once meses.
      const deTareas = deAgenda(agenda.filter((t) => !esParto(t)));
      const hoyParto = dayjs().format('YYYY-MM-DD');
      const partos = partosParaAvisar(
        agenda,
        indexarCaballos((caballosRes.data as Caballo[]) ?? []),
        hoyParto,
      );
      const dePartos: Notificacion[] = partos.length === 0 ? [] : (() => {
        const primero = partos[0];
        const atrasado = primero.fecha_programada < hoyParto;
        const cuando = describirFecha(primero.fecha_programada, hoyParto).texto;
        return [{
          // Con la cantidad y la primera fecha: un parto nuevo en la ventana
          // vuelve a encender el aviso aunque el anterior ya se haya leído.
          id: `partos-${partos.length}-${primero.fecha_programada}`,
          origen: 'AGENDA' as const,
          severidad: atrasado ? ('alta' as const) : ('media' as const),
          titulo: partos.length === 1
            ? primero.titulo
            : `${partos.length} partos esperados`,
          detalle: partos.length === 1
            ? `Parto estimado: ${cuando}.`
            : `${yeguas(partos.length)} por parir. La primera: ${primero.caballos?.nombre ?? primero.titulo} (${cuando}).`,
          fecha: primero.fecha_programada,
        }];
      })();

      // Sanidad va como UN aviso agregado, no uno por animal: cuarenta filas
      // de "vacuna vencida" tapan las tareas del día, que es lo que la
      // campana tiene que dejar ver.
      const activos = ((caballosRes.data as Caballo[]) ?? []).filter(esCaballoActivo);
      const vencidasSanidad = soloVencidas(
        calcularSanidad(activos, (sanidadRes.data as Evento[]) ?? []),
      );

      const deSanidad: Notificacion[] = vencidasSanidad.length === 0 ? [] : [{
        id: `sanidad-vencida-${vencidasSanidad.length}`,
        origen: 'SANIDAD',
        severidad: 'media',
        titulo: vencidasSanidad.length === 1
          ? '1 práctica sanitaria vencida'
          : `${vencidasSanidad.length} prácticas sanitarias vencidas`,
        detalle: `La más atrasada: ${vencidasSanidad[0].caballoNombre}.`,
        // Fecha local, no `toISOString()`: pasadas las 21hs el ISO ya está en
        // el día siguiente.
        fecha: dayjs().format('YYYY-MM-DD'),
      }];

      // El límite es el del DUEÑO del campo, no el del usuario logueado.
      const duenoId = campoRes.data?.user_id;
      let deSuscripcion: Notificacion[] = [];
      // Fecha local, no `toISOString()`: pasadas las 21hs el ISO ya está en el
      // día siguiente y el plan se avisaría como vencido una noche antes.
      const hoy = dayjs().format('YYYY-MM-DD');

      if (duenoId) {
        // El cupo es el TOTAL de los campos del dueño (migración 022), y lo
        // cuenta la misma RPC que usa el alta: la campana no puede avisar
        // "llegaste al límite" con un número distinto del que frena la carga.
        const [susRes, cupoRes] = await Promise.all([
          supabase
            .from('suscripciones')
            .select('fecha_vencimiento')
            .eq('user_id', duenoId)
            .maybeSingle(),
          supabase
            .rpc('cupo_caballos', { p_establecimiento_id: establecimientoId })
            .single<{ limite: number; actual: number }>(),
        ]);

        const limite = cupoRes.data?.limite ?? 0;
        const actual = cupoRes.data?.actual ?? 0;

        // El cupo y el "por vencer" son de quien maneja el plan (dueño o
        // administrador, como en RodeoControl): al peón no le sirve saber que
        // el plan se llena, no puede hacer nada con eso. El VENCIDO sí lo ven
        // todos: explica por qué la app se cortó.
        if (esAdmin && limite > 0 && actual >= limite * AVISO_LIMITE) {
          const lleno = actual >= limite;
          deSuscripcion = [{
            id: `suscripcion-${lleno ? 'lleno' : 'cerca'}-${limite}`,
            origen: 'SUSCRIPCION',
            severidad: lleno ? 'alta' : 'baja',
            titulo: lleno
              ? 'Llegaste al límite de animales del plan'
              : 'Te estás acercando al límite del plan',
            detalle: `${actual} de ${limite} animales cargados.`,
            fecha: hoy,
          }];
        }

        /**
         * Aviso de vencimiento del plan. Entra en la ventana de
         * `DIAS_AVISO_VENCIMIENTO` y también una vez vencido.
         *
         * El id incluye el estado (`vencido` / `porVencer`) igual que los avisos
         * de agenda incluyen la urgencia: cuando el plan pasa de "por vencer" a
         * "vencido" cambia de id y vuelve a aparecer sin leer. Es a propósito —
         * es el momento en que dejó de ser un recordatorio y pasó a ser un
         * corte de acceso.
         */
        const vencimiento = susRes.data?.fecha_vencimiento ?? null;
        const urgencia = urgenciaSuscripcion(vencimiento, hoy);

        if (urgencia === 'vencida' || (esAdmin && urgencia === 'porVencer')) {
          const vencido = urgencia === 'vencida';
          deSuscripcion = [...deSuscripcion, {
            id: `suscripcion-${vencido ? 'vencido' : 'porVencer'}-${vencimiento}`,
            origen: 'SUSCRIPCION',
            severidad: vencido ? 'alta' : 'media',
            titulo: vencido ? 'El plan de este campo venció' : 'Tu plan está por vencer',
            detalle: `${textoVencimiento(vencimiento, hoy)}. Entrá a Mi Plan para regularizarlo.`,
            fecha: vencimiento ?? hoy,
          }];
        }
      }

      const todos = [...deTareas, ...dePartos, ...deSanidad, ...deSuscripcion].sort((a, b) => {
        // Lo vencido primero; dentro de cada grupo, lo más viejo arriba.
        const peso = { alta: 0, media: 1, baja: 2 } as const;
        if (peso[a.severidad] !== peso[b.severidad]) {
          return peso[a.severidad] - peso[b.severidad];
        }
        return a.fecha.localeCompare(b.fecha);
      });

      setAvisos(todos);
      setLeidas(leerLeidas(claveLeidas(userId, establecimientoId)));
      setLoading(false);
    },
    [],
  );

  /**
   * Guarda exactamente los avisos vigentes: los ids viejos se descartan solos
   * en vez de acumularse en el navegador para siempre.
   */
  const marcarTodasLeidas = useCallback(
    (establecimientoId: string, userId: string): void => {
      const ids = avisos.map((a) => a.id);
      setLeidas(ids);
      try {
        localStorage.setItem(claveLeidas(userId, establecimientoId), JSON.stringify(ids));
      } catch {
        // Sin localStorage el aviso vuelve a aparecer en la próxima carga.
        // Molesto, pero no rompe nada.
      }
    },
    [avisos],
  );

  const noLeidas = avisos.filter((a) => !leidas.includes(a.id)).length;

  return { avisos, noLeidas, loading, fetchNotificaciones, marcarTodasLeidas };
}
