// Cómo se lee la AGENDA — PURO, sin React ni Supabase. Lo ejercita
// `scripts/verificar-agenda.ts`.
//
// Rediseño del 26/11/2026, tomado de la Agenda de RodeoControl
// (`/home/gg/ggc/src/utils/agendaGrupos.ts`). Lo que se viene a preguntar a
// esta pantalla es "¿qué tengo atrasado y qué hay hoy?", y una lista plana
// ordenada por fecha obligaba a leer las fechas una por una para contestarlo.
// Ahora las tareas van en secciones por CERCANÍA: Atrasadas · Hoy · Mañana ·
// Esta semana · Más adelante.
//
// Todas las fechas son `YYYY-MM-DD` y se comparan como texto o por días
// enteros en UTC: nunca se pasa por la hora local, que corre el día.

/** Días enteros de `desde` a `hasta` (los dos `YYYY-MM-DD`). */
export function diasEntre(desde: string, hasta: string): number {
  const utc = (iso: string) => {
    const [a, m, d] = iso.slice(0, 10).split('-').map(Number);
    return Date.UTC(a, m - 1, d);
  };
  return Math.round((utc(hasta) - utc(desde)) / 86_400_000);
}

/** `iso` más `n` días, en `YYYY-MM-DD`. */
export function masDias(iso: string, n: number): string {
  const [a, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10);
}

const DIAS_CORTOS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

const diaDeSemana = (iso: string): number => {
  const [a, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d)).getUTCDay();
};

/** `dd/mm`, o `dd/mm/aaaa` si es de otro año: sin el año, "03/01" es ambiguo en diciembre. */
const ddmm = (iso: string, hoy: string): string => {
  const [a, m, d] = iso.slice(0, 10).split('-');
  return a === hoy.slice(0, 4) ? `${d}/${m}` : `${d}/${m}/${a}`;
};

export type TonoFecha = 'atrasada' | 'hoy' | 'normal';

/**
 * La fecha dicha en palabras: "Atrasada 2 días", "Hoy", "Mañana", "Jue 27/11".
 *
 * El TONO es lo que pinta el renglón (rojo, naranja, gris), pero nunca va solo:
 * el texto dice lo mismo con palabras.
 */
export function describirFecha(fecha: string, hoy: string): { texto: string; tono: TonoFecha } {
  const dif = diasEntre(hoy, fecha);
  if (dif < 0) {
    return { texto: `Atrasada ${-dif} ${dif === -1 ? 'día' : 'días'}`, tono: 'atrasada' };
  }
  if (dif === 0) return { texto: 'Hoy', tono: 'hoy' };
  if (dif === 1) return { texto: 'Mañana', tono: 'normal' };
  return { texto: `${DIAS_CORTOS[diaDeSemana(fecha)]} ${ddmm(fecha, hoy)}`, tono: 'normal' };
}

export interface GruposTareas<T> {
  atrasadas: T[];
  hoy: T[];
  manana: T[];
  /** De pasado mañana a 7 días: "esta semana" contada desde HOY, no desde el lunes. */
  semana: T[];
  masAdelante: T[];
}

/**
 * Las tareas por cercanía, cada sección ordenada por fecha.
 *
 * "Esta semana" son los próximos siete días y no la semana del calendario: el
 * domingo a la noche, "esta semana" de lunes a domingo tendría un solo día, y
 * lo del martes caería en "Más adelante" aunque sea pasado mañana.
 */
export function agruparTareas<T extends { fecha_programada: string }>(
  tareas: T[],
  hoy: string,
): GruposTareas<T> {
  const g: GruposTareas<T> = { atrasadas: [], hoy: [], manana: [], semana: [], masAdelante: [] };
  const ordenadas = [...tareas].sort((a, b) => a.fecha_programada.localeCompare(b.fecha_programada));
  for (const t of ordenadas) {
    const dif = diasEntre(hoy, t.fecha_programada);
    if (dif < 0) g.atrasadas.push(t);
    else if (dif === 0) g.hoy.push(t);
    else if (dif === 1) g.manana.push(t);
    else if (dif <= 7) g.semana.push(t);
    else g.masAdelante.push(t);
  }
  return g;
}

/**
 * El estado del día en una línea, abajo del título: "2 atrasadas · 3 para hoy".
 *
 * Se calcula sobre las PENDIENTES y no depende del buscador: es "cómo estoy
 * hoy", no "qué estoy mirando". Sin nada para hoy se dice con palabras ("Nada
 * para hoy"), no con un cero.
 */
export function resumenDelDia(pendientes: { fecha_programada: string }[], hoy: string): string {
  const atrasadas = pendientes.filter((t) => t.fecha_programada < hoy).length;
  const deHoy = pendientes.filter((t) => t.fecha_programada === hoy).length;
  const partes: string[] = [];
  if (atrasadas > 0) partes.push(`${atrasadas} ${atrasadas === 1 ? 'atrasada' : 'atrasadas'}`);
  partes.push(deHoy === 0 ? 'Nada para hoy' : `${deHoy} para hoy`);
  return partes.join(' · ');
}

export type FechaRapida = 'hoy' | 'manana' | 'semana' | 'otra';

/** La fecha de cada botón de "¿Para cuándo?". */
export function fechaDeRapida(rapida: Exclude<FechaRapida, 'otra'>, hoy: string): string {
  return rapida === 'hoy' ? hoy : rapida === 'manana' ? masDias(hoy, 1) : masDias(hoy, 7);
}

/**
 * Qué botón queda marcado al EDITAR una tarea: el que corresponde a su fecha,
 * o "Otra fecha" si no es ninguno de los tres. Sin esto, abrir una tarea de
 * mañana para corregirle el título la mostraba como de "otra fecha".
 */
export function rapidaDeFecha(fecha: string, hoy: string): FechaRapida {
  if (fecha === hoy) return 'hoy';
  if (fecha === masDias(hoy, 1)) return 'manana';
  if (fecha === masDias(hoy, 7)) return 'semana';
  return 'otra';
}

/**
 * "Pasar a mañana": una ATRASADA pasa a mañana, no a "su fecha + 1" —eso la
 * dejaría atrasada igual, y el botón parecería no hacer nada—. Una de hoy o
 * futura se corre un día.
 */
export function pasarUnDia(fecha: string, hoy: string): string {
  return masDias(fecha < hoy ? hoy : fecha, 1);
}
