// El PARTO ESTIMADO de una yegua — PURO, sin React ni Supabase. Lo ejercita
// `scripts/verificar-parto.ts`.
//
// Portado de RodeoControl (pedido de Gero, 11/12/2026): allá el armador único
// es `filaAgendaParto` (`ggc/supabase/functions/_shared/datosReproduccion.ts`),
// las ventanas de aviso viven en `ggc/src/utils/avisos.ts` y la agrupación de
// la Agenda en `ggc/src/utils/agendaGrupos.ts`. Lo que cambia acá es el
// animal: una yegua gesta ~340 días (no los 283 de la vaca) y se le cuentan
// hasta 11 meses.
//
// La idea es la misma: al cargar un TACTO o una PREÑEZ con resultado
// "Preñada", la app anota sola en la Agenda una tarea "Parto: <yegua>" para el
// día estimado. Nadie tiene que hacer la cuenta ni acordarse de anotarla.
//
// Todas las fechas son `YYYY-MM-DD` y se cuentan en UTC (`masDias` de
// agenda.ts): nunca se pasa por la hora local, que corre el día.

import { diasEntre, masDias } from './agenda';
import { efectoEnEstadoReproductivo, esCaballoActivo } from './types';
import type { AgendaItem, Caballo, Evento, SexoCaballo, TipoEvento } from './types';

/**
 * Días de gestación de una yegua. Es el número del relevamiento (Actividad
 * N° 2, objetivo de Agenda y Alertas) y el promedio que se usa en la práctica:
 * la gestación equina va de ~320 a ~360 días, así que la fecha es una
 * ESTIMACIÓN y la tarea lo dice.
 */
export const DIAS_GESTACION = 340;

/**
 * Cuántos días es un "mes" de gestación al pasar los meses del tacto a una
 * fecha de servicio. Mismo número que RodeoControl (`DIAS_POR_MES_GESTACION`).
 */
export const DIAS_POR_MES_GESTACION = 30.4;

/** Hasta cuántos meses se ofrecen: a los 11 la yegua está pariendo. */
export const MAX_MESES_GESTACION = 11;

/** Las opciones del desplegable "Meses de gestación": 1 mes … 11 meses. */
export const OPCIONES_MESES_GESTACION = Array.from({ length: MAX_MESES_GESTACION }, (_, i) => ({
  value: String(i + 1),
  label: i === 0 ? '1 mes' : `${i + 1} meses`,
}));

/** El `tipo` de la fila de `agenda`. Mismo valor que en RodeoControl. */
export const TIPO_PARTO_ESTIMADO = 'PARTO_ESTIMADO';

/**
 * Cuándo se avisa un parto en la CAMPANA: desde 45 días antes y hasta 30
 * después (RodeoControl, `DIAS_AVISO_PARTO_ANTES` / `_DESPUES`).
 *
 * Sin esta ventana la campana queda inservible: un tacto de diez yeguas anota
 * diez partos a once meses, y contados desde el tacto el número de arriba
 * arranca alto y no baja nunca. El aviso vive sólo alrededor de la fecha:
 * entra a mes y medio de parir, que es cuando hay algo que preparar, y sale un
 * mes después, cuando ya pasó lo que tenía que pasar.
 *
 * Esto filtra la campana nada más. En la Agenda se ven todos, siempre: es la
 * pantalla a la que se entra a propósito a mirar qué viene.
 */
export const DIAS_AVISO_PARTO_ANTES = 45;
/** Pasado este atraso, un parto estimado no es "por parir": es un parto sin registrar. */
export const DIAS_AVISO_PARTO_DESPUES = 30;

/**
 * El aviso previo (`agenda.dias_anticipacion`) con que se anota la tarea: el
 * parto entra en "Tareas que necesitan atención" de Inicio una semana antes,
 * que es la ventana de los "próximos 7 días" del Inicio de RodeoControl.
 */
export const ANTICIPACION_PARTO = 7;

/**
 * ¿Este evento deja PREÑADA a la yegua? Es lo que dispara el parto estimado.
 *
 * No es una regla nueva: le pregunta a `efectoEnEstadoReproductivo()`, la
 * única fuente de qué evento deja a una yegua preñada (TACTO o PREÑEZ con
 * resultado "Preñada", sólo hembras). Se le pasa `estadoActual: null` a
 * propósito: re-confirmar a una que ya figuraba preñada no CAMBIA su estado,
 * pero sí trae una estimación más fresca del parto.
 */
export const dejaPrenada = (
  tipo: TipoEvento,
  sexo: SexoCaballo,
  resultado: string | null | undefined,
): boolean => {
  const efecto = efectoEnEstadoReproductivo(tipo, { sexo, estadoActual: null, resultado });
  return efecto.cambia && efecto.estado === 'PREÑADA';
};

