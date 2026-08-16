// Sanidad vencida: qué animales pasaron el plazo de su última vacunación o
// desparasitación.
//
// Es distinto de la agenda a propósito. La agenda muestra lo que ALGUIEN se
// acordó de cargar; esto muestra lo que NADIE se acordó, derivándolo del
// historial de eventos que ya existe.
//
// Lógica pura y sin React: se puede ejercitar desde un script con datos
// ficticios, sin levantar la UI.
import dayjs from 'dayjs';
import type { Caballo, Evento } from './types';

export type TipoSanidad = 'VACUNACION' | 'DESPARASITACION';

export const TIPOS_SANIDAD: TipoSanidad[] = ['VACUNACION', 'DESPARASITACION'];

/**
 * Cada cuántos días se considera vencida cada práctica.
 *
 * SUPUESTO A CONFIRMAR con el equipo: 12 meses para vacunación y 4 meses para
 * desparasitación, que es la práctica más citada para equinos. Varía por
 * establecimiento y por vacuna (la de influenza suele ser semestral). Está
 * acá, en un solo lugar, justamente para que cambiarlo sea una línea — y
 * para que el día que se vuelva configurable por campo se sepa qué reemplazar.
 *
 * El criterio al elegirlos fue pecar de largo antes que de corto: una lista
 * que grita todos los días se deja de mirar.
 */
export const PLAZOS_SANIDAD: Record<TipoSanidad, number> = {
  VACUNACION: 365,
  DESPARASITACION: 120,
};

export const LABEL_SANIDAD: Record<TipoSanidad, string> = {
  VACUNACION: 'Vacunación',
  DESPARASITACION: 'Desparasitación',
};

export interface EstadoSanidad {
  caballoId: string;
  caballoNombre: string;
  tipo: TipoSanidad;
  /** Fecha del último evento de ese tipo, o null si nunca se registró uno. */
  ultimaFecha: string | null;
  /** Días transcurridos desde esa fecha. null cuando no hay registro. */
  diasDesde: number | null;
  /** Hay registro y pasó el plazo. */
  vencida: boolean;
  /**
   * Nunca se registró la práctica. NO es lo mismo que vencida: un campo que
   * recién empieza a usar CabalData no tiene historial cargado, y tratar eso
   * como "42 animales vencidos" sería mentirle al usuario.
   */
  sinRegistro: boolean;
}

type EventoSanidad = Pick<Evento, 'caballo_id' | 'tipo' | 'fecha_evento'>;

/**
 * Cruza animales con su historial sanitario. Los `caballos` que se pasen ya
 * tienen que venir filtrados por esCaballoActivo(): a un animal vendido o
 * muerto no le corresponde vacuna.
 */
export function calcularSanidad(
  caballos: Pick<Caballo, 'id' | 'nombre'>[],
  eventos: EventoSanidad[],
): EstadoSanidad[] {
  // Última fecha por (animal, práctica). No se confía en el orden con que
  // vino la query: se calcula el máximo explícitamente.
  const ultima = new Map<string, string>();
  for (const e of eventos) {
    if (!e.caballo_id) continue;
    const clave = `${e.caballo_id}|${e.tipo}`;
    const previa = ultima.get(clave);
    // Formato YYYY-MM-DD: comparar como texto equivale a comparar fechas.
    if (previa === undefined || e.fecha_evento > previa) {
      ultima.set(clave, e.fecha_evento);
    }
  }

  const hoy = dayjs().startOf('day');
  const resultado: EstadoSanidad[] = [];

  for (const c of caballos) {
    for (const tipo of TIPOS_SANIDAD) {
      const ultimaFecha = ultima.get(`${c.id}|${tipo}`) ?? null;
      const diasDesde = ultimaFecha
        ? hoy.diff(dayjs(ultimaFecha + 'T00:00:00'), 'day')
        : null;

      resultado.push({
        caballoId: c.id,
        caballoNombre: c.nombre,
        tipo,
        ultimaFecha,
        diasDesde,
        vencida: diasDesde !== null && diasDesde > PLAZOS_SANIDAD[tipo],
        sinRegistro: ultimaFecha === null,
      });
    }
  }

  return resultado;
}

/** Sólo lo vencido, de lo más atrasado a lo menos. */
export function soloVencidas(estados: EstadoSanidad[]): EstadoSanidad[] {
  return estados
    .filter((e) => e.vencida)
    .sort((a, b) => (b.diasDesde ?? 0) - (a.diasDesde ?? 0));
}

/** Cuántos animales distintos no tienen ningún registro de ninguna práctica. */
export function animalesSinRegistro(estados: EstadoSanidad[]): number {
  const porAnimal = new Map<string, boolean>();
  for (const e of estados) {
    const previo = porAnimal.get(e.caballoId);
    porAnimal.set(e.caballoId, (previo ?? true) && e.sinRegistro);
  }
  return [...porAnimal.values()].filter(Boolean).length;
}

/** Texto del atraso, en la unidad que se entiende sin hacer cuentas. */
export function textoAtraso(dias: number): string {
  if (dias < 60) return `hace ${dias} días`;
  const meses = Math.floor(dias / 30);
  if (meses < 24) return `hace ${meses} meses`;
  return `hace ${Math.floor(meses / 12)} años`;
}
