// Armado de los informes descargables (Caja y Registro de actividad).
//
// Lógica pura: qué columnas, qué filas, qué totales y cómo se describe el
// filtrado. NO sabe dibujar un PDF — de eso se ocupa pdf.ts. La separación no
// es capricho: esto es lo que hay que verificar (los números y los textos), y
// se puede ejercitar desde un script sin abrir un visor de PDF.
import { LABEL_CATEGORIA, formatoARS, horaArgentina, LABEL_ESTADO } from './formato';
import { tipoMovimientoDeEvento } from './types';
import type { ActividadItem } from './hooks/useActividad';
import type {
  Caballo,
  CategoriaCaballo,
  Evento,
  MovimientoCaja,
  SexoCaballo,
} from './types';

// ---------------------------------------------------------------------------
// Período
// ---------------------------------------------------------------------------

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

/**
 * 'YYYY-MM' → 'Marzo 2026'.
 *
 * Con una tabla explícita y no con toLocaleDateString: el nombre del mes entra
 * en el título de un documento que se archiva e imprime, y no puede depender
 * de qué locales tenga instalado el navegador del que lo genera.
 */
export function nombreDeMes(mes: string): string {
  const [anio, numero] = mes.split('-');
  const indice = Number(numero) - 1;
  if (!anio || Number.isNaN(indice) || indice < 0 || indice > 11) return mes;
  return `${MESES[indice]} ${anio}`;
}

/** Fecha 'YYYY-MM-DD' → 'DD/MM/YYYY'. Vacío si no viene. */
export function fechaCorta(fecha: string): string {
  const [a, m, d] = fecha.split('-');
  return a && m && d ? `${d}/${m}/${a}` : fecha;
}

/**
 * 'DD/MM/YYYY · HH:mm' — el día del evento/movimiento (`fecha`, la que tipeó
 * el usuario) junto con la hora real de carga (`registradoEn`, `created_at`).
 * Mismo formato que se ve en pantalla en el Registro de Actividad.
 */
export function fechaHoraCorta(fecha: string, registradoEn: string): string {
  return `${fechaCorta(fecha)} · ${horaArgentina(registradoEn)}`;
}

// ---------------------------------------------------------------------------
// Montos
// ---------------------------------------------------------------------------

/** Monto con signo, para columnas donde conviven entradas y salidas. */
export const montoConSigno = (monto: number, entra: boolean): string =>
  `${entra ? '+' : '-'}${formatoARS(Math.abs(monto))}`;

// ---------------------------------------------------------------------------
// Caja
// ---------------------------------------------------------------------------

export interface TotalesCaja {
  ingresos: number;
  egresos: number;
  balance: number;
}

/** Totales de lo que se está exportando, no del mes entero. */
export function totalesDeCaja(movimientos: MovimientoCaja[]): TotalesCaja {
  let ingresos = 0;
  let egresos = 0;
  for (const m of movimientos) {
    if (m.tipo === 'INGRESO') ingresos += Number(m.monto);
    else egresos += Number(m.monto);
  }
  return { ingresos, egresos, balance: ingresos - egresos };
}

export const COLUMNAS_CAJA = ['Fecha', 'Tipo', 'Categoría', 'Detalle', 'Animal', 'Monto'];

export function filasDeCaja(movimientos: MovimientoCaja[]): string[][] {
  return movimientos.map((m) => [
    fechaCorta(m.fecha),
    m.tipo === 'INGRESO' ? 'Ingreso' : 'Egreso',
    m.categoria,
    m.detalle ?? '',
    m.caballo_nombre_en_momento ?? '',
    montoConSigno(Number(m.monto), m.tipo === 'INGRESO'),
  ]);
}

// ---------------------------------------------------------------------------
// Registro de actividad
// ---------------------------------------------------------------------------

const LABEL_CATEGORIA_ACTIVIDAD: Record<ActividadItem['categoria'], string> = {
  ALTA: 'Alta',
  EVENTO: 'Evento',
  CAJA: 'Caja',
};

export const COLUMNAS_ACTIVIDAD = ['Fecha y hora', 'Tipo', 'Descripción', 'Animal', 'Monto'];