/** Los meses de gestación si son un número de 0 (exclusivo) a 11, o `null`. */
export function mesesGestacionValidos(v: unknown): number | null {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN;
  return Number.isFinite(n) && n > 0 && n <= MAX_MESES_GESTACION ? n : null;
}

/**
 * Los meses de gestación que quedaron guardados en un evento, leídos a prueba
 * de basura del jsonb (como `datosAnemiaDe`), o `null`.
 */
export function mesesDeEvento(datosExtra: unknown): number | null {
  if (!datosExtra || typeof datosExtra !== 'object') return null;
  return mesesGestacionValidos((datosExtra as Record<string, unknown>).meses_gestacion);
}

/** "1 mes de gestación" / "4 meses de gestación". */
export const textoGestacion = (meses: number): string =>
  `${meses === 1 ? '1 mes' : `${meses} meses`} de gestación`;

const esFecha = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}/.test(s);

/**
 * La fecha de servicio que se deduce de un diagnóstico con `meses` de
 * gestación hecho el día `fechaEvento`: `fecha − round(meses × 30,4)` días.
 */
export function fechaServicioPorGestacion(fechaEvento: string, meses: unknown): string | null {
  const m = mesesGestacionValidos(meses);
  if (m === null || !esFecha(fechaEvento)) return null;
  return masDias(fechaEvento.slice(0, 10), -Math.round(m * DIAS_POR_MES_GESTACION));
}

/** El parto estimado: 340 días desde la fecha de servicio. */
export const fechaPartoEstimado = (fechaServicio: string): string =>
  masDias(fechaServicio.slice(0, 10), DIAS_GESTACION);

/**
 * El SERVICIO que puede haber dejado preñada a la yegua al día del
 * diagnóstico: el último cargado ese día o antes, dentro de los 340 días
 * previos (uno más viejo no puede ser de esta preñez) y posterior al último
 * PARTO (uno anterior es de la cría que ya nació). `null` si no hay.
 *
 * Es la adaptación a CabalData del `fechaServicio` de RodeoControl: allá la
 * fecha de servicio es una columna del animal; acá no hay columna y el dato
 * está en el historial, que es de donde se lee.
 */
export function servicioVigente(
  eventos: Pick<Evento, 'tipo' | 'fecha_evento'>[],
  fechaDiagnostico: string,
): string | null {
  const dia = fechaDiagnostico.slice(0, 10);
  const hasta = (e: Pick<Evento, 'fecha_evento'>) => e.fecha_evento.slice(0, 10) <= dia;
  const ultimoParto = eventos
    .filter((e) => e.tipo === 'PARTO' && hasta(e))
    .map((e) => e.fecha_evento.slice(0, 10))
    .sort()
    .pop() ?? null;
  const servicios = eventos
    .filter((e) => e.tipo === 'SERVICIO' && hasta(e))
    .map((e) => e.fecha_evento.slice(0, 10))
    .filter((f) => diasEntre(f, dia) <= DIAS_GESTACION)
    .filter((f) => ultimoParto === null || f > ultimoParto)
    .sort();
  return servicios.pop() ?? null;
}

export type OrigenEstimacion = 'meses' | 'servicio';

export interface EstimacionParto {
  /** El día estimado del parto, `YYYY-MM-DD`. */
  fecha: string;
  /** De dónde salió: lo dice el formulario y la descripción de la tarea. */
  desde: OrigenEstimacion;
  /** La fecha de servicio usada para la cuenta (deducida o cargada). */
  servicio: string;
}

/**
 * De dónde sale el parto estimado, o `null` si no hay de dónde sacarlo.
 *
 * **Los meses que eligió el veterinario mandan sobre el servicio cargado.**
 * En RodeoControl la fecha de servicio de la vaca la deduce la base del mismo
 * tacto, así que allá son el mismo dato. Acá no: la yegua puede tener dos
 * servicios en la temporada y el último no es necesariamente el que prendió.
 * Lo que el veterinario acaba de ver en el tacto es lo más fresco que hay; el
 * servicio cargado es el respaldo cuando no eligió meses.
 */
export function estimarParto(e: {
  fechaEvento: string;
  mesesGestacion?: unknown;
  /** El servicio vigente (`servicioVigente`), si hay. */
  fechaServicio?: string | null;
}): EstimacionParto | null {
  const porMeses = fechaServicioPorGestacion(e.fechaEvento, e.mesesGestacion);
  if (porMeses) return { fecha: fechaPartoEstimado(porMeses), desde: 'meses', servicio: porMeses };
  if (esFecha(e.fechaServicio)) {
    const servicio = e.fechaServicio.slice(0, 10);
    return { fecha: fechaPartoEstimado(servicio), desde: 'servicio', servicio };
  }
  return null;
}

