// Cómo se lee la CAJA — PURO. De dónde salió cada movimiento, cómo se nombra
// su categoría, qué categorías se le sugieren a quien carga uno a mano y cómo
// se abrevia un monto cuando no entra entero (las barras del gráfico).
//
// Qué evento ingresa y cuál egresa NO vive acá: es `tipoMovimientoDeEvento()`
// de `types.ts`, porque lo usan también la ficha y el registro.
import { LABEL_EVENTO, formatoARS, normalizarTexto } from './formato';
import { LABEL_ACTIVIDAD } from './potrero';
import type { ActividadLabor, MovimientoCaja, TipoEvento } from './types';

/**
 * De dónde salió un movimiento. Lo dicen las dos FK, no un campo propio:
 * el evento con costo trae `caballo_id`, la labor trae `labor_id`, y lo
 * cargado a mano desde Caja no trae ninguna de las dos.
 *
 * El evento se reconoce también por `caballo_nombre_en_momento`: si el
 * animal se borró, `caballo_id` quedó en NULL (SET NULL) pero el movimiento
 * sigue siendo de un evento, y tratarlo como manual lo volvería editable.
 */
export type OrigenMovimiento = 'MANUAL' | 'EVENTO' | 'LABOR';

export function origenMovimiento(m: MovimientoCaja): OrigenMovimiento {
  if (m.labor_id) return 'LABOR';
  if (m.caballo_id || m.caballo_nombre_en_momento) return 'EVENTO';
  return 'MANUAL';
}

/**
 * Sólo lo cargado a mano se corrige o se borra desde Caja.
 *
 * El movimiento de una labor lo mantiene un trigger a partir de la labor
 * (`trg_labores_sincronizar_caja`): editándolo acá, la próxima edición de la
 * labor lo pisaría, y borrándolo la labor quedaría diciendo que costó algo que
 * la caja no registra. El de un evento es la otra mitad de `eventos.costo`:
 * tocarlo deja a la ficha y a la caja diciendo dos importes distintos.
 */
export const esEditableDesdeCaja = (m: MovimientoCaja): boolean =>
  origenMovimiento(m) === 'MANUAL';

/** De dónde se corrige un movimiento automático, para decírselo al usuario. */
export const DONDE_SE_CORRIGE: Record<Exclude<OrigenMovimiento, 'MANUAL'>, string> = {
  EVENTO: 'Lo cargó un evento del animal: se corrige desde su ficha.',
  LABOR: 'Lo cargó una labor del potrero: se corrige desde la labor.',
};

export const LABEL_TIPO_MOVIMIENTO = {
  INGRESO: 'Ingreso',
  EGRESO: 'Egreso',
} as const;

/**
 * El nombre legible de la categoría de un movimiento.
 *
 * Los automáticos guardan el valor crudo de lo que los generó —`TRATAMIENTO`,
 * `FERTILIZACION`— y en pantalla nunca va el valor crudo de un enum. Se
 * traduce sólo lo que coincide EXACTO con una clave: lo escrito a mano queda
 * tal cual, igual que `textoTipoTarea()` con la agenda.
 */
export function textoCategoriaCaja(categoria: string): string {
  return LABEL_EVENTO[categoria as TipoEvento]
    ?? LABEL_ACTIVIDAD[categoria as ActividadLabor]
    ?? categoria;
}

/**
 * Las categorías que ya se usaron a mano, para sugerirlas al cargar otra.
 *
 * Sólo las de los movimientos MANUALES: "Tratamiento" o "Siembra" son de los
 * automáticos y ofrecerlas al cargar a mano invita a duplicar un gasto que ya
 * entró solo. Sin repetidas —"Alimento" y "alimento" son una— y la más usada
 * primero; entre las que empatan, en orden alfabético. De cada una queda la
 * forma escrita más usada.
 */
export function categoriasSugeridas(movimientos: MovimientoCaja[]): string[] {
  const porClave = new Map<string, { usos: number; formas: Map<string, number> }>();
  for (const m of movimientos) {
    if (origenMovimiento(m) !== 'MANUAL') continue;
    const texto = m.categoria.trim();
    const clave = normalizarTexto(texto);
    if (!clave) continue;
    const g = porClave.get(clave) ?? { usos: 0, formas: new Map<string, number>() };
    g.usos++;
    g.formas.set(texto, (g.formas.get(texto) ?? 0) + 1);
    porClave.set(clave, g);
  }
  return [...porClave.values()]
    .map((g) => ({
      usos: g.usos,
      texto: [...g.formas.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0],
    }))
    .sort((a, b) => b.usos - a.usos || a.texto.localeCompare(b.texto, 'es'))
    .map((c) => c.texto);
}

/**
 * Si lo tipeado es una categoría que ya existe escrita de otra forma, se
 * guarda la que ya existe. Sin esto "alimento" y "Alimento" quedan como dos
 * categorías y ninguna de las dos suma lo que se gastó en alimento.
 */
export function unificarCategoria(texto: string, existentes: string[]): string {
  const limpio = texto.trim().replace(/\s+/g, ' ');
  const clave = normalizarTexto(limpio);
  return existentes.find((e) => normalizarTexto(e) === clave) ?? limpio;
}

/** Un movimiento con fecha posterior a hoy: entra en los totales, pero todavía no pasó. */
export const esAFuturo = (fecha: string, hoy: string): boolean => fecha > hoy;

/**
 * Monto abreviado para cuando no entra entero: "$4,5 M", "$900 mil".
 *
 * Lo usan los rótulos de las barras y el eje del gráfico. "$4.500.000" a 14px
 * —el piso de la app— no entra arriba de una barra de un sexto de tarjeta, y
 * achicarlo por debajo del piso es justo lo que no se hace. El monto exacto
 * queda en el globito y en la planilla.
 */
export function montoCorto(n: number): string {
  const signo = n < 0 ? '-' : '';
  const abs = Math.abs(n);
  const miles = Math.round(abs / 1_000);
  if (abs >= 1_000_000 || miles >= 1_000) {
    const millones = abs / 1_000_000;
    return `${signo}$${millones.toLocaleString('es-AR', { maximumFractionDigits: 1 })} M`;
  }
  if (abs >= 1_000) return `${signo}$${miles.toLocaleString('es-AR')} mil`;
  return formatoARS(n);
}
