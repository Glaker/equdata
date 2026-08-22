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
  /**
   * Ancla de la semana ('YYYY-MM-DD', cualquier día de esa semana). Sólo se usa
   * cuando tipo === 'semana'.
   *
   * Es OPCIONAL y arranca sin valor a propósito: sin ancla, "Semana" significa
   * *esta* semana, calculada contra `hoy` — que es como la venían usando Agenda
   * y Caja, y lo que corresponde a un selector que no navega. La escribe sólo
   * la navegación con flechas, que es la que necesita poder pararse en una
   * semana que no es la de hoy.
   */
  semana?: string;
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
      // Sin ancla, la semana es la de hoy. El `lunesDeLaSemana` se aplica
      // igual sobre el ancla: así da lo mismo que apunte al lunes o al jueves,
      // y una fecha guardada a mano no puede correr la semana medio día.
      const lunes = lunesDeLaSemana(estado.semana ? dayjs(estado.semana) : hoy);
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

// Exportado: se reusa donde haga falta nombrar un mes en español sin
// depender de qué locale tenga cargado dayjs (no se llama `dayjs.locale('es')`
// en ningún lado, sólo se importa el archivo del locale para el calendario de
// Mantine).
export const MESES = [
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
 * La misma etiqueta, recortada para una pantalla angosta.
 *
 * Sólo cambia la semana, que es la única larga de verdad ("Semana del
 * 10/08/2026 al 16/08/2026" son 36 caracteres): al lado de dos flechas y un
 * botón, en 360px queda cortada justo en el segundo extremo, que es el dato
 * que hace falta para saber dónde estás parado. Los demás tipos se devuelven
 * igual — recortar "Agosto 2026" no gana nada.
 */
export function etiquetaCortaDePeriodo(estado: EstadoPeriodo, hoy = dayjs()): string {
  if (estado.tipo !== 'semana') return etiquetaDePeriodo(estado, hoy);
  const r = rangoDePeriodo(estado, hoy)!;
  const diaMes = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}`;
  return `${diaMes(r.desde)} al ${diaMes(r.hasta)}`;
}

// ---------------------------------------------------------------------------
// Navegación (moverse por el almanaque sin perder el hilo)
// ---------------------------------------------------------------------------
//
// Ir al mes anterior o al siguiente lo resuelve el almanaque de Mantine con su
// propio encabezado; acá vive lo que ese almanaque no sabe: qué significa
// cambiar de granularidad y qué significa "Hoy" cuando el filtro no está
// parado en un día.

/**
 * Cambiar de granularidad SIN perder dónde estaba parado el usuario: pasar de
 * "Marzo 2026" a "Semana" muestra la primera semana de marzo, no la de hoy.
 *
 * Es lo que hace Google Calendar y es lo único que se entiende: si cambiar de
 * mes a semana te devolviera a hoy, revisar un mes viejo día por día sería
 * imposible.
 */
export function cambiarTipoDePeriodo(
  estado: EstadoPeriodo,
  tipo: TipoPeriodo,
  hoy = dayjs(),
): EstadoPeriodo {
  const rango = rangoDePeriodo(estado, hoy);
  // "Todas" no tiene rango y por lo tanto no tiene dónde estaba parado nadie:
  // ahí el punto de partida es hoy.
  const ancla = rango ? dayjs(rango.desde) : hoy;
  return {
    tipo,
    mes: ancla.format('YYYY-MM'),
    dia: ancla.format(FORMATO),
    semana: ancla.format(FORMATO),
  };
}

/**
 * Volver al presente conservando la granularidad: desde "Marzo 2026" cae en el
 * mes actual, no en el día de hoy.
 */
export function volverAHoy(estado: EstadoPeriodo, hoy = dayjs()): EstadoPeriodo {
  return periodoInicial(estado.tipo, hoy);
}

/**
 * ¿El período que se está mirando contiene el día de hoy?
 *
 * Sirve para marcar el botón "Hoy" cuando el usuario se fue al pasado. Con
 * "Todas" da true: todo el historial incluye hoy.
 */
export function esPeriodoDeHoy(estado: EstadoPeriodo, hoy = dayjs()): boolean {
  return enRango(hoy.format(FORMATO), rangoDePeriodo(estado, hoy));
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
