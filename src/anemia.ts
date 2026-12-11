// El análisis de ANEMIA INFECCIOSA EQUINA (AIE) — PURO, sin React.
// Se ejercita desde scripts/verificar-anemia.ts.
//
// Qué es, para quien no es veterinario: la AIE es un virus que se contagia por
// tábanos y por agujas, no tiene vacuna ni cura, y el animal infectado queda
// portador de por vida. Por eso no se "trata": se ANALIZA. La prueba oficial en
// Argentina es la de Coggins (inmunodifusión en agar, Res. SENASA 617/2005,
// anexo II, 2.1.7) y la hace un laboratorio de la red oficial sobre sangre que
// extrae un veterinario acreditado. El certificado negativo vale 60 días desde
// la extracción para mover al animal (15 para entrar a la Patagonia, que es
// zona libre). Un positivo lo comunica el laboratorio al SENASA, y el animal
// tiene que quedar aislado.
//
// El estado de la ficha (Al día / Positivo / Vencido) se DERIVA del último
// análisis, nunca se guarda: una columna se desincronizaría el día 61 sin que
// nadie la toque.
import dayjs from 'dayjs';
import type { Evento } from './types';

/**
 * Cuántos días vale un análisis negativo, contados desde la EXTRACCIÓN.
 *
 * Es el plazo de SENASA para mover un equino ("test diagnóstico negativo
 * dentro de los 60 días posteriores a la fecha de extracción de la sangre"),
 * que es para lo que se le pide el papel a un animal: un remate, una
 * competencia, una venta. Para entrar a la Patagonia son 15 días, pero eso es
 * un viaje puntual y no el estado del animal en su campo.
 */
export const PLAZO_ANEMIA_DIAS = 60;

/**
 * Los dos resultados posibles. Se guardan en `eventos.resultado` tal cual
 * —"Resultado: Negativo" en el historial— y son constantes y no literales
 * sueltos porque `situacionAnemia()` compara contra exactamente el texto que
 * escribió el desplegable. Mismo criterio que RESULTADO_PRENADA.
 */
export const RESULTADO_AIE_NEGATIVO = 'Negativo';
export const RESULTADO_AIE_POSITIVO = 'Positivo';
export const RESULTADOS_AIE = [RESULTADO_AIE_NEGATIVO, RESULTADO_AIE_POSITIVO];

export const esResultadoAnemia = (v: string | null | undefined): boolean =>
  v === RESULTADO_AIE_NEGATIVO || v === RESULTADO_AIE_POSITIVO;

/**
 * SIN_REGISTRO no es VENCIDO: un animal al que nunca se le cargó el análisis
 * no tiene uno vencido, no sabemos nada. Misma regla que `sanidad.ts`.
 */
export type EstadoAnemia = 'AL_DIA' | 'POSITIVO' | 'VENCIDO' | 'SIN_REGISTRO';

export const LABEL_ESTADO_ANEMIA: Record<EstadoAnemia, string> = {
  AL_DIA: 'Al día',
  POSITIVO: 'Positivo',
  VENCIDO: 'Vencido',
  SIN_REGISTRO: 'Sin registro',
};

/**
 * Positivo en rojo y vencido en naranja, a propósito distintos: los dos piden
 * acción, pero uno es una enfermedad sin cura y el otro un papel que hay que
 * renovar. Con el mismo color se leen como lo mismo.
 */
export const COLOR_ESTADO_ANEMIA: Record<EstadoAnemia, string> = {
  AL_DIA: 'verde',
  POSITIVO: 'red',
  VENCIDO: 'orange',
  SIN_REGISTRO: 'gray',
};

export interface SituacionAnemia {
  estado: EstadoAnemia;
  /** Fecha (de extracción) del análisis que decide el estado. */
  ultima: string | null;
  /** Último día en que ese análisis negativo vale. null si no es negativo. */
  vence: string | null;
}

type EventoAnemia = Pick<Evento, 'tipo' | 'fecha_evento' | 'resultado'>;

/**
 * El estado de AIE de UN animal, a partir de su historial.
 *
 * - Manda el ÚLTIMO análisis con resultado cargado. Un negativo posterior a un
 *   positivo es un re-análisis (un potrillo con anticuerpos de la madre, un
 *   falso positivo que el laboratorio descartó): si el positivo viejo mandara
 *   para siempre, no habría forma de corregirlo.
 * - Dos análisis el mismo día y uno positivo: manda el POSITIVO. Ante la duda,
 *   lo que hay que ver.
 * - Un positivo no vence: la AIE no se cura, el animal sigue portador.
 * - El día 60 todavía vale ("dentro de los 60 días"); vence el 61.
 * - Un análisis sin resultado no dice nada y se ignora: no autoriza a afirmar
 *   que está al día.
 */
