// Datos DERIVADOS de la ficha del caballo: edad, estado sanitario y el
// resumen de la columna derecha.
//
// Lógica pura, sin React: se ejercita desde scripts/verificar-ficha.ts.
//
// Todo lo de acá se CALCULA a partir de lo que ya está en la base. Ninguna de
// estas cifras es una columna nueva, y ninguna se inventa cuando falta el
// dato: si no hay con qué calcularla, devuelve null y la vista muestra un
// guión. Un "0 días" o un "al día" fabricado sobre la nada es peor que un
// campo vacío, porque el que lo lee no tiene forma de saber que es mentira.
import dayjs from 'dayjs';
import { PLAZOS_SANIDAD } from './sanidad';
import type { TipoSanidad } from './sanidad';
import type { Evento } from './types';

/**
 * Edad en texto, como la diría alguien en el campo.
 *
 * Hasta el año va en meses: decir "0 años" de un potrillo de tres meses no
 * sirve para nada, y en un tambo o un haras la edad de los chicos se cuenta
 * justamente en meses.
 */
export function edadDe(fechaNacimiento: string | null | undefined, hoy = dayjs()): string | null {
  if (!fechaNacimiento) return null;
  const nacio = dayjs(fechaNacimiento);
  if (!nacio.isValid() || nacio.isAfter(hoy)) return null;

  const anios = hoy.diff(nacio, 'year');
  if (anios >= 1) return `${anios} ${anios === 1 ? 'año' : 'años'}`;

  const meses = hoy.diff(nacio, 'month');
  if (meses >= 1) return `${meses} ${meses === 1 ? 'mes' : 'meses'}`;

  const dias = hoy.diff(nacio, 'day');
  return `${dias} ${dias === 1 ? 'día' : 'días'}`;
}

/** La fecha del último evento de ese tipo, o null si nunca hubo. */
export function ultimoEventoDe(
  eventos: Evento[],
  tipo: Evento['tipo'],
): string | null {
  const delTipo = eventos
    .filter((e) => e.tipo === tipo)
    .map((e) => e.fecha_evento)
    .filter((f): f is string => typeof f === 'string' && f !== '');

  if (delTipo.length === 0) return null;
  // Formato ISO: comparar como texto equivale a comparar fechas.
  return delTipo.sort((a, b) => b.localeCompare(a))[0];
}

export interface EstadoPractica {
  ultima: string | null;
  /**
   * `null` cuando NUNCA se registró la práctica. No es lo mismo que "vencida":
   * un campo que recién empieza no tiene historial, y marcarle todo en rojo es
   * decirle que está mal cuando en realidad no sabemos nada. Es la misma regla
   * que ya aplica `sanidad.ts` en el dashboard.
   */
  vencida: boolean | null;
  diasDesde: number | null;
}

export function estadoDePractica(
  eventos: Evento[],
  tipo: TipoSanidad,
  hoy = dayjs(),
): EstadoPractica {
  const ultima = ultimoEventoDe(eventos, tipo);
  if (!ultima) return { ultima: null, vencida: null, diasDesde: null };

  const dias = hoy.diff(dayjs(ultima), 'day');
  return { ultima, vencida: dias > PLAZOS_SANIDAD[tipo], diasDesde: dias };
}

export interface ResumenFicha {
  eventosDelMes: number;
  /**
   * Días que el animal lleva en su potrero actual.
   *
   * Es null cuando no tiene potrero asignado, o cuando la fecha todavía no
   * está (la columna la agrega la migración 011). Un "0 días en el potrero"
   * para un animal sin potrero sería falso, y quien lo lee no tendría cómo
   * darse cuenta.
   */
  diasEnPotrero: number | null;
  /** Fecha del próximo evento programado en la agenda, si hay alguno. */
  proximaTarea: string | null;
}

/**
 * Las tres cifras de la tarjeta "Resumen".
 *
 * `proximasFechas` son las fechas de la agenda pendiente de ESTE animal: la
 * ficha no sabe leer la agenda, se la pasa la vista.
 */
export function resumenDeFicha(
  eventos: Evento[],
  /** `caballos.potrero_desde`, que escribe el trigger de la migración 011. */
  potreroDesde: string | null | undefined,
  proximasFechas: string[],
  hoy = dayjs(),
): ResumenFicha {
  const desde = hoy.startOf('month');
  const eventosDelMes = eventos.filter((e) => {
    const f = dayjs(e.fecha_evento);
    return f.isValid() && !f.isBefore(desde) && !f.isAfter(hoy.endOf('month'));
  }).length;

  const entroAlPotrero = potreroDesde ? dayjs(potreroDesde) : null;
  const diasEnPotrero = entroAlPotrero && entroAlPotrero.isValid()
      && !entroAlPotrero.isAfter(hoy)
    ? hoy.diff(entroAlPotrero, 'day')
    : null;

  // De las pendientes, la más cercana. Ya vienen filtradas a las de este
  // animal y sin completar.
  const futuras = proximasFechas
    .filter((f) => dayjs(f).isValid())
    .sort((a, b) => a.localeCompare(b));

  return {
    eventosDelMes,
    diasEnPotrero,
    proximaTarea: futuras[0] ?? null,
  };
}

/** dd/mm/aaaa, o un guión. Mediodía para que el huso no corra el día. */
export const fechaCorta = (iso: string | null | undefined): string => {
  if (!iso) return '—';
  const d = dayjs(iso.length === 10 ? `${iso}T12:00:00` : iso);
  return d.isValid() ? d.format('DD/MM/YYYY') : '—';
};