export function filasDeActividad(items: ActividadItem[]): string[][] {
  return items.map((i) => [
    fechaHoraCorta(i.fecha, i.registradoEn),
    LABEL_CATEGORIA_ACTIVIDAD[i.categoria],
    i.detalle ? `${i.titulo} — ${i.detalle}` : i.titulo,
    i.caballoNombre ?? '',
    i.monto != null ? montoConSigno(Number(i.monto), i.tipoCaja === 'INGRESO') : '',
  ]);
}

/**
 * Suma firmada de los montos de la actividad exportada.
 *
 * Firmada y no en bruto: desde que la venta entra como ingreso, sumar todo
 * junto sin mirar el signo daría un número que no es ni lo gastado ni lo
 * ganado. Lo que no tiene monto (un destete, un tacto) no suma nada.
 */
export function totalDeActividad(items: ActividadItem[]): number {
  return items.reduce((acc, i) => {
    if (i.monto == null) return acc;
    const monto = Number(i.monto);
    return i.tipoCaja === 'INGRESO' ? acc + monto : acc - monto;
  }, 0);
}

// ---------------------------------------------------------------------------
// Descripción del filtrado
// ---------------------------------------------------------------------------

export interface DescripcionInforme {
  /** Ej: "Caja — Marzo 2026". El período es identidad, no filtro. */
  titulo: string;
  /**
   * Filtros aplicados, en texto. VACÍO si no hay ninguno: un informe sin
   * filtrar no tiene por qué explicar que no filtró nada.
   */
  filtros: string[];
  /**
   * Un dato que tiene que saltar a la vista, no perderse entre los filtros.
   * Hoy sólo el animal: un informe de UN caballo se lee distinto que uno de
   * todo el campo, y confundirlos es leer mal el número de abajo.
   */
  destacado?: string;
}

/**
 * `periodo` ya viene armado por `etiquetaDePeriodo()` — puede ser un mes
 * ("Marzo 2026"), una semana con sus dos extremos, o un día suelto.
 *
 * La búsqueda entra como filtro declarado: si alguien exporta buscando
 * "alimento" y el papel no lo aclara, el que lo recibe lee un total que no es
 * el total.
 */
export function descripcionCaja(
  periodo: string,
  filtroTipo: 'TODOS' | 'INGRESO' | 'EGRESO',
  busqueda = '',
): DescripcionInforme {
  const filtros: string[] = [];
  if (filtroTipo === 'INGRESO') filtros.push('Sólo ingresos');
  if (filtroTipo === 'EGRESO') filtros.push('Sólo egresos');
  if (busqueda.trim() !== '') filtros.push(`Búsqueda: "${busqueda.trim()}"`);
  return { titulo: `Caja — ${periodo}`, filtros };
}

export function descripcionActividad(
  mes: string,
  filtroCategoria: 'TODOS' | ActividadItem['categoria'],
  animalNombre: string | null,
): DescripcionInforme {
  const filtros: string[] = [];
  if (filtroCategoria !== 'TODOS') {
    filtros.push(`Tipo: ${LABEL_CATEGORIA_ACTIVIDAD[filtroCategoria]}`);
  }
  return {
    titulo: `Registro de actividad — ${nombreDeMes(mes)}`,
    filtros,
    destacado: animalNombre ?? undefined,
  };
}

// ---------------------------------------------------------------------------
// Hacienda
// ---------------------------------------------------------------------------

export const COLUMNAS_HACIENDA = [
  'Nombre', 'Categoría', 'Sexo', 'Nacimiento', 'Generación', 'Potrero',
];

export function filasDeHacienda(caballos: Caballo[]): string[][] {
  return caballos.map((c) => [
    c.nombre,
    LABEL_CATEGORIA[c.categoria],
    c.sexo === 'MACHO' ? 'Macho' : 'Hembra',
    c.fecha_nacimiento ? fechaCorta(c.fecha_nacimiento) : '',
    c.generacion ?? '',
    c.potrero?.nombre ?? '',
  ]);
}

/**
 * Qué filtros había puestos al exportar la hacienda.
 *
 * El potrero llega ya resuelto a nombre: acá sólo hay ids, y un informe que
 * dijera "Potrero: 3f2a-…" no le sirve a nadie.
 */