export function situacionAnemia(eventos: EventoAnemia[], hoy = dayjs()): SituacionAnemia {
  const analisis = eventos
    .filter((e) => e.tipo === 'ANEMIA' && esResultadoAnemia(e.resultado) && e.fecha_evento)
    .sort((a, b) => {
      const porFecha = b.fecha_evento.localeCompare(a.fecha_evento);
      if (porFecha !== 0) return porFecha;
      // Mismo día: el positivo primero.
      return (b.resultado === RESULTADO_AIE_POSITIVO ? 1 : 0)
        - (a.resultado === RESULTADO_AIE_POSITIVO ? 1 : 0);
    });

  const ultimo = analisis[0];
  if (!ultimo) return { estado: 'SIN_REGISTRO', ultima: null, vence: null };

  if (ultimo.resultado === RESULTADO_AIE_POSITIVO) {
    return { estado: 'POSITIVO', ultima: ultimo.fecha_evento, vence: null };
  }

  const vence = venceAnalisis(ultimo.fecha_evento);
  const vencido = hoy.startOf('day').isAfter(dayjs(`${vence}T00:00:00`));
  return { estado: vencido ? 'VENCIDO' : 'AL_DIA', ultima: ultimo.fecha_evento, vence };
}

/** Último día en que vale un negativo extraído en esa fecha (YYYY-MM-DD). */
export const venceAnalisis = (extraccion: string): string =>
  dayjs(`${extraccion}T12:00:00`).add(PLAZO_ANEMIA_DIAS, 'day').format('YYYY-MM-DD');

const ddmmaaaa = (iso: string): string => dayjs(`${iso}T12:00:00`).format('DD/MM/YYYY');

/**
 * El aviso del formulario al cargar un NEGATIVO: hasta cuándo queda al día.
 * Si la extracción es vieja (se cargó tarde el papel de hace tres meses), lo
 * dice: "queda al día hasta" una fecha que ya pasó sería mentira.
 */
export function avisoVigencia(extraccion: string, hoy = dayjs()): string | null {
  if (!dayjs(extraccion).isValid()) return null;
  const vence = venceAnalisis(extraccion);
  return hoy.startOf('day').isAfter(dayjs(`${vence}T00:00:00`))
    ? `Con esta fecha ya está vencido: venció el ${ddmmaaaa(vence)}.`
    : `Queda al día hasta el ${ddmmaaaa(vence)}.`;
}

/**
 * La línea de detalle que va debajo del estado: de cuándo es el análisis y
 * hasta cuándo vale. Con "Al día" a secas no se sabe si quedan dos meses o dos
 * días, y es lo que se mira antes de cargar el animal en un camión.
 */
export function detalleSituacionAnemia(s: SituacionAnemia): string | null {
  if (!s.ultima) return null;
  if (s.estado === 'POSITIVO') return `Análisis del ${ddmmaaaa(s.ultima)}`;
  if (!s.vence) return null;
  return s.estado === 'VENCIDO'
    ? `Venció el ${ddmmaaaa(s.vence)}`
    : `Vale hasta el ${ddmmaaaa(s.vence)}`;
}

/** Estado + detalle en una sola línea, para el PDF. */
export function textoSituacionAnemia(s: SituacionAnemia): string {
  const detalle = detalleSituacionAnemia(s);
  return detalle
    ? `${LABEL_ESTADO_ANEMIA[s.estado]} (${detalle.toLowerCase()})`
    : LABEL_ESTADO_ANEMIA[s.estado];
}

// ---------------------------------------------------------------------------
// Los datos del papel: van en `eventos.datos_extra`
// ---------------------------------------------------------------------------

/**
 * Lo que trae el certificado y no se calcula: sólo se lee. Es `type` y no
 * `interface` porque viaja a `datos_extra` (un Record): una interface no tiene
 * firma de índice implícita y TypeScript no la deja pasar sin un cast.
 */
export type DatosAnemia = {
  /** Laboratorio de la red oficial que hizo la prueba. */
  laboratorio: string | null;
  /** Número del certificado (lleva la estampilla oficial). */
  certificado: string | null;
  /** Veterinario acreditado que extrajo la sangre. */
  veterinario: string | null;
};

const textoDe = (v: unknown): string | null =>
  typeof v === 'string' && v.trim() !== '' ? v.trim() : null;

/**
 * Lee los datos del análisis desde `datos_extra`. La columna es jsonb y puede
 * traer cualquier cosa —una fila tocada a mano, un evento de un lote con su
 * `batch_id`—: lo que no sea texto se ignora en vez de romper el historial.
 */
export function datosAnemiaDe(datosExtra: unknown): DatosAnemia {
  const d = (datosExtra && typeof datosExtra === 'object' ? datosExtra : {}) as Record<string, unknown>;
  return {
    laboratorio: textoDe(d.laboratorio),
    certificado: textoDe(d.certificado),
    veterinario: textoDe(d.veterinario),
  };
}

/** "Laboratorio X · Certificado Nº 123 · Extrajo: Dr. Pérez", o null si no hay nada. */
export function textoDatosAnemia(d: DatosAnemia): string | null {
  const partes = [
    d.laboratorio ? `Laboratorio ${d.laboratorio}` : null,
    d.certificado ? `Certificado Nº ${d.certificado}` : null,
    d.veterinario ? `Extrajo: ${d.veterinario}` : null,
  ].filter(Boolean);
  return partes.length > 0 ? partes.join(' · ') : null;
}

/**
 * Lo que va a `datos_extra` al guardar. Sin ningún dato, null: un `{}` vacío
 * en la base se lee como "acá hubo algo" y no hubo nada.
 */
export function datosExtraAnemia(d: DatosAnemia): DatosAnemia | null {
  return d.laboratorio || d.certificado || d.veterinario ? d : null;
}
