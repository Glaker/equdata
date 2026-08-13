// Períodos de filtrado compartidos por Agenda y Caja.
//
// Lógica pura, sin React: convierte "esta semana" en un rango de fechas
// concreto. Todas las funciones reciben `hoy` como parámetro para poder
// ejercitarlas desde un script — si leyeran la fecha del sistema por dentro,
// los chequeos darían distinto según el día en que se corran.
import dayjs from 'dayjs';

export type TipoPeriodo = 'todas' | 'hoy' | 'semana' | 'mes' | 'dia';

export interface EstadoPeriodo {
  tipo: TipoPeriodo;
  /** 'YYYY-MM'. Sólo se usa cuando tipo === 'mes'. */
  mes: string;
  /** 'YYYY-MM-DD'. Sólo se usa cuando tipo === 'dia'. */
  dia: string;
}

/** Rango inclusivo en ambos extremos, en 'YYYY-MM-DD'. */
export interface RangoFechas {
  desde: string;
  hasta: string;
}

export const ETIQUETA_TIPO: Record<TipoPeriodo, string> = {
  todas: 'Todas',
  hoy: 'Hoy',
  semana: 'Semana',
  mes: 'Mes',
  dia: 'Día',
};

const FORMATO = 'YYYY-MM-DD';

/** Estado inicial. `tipo` lo define cada vista según para qué sirve. */
export function periodoInicial(tipo: TipoPeriodo, hoy = dayjs()): EstadoPeriodo {
  return {
    tipo,
    mes: hoy.format('YYYY-MM'),
    dia: hoy.format(FORMATO),
  };
}

/**
 * Lunes de la semana de `fecha`.
 *
 * A mano y no con `startOf('week')` de dayjs, que arranca en domingo: acá una
 * semana va de lunes a domingo, que es lo que la gente entiende cuando dice
 * "esta semana".
 */
export function lunesDeLaSemana(fecha: dayjs.Dayjs): dayjs.Dayjs {
  const dia = fecha.day(); // 0 = domingo … 6 = sábado
  const desplazamiento = dia === 0 ? 6 : dia - 1;
  return fecha.subtract(desplazamiento, 'day').startOf('day');
}

/**
 * El rango que corresponde al período elegido.
 * `null` significa "sin límite de fechas" (opción "Todas").
 */
export function rangoDePeriodo(estado: EstadoPeriodo, hoy = dayjs()): RangoFechas | null {
  switch (estado.tipo) {
    case 'todas':
      return null;

    case 'hoy': {
      const d = hoy.format(FORMATO);
      return { desde: d, hasta: d };
    }

    case 'semana': {
      const lunes = lunesDeLaSemana(hoy);
      return {
        desde: lunes.format(FORMATO),
        hasta: lunes.add(6, 'day').format(FORMATO),
      };
    }

    case 'mes': {
      const inicio = dayjs(`${estado.mes}-01`);
      return {
        desde: inicio.format(FORMATO),
        hasta: inicio.endOf('month').format(FORMATO),
      };
    }

    case 'dia':
      return { desde: estado.dia, hasta: estado.dia };
  }
}

/** ¿La fecha ('YYYY-MM-DD') cae dentro del rango? Sin rango, todo entra. */
export function enRango(fecha: string, rango: RangoFechas | null): boolean {
  if (!rango) return true;
  // Formato ISO: comparar como texto equivale a comparar fechas.
  return fecha >= rango.desde && fecha <= rango.hasta;
}

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

const comoDDMMYYYY = (fecha: string): string => {
  const [a, m, d] = fecha.split('-');
  return `${d}/${m}/${a}`;
};

/**
 * Cómo se nombra el período en pantalla y en el encabezado del informe.
 *
 * Dice el rango concreto y no sólo "Esta semana": un PDF que se imprime hoy y
 * se lee en dos meses tiene que seguir diciendo de qué días habla.
 */
export function etiquetaDePeriodo(estado: EstadoPeriodo, hoy = dayjs()): string {
  switch (estado.tipo) {
    case 'todas':
      return 'Todo el historial';

    case 'hoy':
      return `Hoy (${comoDDMMYYYY(hoy.format(FORMATO))})`;

    case 'semana': {
      const r = rangoDePeriodo(estado, hoy)!;
      return `Semana del ${comoDDMMYYYY(r.desde)} al ${comoDDMMYYYY(r.hasta)}`;
    }

    case 'mes': {
      const [anio, numero] = estado.mes.split('-');
      const nombre = MESES[Number(numero) - 1] ?? estado.mes;
      return `${nombre} ${anio}`;
    }

    case 'dia':
      return comoDDMMYYYY(estado.dia);
  }
}

/**
 * Mes al que "pertenece" el período, para que el gráfico de evolución sepa
 * cuál resaltar. En un rango de varios días manda el último.
 */
export function mesDePeriodo(estado: EstadoPeriodo, hoy = dayjs()): string {
  const rango = rangoDePeriodo(estado, hoy);
  return rango ? rango.hasta.slice(0, 7) : hoy.format('YYYY-MM');
}

/** Sufijo del nombre del archivo exportado. Sin espacios ni tildes. */
export function sufijoDeArchivo(estado: EstadoPeriodo, hoy = dayjs()): string {
  switch (estado.tipo) {
    case 'todas': return 'historial';
    case 'hoy': return hoy.format(FORMATO);
    case 'semana': return `semana-${rangoDePeriodo(estado, hoy)!.desde}`;
    case 'mes': return estado.mes;
    case 'dia': return estado.dia;
  }
}
