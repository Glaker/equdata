// Lo PROPIO de cada tipo de evento que vive en `eventos.datos_extra` — PURO,
// sin React ni Supabase. Lo ejercita `scripts/verificar-datos-evento.ts`.
//
// Dos eventos del 11/12/2026 (pedido de Gero, sobre el relevamiento):
//
//   · MOVIMIENTO — el animal pasa de un potrero a otro. Guarda de dónde salió
//     y a dónde fue, y mueve al animal (`efectoDeMovimiento`).
//   · DOMA — suma el DOMADOR, quién lo empezó a domar.
//
// Y `textoDatosExtra()`, la línea que el historial de la ficha, su buscador y
// el PDF muestran de cada evento con datos propios (el certificado de AIE, los
// meses de gestación, el movimiento, el domador). Una sola: con una copia por
// pantalla, el mismo evento se leería distinto en el papel y en la ficha.

import { datosAnemiaDe, textoDatosAnemia } from './anemia';
import { mesesDeEvento, textoGestacion } from './parto';
import type { Potrero, TipoEvento } from './types';

/** Lo que se lee del jsonb, a prueba de basura: una fila tocada a mano no rompe la ficha. */
const objeto = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

const texto = (v: unknown): string | null =>
  typeof v === 'string' && v.trim() !== '' ? v.trim() : null;

// ---------------------------------------------------------------------------
// MOVIMIENTO entre potreros
// ---------------------------------------------------------------------------

/**
 * Lo que guarda un MOVIMIENTO en `datos_extra`.
 *
 * **Los nombres van COPIADOS, no sólo los ids.** Es un hecho histórico, como
 * `caballo_nombre_en_momento` en la caja: si dentro de un año al potrero
 * "Norte" le cambian el nombre o se borra, el historial del animal tiene que
 * seguir diciendo de dónde salió ese día. Los ids quedan para poder cruzarlo.
 * `null` en el origen es "estaba sin potrero", que es un dato y no un vacío.
 */
// `type` y no `interface`: viaja en `datos_extra`, que es un Record, y una
// interface no se le puede asignar.
export type DatosMovimiento = {
  potrero_origen_id: string | null;
  potrero_origen: string | null;
  potrero_destino_id: string;
  potrero_destino: string;
};

type PotreroCorto = Pick<Potrero, 'id' | 'nombre'>;

export function datosExtraMovimiento(
  origen: PotreroCorto | null | undefined,
  destino: PotreroCorto,
): DatosMovimiento {
  return {
    potrero_origen_id: origen?.id ?? null,
    potrero_origen: origen?.nombre ?? null,
    potrero_destino_id: destino.id,
    potrero_destino: destino.nombre,
  };
}

/** Los datos de un movimiento ya guardado, o `null` si no hay destino legible. */
export function datosMovimientoDe(datosExtra: unknown): DatosMovimiento | null {
  const d = objeto(datosExtra);
  const destino = texto(d.potrero_destino);
  const destinoId = texto(d.potrero_destino_id);
  if (!destino || !destinoId) return null;
  return {
    potrero_origen_id: texto(d.potrero_origen_id),
    potrero_origen: texto(d.potrero_origen),
    potrero_destino_id: destinoId,
    potrero_destino: destino,
  };
}

/** "De Norte a Aguada" / "De sin potrero a Aguada". */
export const textoMovimiento = (d: DatosMovimiento): string =>
  `De ${d.potrero_origen ?? 'sin potrero'} a ${d.potrero_destino}`;

export type EfectoDeMovimiento =
  | { cambia: false }
  | { cambia: true; potrero_id: string; parcela_id: null };

/**
 * Qué le hace el evento al lugar del animal. **Sólo el MOVIMIENTO lo mueve**, y
 * sólo si el destino es otro potrero — mismo criterio que el `cambia: false`
 * de `efectoEnCondicion()`: un "movimiento" al mismo potrero no escribe nada.
 *
 * **La parcela se limpia**: era una división del potrero de antes y en el
 * nuevo no existe. Dejarla puesta mostraría al animal en una parcela de otro
 * potrero. `potrero_desde` NO se toca acá: la escribe el trigger de la 011.
 *
 * La usan la ficha y Masivos (por `derivadosDeEvento`): el mismo movimiento
 * cargado de a uno y en lote deja al animal en el mismo lugar.
 */
export function efectoDeMovimiento(
  tipo: TipoEvento,
  ctx: { potreroActual: string | null | undefined; destino: string | null | undefined },
): EfectoDeMovimiento {
  if (tipo !== 'MOVIMIENTO' || !ctx.destino) return { cambia: false };
  if (ctx.destino === (ctx.potreroActual ?? null)) return { cambia: false };
  return { cambia: true, potrero_id: ctx.destino, parcela_id: null };
}

// ---------------------------------------------------------------------------
// DOMA: el domador
// ---------------------------------------------------------------------------

/** `{ domador }` si se escribió, `{}` si no: un vacío no se guarda como "". */
export const datosExtraDoma = (domador: string | null | undefined): { domador?: string } => {
  const d = texto(domador);
  return d ? { domador: d } : {};
};

/** El domador de un evento de doma, o `null`. */
export const domadorDe = (datosExtra: unknown): string | null => texto(objeto(datosExtra).domador);

// ---------------------------------------------------------------------------
// La línea del historial
// ---------------------------------------------------------------------------

/**
 * La línea de datos propios de un evento para el historial, el buscador del
 * historial y el PDF de la ficha, o `null` si no tiene ninguno.
 */
export function textoDatosExtra(ev: { tipo: TipoEvento; datos_extra?: unknown }): string | null {
  switch (ev.tipo) {
    case 'ANEMIA':
      return textoDatosAnemia(datosAnemiaDe(ev.datos_extra as never));
    case 'MOVIMIENTO': {
      const m = datosMovimientoDe(ev.datos_extra);
      return m ? textoMovimiento(m) : null;
    }
    case 'DOMA': {
      const d = domadorDe(ev.datos_extra);
      return d ? `Domador: ${d}` : null;
    }
    default: {
      const meses = mesesDeEvento(ev.datos_extra);
      return meses !== null ? textoGestacion(meses) : null;
    }
  }
}