/** `dd/mm/aaaa`, partiendo el texto: sin `Date` no hay huso que corra el día. */
const ddmmaaaa = (iso: string) => {
  const [a, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
};

/** La fila de `agenda` del parto estimado. Misma forma que inserta `useAgenda`. */
export interface FilaAgendaParto {
  establecimiento_id: string;
  caballo_id: string;
  titulo: string;
  descripcion: string;
  fecha_programada: string;
  tipo: typeof TIPO_PARTO_ESTIMADO;
  dias_anticipacion: number;
  completado: false;
}

/**
 * La tarea "Parto: <yegua>" para la Agenda, o `null` si no hay de dónde sacar
 * la fecha (sin meses ni servicio).
 *
 * **Es el ÚNICO armador del recordatorio de parto** (como `filaAgendaParto` en
 * RodeoControl): lo usan la ficha y Eventos Masivos. Con dos, el mismo tacto
 * cargado de a uno y en lote anotaría el parto en dos días distintos.
 *
 * La descripción dice de dónde salió la fecha y que es estimada: dentro de
 * diez meses nadie se acuerda de cómo se calculó, y una fecha que parece
 * exacta y no lo es hace que se baje la guardia la semana anterior.
 */
export function filaAgendaParto(e: {
  campoId: string;
  caballoId: string;
  nombre: string;
  fechaEvento: string;
  mesesGestacion?: unknown;
  fechaServicio?: string | null;
}): FilaAgendaParto | null {
  const est = estimarParto(e);
  if (!est) return null;
  const meses = mesesGestacionValidos(e.mesesGestacion);
  const origen = est.desde === 'meses' && meses !== null
    ? `del tacto del ${ddmmaaaa(e.fechaEvento)}, con ${textoGestacion(meses)}`
    : `del servicio del ${ddmmaaaa(est.servicio)}`;
  return {
    establecimiento_id: e.campoId,
    caballo_id: e.caballoId,
    titulo: `Parto: ${e.nombre}`,
    descripcion: `Fecha estimada: ${DIAS_GESTACION} días desde la fecha de servicio, calculada a partir ${origen}. Puede adelantarse o atrasarse unas semanas.`,
    fecha_programada: est.fecha,
    tipo: TIPO_PARTO_ESTIMADO,
    dias_anticipacion: ANTICIPACION_PARTO,
    completado: false,
  };
}

// ---------------------------------------------------------------------------
// Cómo se leen los partos anotados
// ---------------------------------------------------------------------------

export const esParto = (t: { tipo?: string | null }): boolean => t.tipo === TIPO_PARTO_ESTIMADO;

/**
 * El parto ya no aplica si la yegua existe y no está preñada (parió, quedó
 * vacía, se vendió, se murió). Si la yegua no aparece en la lista (todavía sin
 * cargar), el parto se queda: esconder algo por falta de datos es peor que
 * mostrar uno de más. Misma regla que `partoYaNoAplica` de RodeoControl.
 *
 * No se borra ni se completa solo a propósito: queda en la Agenda y la
 * pantalla ofrece "Marcarlos como hechos". Un tacto cargado por error que la
 * deja vacía no tiene por qué llevarse el recordatorio para siempre.
 */
export function partoYaNoAplica(
  t: Pick<AgendaItem, 'tipo' | 'caballo_id'>,
  caballosPorId: Map<string, Pick<Caballo, 'estado' | 'estado_reproductivo'>>,
): boolean {
  if (!esParto(t) || !t.caballo_id) return false;
  const c = caballosPorId.get(t.caballo_id);
  return !!c && (!esCaballoActivo(c) || c.estado_reproductivo !== 'PREÑADA');
}

/** El índice que piden `partoYaNoAplica` y la Agenda. */
export const indexarCaballos = <T extends { id: string }>(caballos: T[]): Map<string, T> =>
  new Map(caballos.map((c) => [c.id, c]));

/**
 * ¿Este parto pendiente entra en la ventana de la campana? De 30 días atrás a
 * 45 adelante (ver `DIAS_AVISO_PARTO_ANTES`).
 */
export function partoEnVentanaDeAviso(fecha: string, hoy: string): boolean {
  const dif = diasEntre(hoy, fecha);
  return dif >= -DIAS_AVISO_PARTO_DESPUES && dif <= DIAS_AVISO_PARTO_ANTES;
}

/**
 * Los partos que van en la CAMPANA: pendientes, de yeguas que siguen preñadas
 * y dentro de la ventana de aviso. Ordenados por fecha.
 *
 * La campana los suma como UN aviso, no uno por yegua (RodeoControl,
 * `calcularAvisos`): responde "¿cuántas cosas tengo que atender?", y una
 * paridera de diez yeguas es una sola.
 */
export function partosParaAvisar<T extends Pick<AgendaItem, 'tipo' | 'caballo_id' | 'completado' | 'fecha_programada'>>(
  tareas: T[],
  caballosPorId: Map<string, Pick<Caballo, 'estado' | 'estado_reproductivo'>>,
  hoy: string,
): T[] {
  return tareas
    .filter((t) => !t.completado && esParto(t))
    .filter((t) => !partoYaNoAplica(t, caballosPorId))
    .filter((t) => partoEnVentanaDeAviso(t.fecha_programada, hoy))
    .sort((a, b) => a.fecha_programada.localeCompare(b.fecha_programada));
}

/** ¿Pasó más de un mes y nadie cargó el parto? Ya no es "por parir". */
export const partoSinRegistrar = (fecha: string, hoy: string): boolean =>
  diasEntre(hoy, fecha) < -DIAS_AVISO_PARTO_DESPUES;

/** `"1 yegua"` / `"12 yeguas"`. */
export const yeguas = (n: number): string => `${n} ${n === 1 ? 'yegua' : 'yeguas'}`;

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

const ddmm = (iso: string) => {
  const [, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}`;
};

const diaSemana = (iso: string) => {
  const [a, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d)).getUTCDay();
};

/** El lunes de la semana de `iso`. */
const lunesDe = (iso: string) => masDias(iso, -((diaSemana(iso) + 6) % 7));

export interface GrupoPartos<T> {
  clave: string;
  titulo: string;
  /** "Entre el 24/11 y el 30/11". */
  detalle: string;
  atrasado: boolean;
  tareas: T[];
}

export interface PartosAgrupados<T> {
  /** Atrasados más de 30 días: la yegua tendría que haber parido y el parto no está cargado. */
  sinRegistrar: T[];
  grupos: GrupoPartos<T>[];
}

/**
 * Los partos pendientes agrupados, como la Agenda de RodeoControl
 * (`agruparPartos`). Aparte de las tareas comunes porque se leen distinto: a
 * once meses no son "algo para hacer", son "lo que viene en la paridera".
 *  - atrasados del último mes → "Tendrían que haber parido";
 *  - de hoy a 45 días → por semana (la misma ventana de la campana);
 *  - más lejos → por mes;
 *  - atrasados más de un mes → `sinRegistrar`.
 */
export function agruparPartos<T extends { fecha_programada: string }>(
  partos: T[],
  hoy: string,
): PartosAgrupados<T> {
  const techoSemanas = masDias(hoy, DIAS_AVISO_PARTO_ANTES);
  const lunesHoy = lunesDe(hoy);
  const sinRegistrar: T[] = [];
  const porClave = new Map<string, GrupoPartos<T>>();

  const ordenados = [...partos].sort((a, b) => a.fecha_programada.localeCompare(b.fecha_programada));
  for (const t of ordenados) {
    const f = t.fecha_programada.slice(0, 10);
    if (partoSinRegistrar(f, hoy)) { sinRegistrar.push(t); continue; }
    let clave: string;
    let titulo: string;
    let detalle: string;
    let atrasado = false;
    if (f < hoy) {
      clave = 'atrasados';
      titulo = 'Tendrían que haber parido';
      detalle = 'El parto estimado ya pasó y no está cargado.';
      atrasado = true;
    } else if (f <= techoSemanas) {
      const lunes = lunesDe(f);
      const domingo = masDias(lunes, 6);
      const semanas = diasEntre(lunesHoy, lunes) / 7;
      clave = `s-${lunes}`;
      titulo = semanas === 0 ? 'Esta semana' : semanas === 1 ? 'La semana que viene' : `Semana del ${ddmm(lunes)}`;
      detalle = `Entre el ${ddmm(lunes < hoy ? hoy : lunes)} y el ${ddmm(domingo)}`;
    } else {
      const [a, m] = f.split('-');
      clave = `m-${a}-${m}`;
      titulo = `${MESES[Number(m) - 1]}${a === hoy.slice(0, 4) ? '' : ` ${a}`}`;
      detalle = 'Más adelante';
    }
    const g = porClave.get(clave) ?? { clave, titulo, detalle, atrasado, tareas: [] };
    g.tareas.push(t);
    porClave.set(clave, g);
  }
  return { sinRegistrar, grupos: [...porClave.values()] };
}
