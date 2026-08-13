// Series temporales para gráficos.
//
// Lógica pura, sin React ni recharts: agrupa movimientos de caja por mes.
// Se ejercita desde un script con datos ficticios — que es donde se prueban
// los bordes que rompen un gráfico sin que se note: meses vacíos, el salto de
// diciembre a enero, un campo sin ningún movimiento.
import type { MovimientoCaja } from './types';

/** Rangos que ofrece el gráfico. El número es la cantidad de meses. */
export const RANGOS_MESES = [3, 6, 12] as const;
export type RangoMeses = (typeof RANGOS_MESES)[number];

/** Rango por defecto: entra cómodo en un celular y ya muestra tendencia. */
export const RANGO_POR_DEFECTO: RangoMeses = 6;

export interface PuntoMensual {
  /** Clave 'YYYY-MM', para comparar contra el filtro de mes de la vista. */
  clave: string;
  /** Etiqueta corta del eje: 'Mar', 'Abr'… con el año si el rango lo cruza. */
  mes: string;
  ingresos: number;
  egresos: number;
  balance: number;
}

const MESES_CORTOS = [
  'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
  'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic',
];

/** 'YYYY-MM' → 'Mar'. Con `conAnio`, 'Mar 25'. */
export function etiquetaDeMes(clave: string, conAnio = false): string {
  const [anio, numero] = clave.split('-');
  const corto = MESES_CORTOS[Number(numero) - 1] ?? clave;
  return conAnio ? `${corto} ${anio.slice(2)}` : corto;
}

/**
 * Las últimas `cantidad` claves 'YYYY-MM', terminando en `hasta` (incluido).
 *
 * Se generan por calendario y NO a partir de los movimientos: un mes sin
 * movimientos TIENE que aparecer igual, en cero. Si se salteara, el gráfico
 * mostraría marzo pegado a mayo y se leería como si fueran consecutivos —
 * la tendencia queda mal contada.
 */
export function clavesDeMeses(hasta: string, cantidad: number): string[] {
  const [anioStr, mesStr] = hasta.split('-');
  let anio = Number(anioStr);
  let mes = Number(mesStr); // 1-12

  const claves: string[] = [];
  for (let i = 0; i < cantidad; i++) {
    claves.push(`${anio}-${String(mes).padStart(2, '0')}`);
    mes -= 1;
    if (mes === 0) {
      mes = 12;
      anio -= 1;
    }
  }
  return claves.reverse();
}

/**
 * Serie mensual de ingresos, egresos y balance.
 *
 * `hasta` es el último mes del rango ('YYYY-MM'). Los movimientos fuera del
 * rango se ignoran; los meses sin movimientos vienen en cero.
 */
export function serieMensual(
  movimientos: MovimientoCaja[],
  hasta: string,
  cantidad: number,
): PuntoMensual[] {
  const claves = clavesDeMeses(hasta, cantidad);

  // Un rango que cruza de año necesita el año en la etiqueta, si no aparecen
  // dos "Ene" y no se sabe cuál es cuál.
  const cruzaAnio = new Set(claves.map((c) => c.slice(0, 4))).size > 1;

  const porClave = new Map<string, PuntoMensual>();
  for (const clave of claves) {
    porClave.set(clave, {
      clave,
      mes: etiquetaDeMes(clave, cruzaAnio),
      ingresos: 0,
      egresos: 0,
      balance: 0,
    });
  }

  for (const m of movimientos) {
    const punto = porClave.get(m.fecha.slice(0, 7));
    if (!punto) continue;
    if (m.tipo === 'INGRESO') punto.ingresos += Number(m.monto);
    else punto.egresos += Number(m.monto);
  }

  for (const punto of porClave.values()) {
    punto.balance = punto.ingresos - punto.egresos;
  }

  return claves.map((c) => porClave.get(c)!);
}

/** ¿Hay algo que graficar, o son todos ceros? */
export const serieVacia = (serie: PuntoMensual[]): boolean =>
  serie.every((p) => p.ingresos === 0 && p.egresos === 0);