export function descripcionHacienda(
  criterios: {
    texto: string;
    categoria: CategoriaCaballo | null;
    sexo: SexoCaballo | null;
    generacion: string | null;
    soloFavoritos: boolean;
  },
  nombrePotrero: string | null,
): DescripcionInforme {
  const filtros: string[] = [];
  if (criterios.texto.trim() !== '') filtros.push(`Búsqueda: "${criterios.texto.trim()}"`);
  if (criterios.categoria) filtros.push(`Categoría: ${LABEL_CATEGORIA[criterios.categoria]}`);
  if (criterios.sexo) filtros.push(`Sexo: ${criterios.sexo === 'MACHO' ? 'Macho' : 'Hembra'}`);
  if (nombrePotrero) filtros.push(`Potrero: ${nombrePotrero}`);
  if (criterios.generacion) filtros.push(`Generación: ${criterios.generacion}`);
  // Va declarado como cualquier otro filtro: un listado de 3 animales que no
  // dice que son sólo los marcados se lee como si el campo tuviera 3.
  if (criterios.soloFavoritos) filtros.push('Sólo favoritos');

  return { titulo: 'Hacienda activa', filtros };
}

/**
 * Nombre del archivo. Sin espacios ni tildes: viaja por WhatsApp y por mail.
 * `sufijo` identifica el período exportado ('2026-03', '2026-08-12'…).
 */
export function nombreDeArchivo(base: string, sufijo: string): string {
  return `${base}-${sufijo}.pdf`;
}

// ---------------------------------------------------------------------------
// Ficha individual del caballo
// ---------------------------------------------------------------------------

/**
 * Los datos del animal como pares rótulo/valor, en el orden en que se leen en
 * la ficha. El PDF los dibuja en dos columnas.
 *
 * `edad` y `sanidad` llegan ya calculados desde `ficha.ts`: este módulo arma
 * los textos del informe, no deriva datos.
 */
export function datosDeFicha(
  caballo: Caballo,
  extra: { edad: string | null; altaEnSistema: string },
): [string, string][] {
  const g = (v: string | null | undefined) => (v && v !== '' ? v : '—');

  return [
    ['Categoría', LABEL_CATEGORIA[caballo.categoria]],
    ['Sexo', caballo.sexo === 'MACHO' ? 'Macho' : 'Hembra'],
    ['Generación', g(caballo.generacion)],
    ['Fecha de nacimiento', caballo.fecha_nacimiento ? fechaCorta(caballo.fecha_nacimiento) : '—'],
    ['Edad', g(extra.edad)],
    ['Pelaje', g(caballo.pelaje)],
    ['Raza', g(caballo.raza)],
    ['Tipo de origen', caballo.tipo_origen],
    ['Potrero', g(caballo.potrero?.nombre)],
    ['Microchip', g(caballo.microchip)],
    ['Alta en el sistema', extra.altaEnSistema],
    ['Estado', LABEL_ESTADO[caballo.estado]],
  ];
}

/** Padre, madre y —según el origen— receptora y dador. */
export function genealogiaDeFicha(caballo: Caballo): [string, string][] {
  const g = (v: string | null | undefined) => (v && v !== '' ? v : '—');
  const filas: [string, string][] = [
    ['Padre', g(caballo.padre?.nombre)],
    ['Madre', g(caballo.madre?.nombre)],
  ];
  if (caballo.tipo_origen === 'EMBRION') {
    filas.push(['Receptora', g(caballo.receptora?.nombre)]);
    filas.push(['Dador', g(caballo.dador?.nombre)]);
  }
  if (caballo.tipo_origen === 'CLON') filas.push(['Dador', g(caballo.dador?.nombre)]);
  return filas;
}

export const COLUMNAS_EVENTOS_FICHA = ['Fecha', 'Tipo', 'Descripción', 'Resultado', 'Monto'];

/**
 * Los eventos del animal, más nuevos primero.
 *
 * El signo del importe sale de `tipoMovimientoDeEvento()` y no de un literal:
 * en una VENTA la columna `costo` guarda el precio de venta, que ENTRA.
 */
export function filasDeEventosFicha(eventos: Evento[]): string[][] {
  return [...eventos]
    .sort((a, b) => b.fecha_evento.localeCompare(a.fecha_evento))
    .map((ev) => [
      fechaCorta(ev.fecha_evento),
      ev.tipo,
      ev.descripcion ?? '',
      ev.resultado ?? '',
      ev.costo
        ? montoConSigno(Number(ev.costo), tipoMovimientoDeEvento(ev.tipo) === 'INGRESO')
        : '',
    ]);
}
