// Armado de los informes descargables (Caja y Registro de actividad).
//
// Lógica pura: qué columnas, qué filas, qué totales y cómo se describe el
// filtrado. NO sabe dibujar un PDF — de eso se ocupa pdf.ts. La separación no
// es capricho: esto es lo que hay que verificar (los números y los textos), y
// se puede ejercitar desde un script sin abrir un visor de PDF.
import { cargaCompacta } from './actividad';
import { LABEL_TIPO_MOVIMIENTO, textoCategoriaCaja } from './caja';
import {
  LABEL_CATEGORIA, LABEL_CONDICION, LABEL_ESTADO_REPRODUCTIVO, LABEL_TIPO,
  formatoARS, LABEL_ESTADO, LABEL_EVENTO, textoCategoria, textoOrigen, textoPelaje,
} from './formato';
import { textoDatosExtra } from './datosEvento';
import { camposDeOrigenVisibles, vinculosVisibles } from './genealogia';
import { ordenarCondiciones, tipoMovimientoDeEvento } from './types';
import type { ActividadItem } from './hooks/useActividad';
import { SIN_NOVEDAD, SIN_REGISTRO } from './busqueda';
import type {
  Caballo,
  Calificacion,
  CategoriaCaballo,
  CondicionCaballo,
  EstadoReproductivo,
  Evento,
  MovimientoCaja,
  SexoCaballo,
} from './types';

// ---------------------------------------------------------------------------
// Período
// ---------------------------------------------------------------------------

// Cómo se nombra un mes ("Marzo 2026") vive en `periodo.ts`, junto con el resto
// de las etiquetas de período: los dos informes reciben el nombre ya armado por
// `etiquetaDePeriodo()`. Con la tabla de meses duplicada acá, un informe podía
// decir "Marzo" y la pantalla otra cosa.

/** Fecha 'YYYY-MM-DD' → 'DD/MM/YYYY'. Vacío si no viene. */
export function fechaCorta(fecha: string): string {
  const [a, m, d] = fecha.split('-');
  return a && m && d ? `${d}/${m}/${a}` : fecha;
}

// El día del evento y la hora de carga ya NO viajan pegados en una sola celda
// ("07/03/2026 · 11:05"): son dos cosas distintas —una la tipeó una persona,
// la otra la puso la base— y juntas se leían como si el evento hubiera sido a
// esa hora. Van en dos columnas, y el texto de la segunda sale de
// `cargaCompacta()` en actividad.ts, el mismo que usa la pantalla.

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
    LABEL_TIPO_MOVIMIENTO[m.tipo],
    textoCategoriaCaja(m.categoria),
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

export const COLUMNAS_ACTIVIDAD = [
  'Fecha', 'Cargado', 'Tipo', 'Descripción', 'Animal', 'Monto',
];

export function filasDeActividad(items: ActividadItem[]): string[][] {
  return items.map((i) => [
    fechaCorta(i.fecha),
    cargaCompacta(i.fecha, i.registradoEn),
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

/**
 * `periodo` ya viene armado por `etiquetaDePeriodo()`, igual que en Caja: desde
 * que el registro se navega por día, semana o mes, el título no puede dar por
 * sentado que lo exportado es un mes.
 */
export function descripcionActividad(
  periodo: string,
  filtroCategoria: 'TODOS' | ActividadItem['categoria'],
  animalNombre: string | null,
  busqueda = '',
): DescripcionInforme {
  const filtros: string[] = [];
  if (filtroCategoria !== 'TODOS') {
    filtros.push(`Tipo: ${LABEL_CATEGORIA_ACTIVIDAD[filtroCategoria]}`);
  }
  // Igual que en Caja: si alguien exporta buscando "vacuna" y el papel no lo
  // aclara, el que lo recibe lee un registro que no es el registro.
  if (busqueda.trim() !== '') filtros.push(`Búsqueda: "${busqueda.trim()}"`);
  return {
    titulo: `Registro de actividad — ${periodo}`,
    filtros,
    destacado: animalNombre ?? undefined,
  };
}

// ---------------------------------------------------------------------------
// Hacienda
// ---------------------------------------------------------------------------

// Las tres columnas nuevas de la migración 016 van DESPUÉS de las que ya
// estaban: quien viene abriendo esta planilla todos los meses encuentra lo de
// siempre en el mismo lugar, y lo nuevo al final. Reordenarlas para que
// "Categoría · Tipo" queden juntas obligaría a rehacer cualquier planilla que
// alguien haya armado encima.
export const COLUMNAS_HACIENDA = [
  'Nombre', 'Categoría', 'Sexo', 'Nacimiento', 'Generación', 'Potrero',
  'Tipo', 'Calificación', 'Estado reproductivo',
];

export function filasDeHacienda(caballos: Caballo[]): string[][] {
  return caballos.map((c) => [
    c.nombre,
    textoCategoria(c.categoria),
    c.sexo === 'MACHO' ? 'Macho' : 'Hembra',
    c.fecha_nacimiento ? fechaCorta(c.fecha_nacimiento) : '',
    c.generacion ?? '',
    c.potrero?.nombre ?? '',
    c.tipo ? LABEL_TIPO[c.tipo] : '',
    // Celda VACÍA y no un "Sin calificar": en una planilla que se va a ordenar
    // y filtrar, el vacío es lo que Excel entiende como "no hay dato". Un texto
    // ahí adentro ordena entre la C y la E, y se cuenta como un valor más.
    c.calificacion ?? '',
    c.estado_reproductivo ? LABEL_ESTADO_REPRODUCTIVO[c.estado_reproductivo] : '',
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
    generaciones: string[];
    nacidoDesde: string | null;
    nacidoHasta: string | null;
    condicion: CondicionCaballo | typeof SIN_NOVEDAD | null;
    estadoReproductivo: EstadoReproductivo | typeof SIN_REGISTRO | null;
    calificacion: Calificacion | typeof SIN_REGISTRO | null;
    soloFavoritos: boolean;
  },
  nombrePotrero: string | null,
  /** Igual que el potrero: ya resuelto a nombre ("Sin lote" incluido). */
  nombreLote: string | null = null,
  /** El padre y la madre filtrados, ya resueltos a nombre ("Suspiro (otro campo)"). */
  genealogia: { padre?: string | null; madre?: string | null } = {},
): DescripcionInforme {
  const filtros: string[] = [];
  if (criterios.texto.trim() !== '') filtros.push(`Búsqueda: "${criterios.texto.trim()}"`);
  if (criterios.categoria) filtros.push(`Categoría: ${LABEL_CATEGORIA[criterios.categoria]}`);
  if (criterios.sexo) filtros.push(`Sexo: ${criterios.sexo === 'MACHO' ? 'Macho' : 'Hembra'}`);
  if (nombrePotrero) filtros.push(`Potrero: ${nombrePotrero}`);
  if (nombreLote) filtros.push(`Lote: ${nombreLote}`);
  if (criterios.generaciones.length > 0) {
    filtros.push(`${criterios.generaciones.length === 1 ? 'Generación' : 'Generaciones'}: ${criterios.generaciones.join(', ')}`);
  }
  if (genealogia.padre) filtros.push(`Padre: ${genealogia.padre}`);
  if (genealogia.madre) filtros.push(`Madre: ${genealogia.madre}`);
  // El rango con palabras y en dd/mm/aaaa: es lo que se lee en el papel.
  const ddmmaaaa = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');
  if (criterios.nacidoDesde && criterios.nacidoHasta) {
    filtros.push(`Nacidos entre el ${ddmmaaaa(criterios.nacidoDesde)} y el ${ddmmaaaa(criterios.nacidoHasta)}`);
  } else if (criterios.nacidoDesde) {
    filtros.push(`Nacidos desde el ${ddmmaaaa(criterios.nacidoDesde)}`);
  } else if (criterios.nacidoHasta) {
    filtros.push(`Nacidos hasta el ${ddmmaaaa(criterios.nacidoHasta)}`);
  }
  // "Sin novedad" se declara con esas palabras y no como "Condición: ninguna":
  // quien recibe la planilla tiene que entender que se filtró, no leerlo como
  // que el filtro estaba vacío.
  if (criterios.condicion === SIN_NOVEDAD) {
    filtros.push('Condición: sin novedad');
  } else if (criterios.condicion) {
    filtros.push(`Condición: ${LABEL_CONDICION[criterios.condicion]}`);
  }
  // Mismo criterio: "sin registro" se declara con palabras. Y es distinto de
  // "sin novedad" —allá el vacío es un estado real, acá es la ausencia del
  // dato—, así que se dice distinto.
  if (criterios.estadoReproductivo === SIN_REGISTRO) {
    filtros.push('Estado reproductivo: sin registro');
  } else if (criterios.estadoReproductivo) {
    filtros.push(`Estado reproductivo: ${LABEL_ESTADO_REPRODUCTIVO[criterios.estadoReproductivo]}`);
  }
  if (criterios.calificacion === SIN_REGISTRO) {
    filtros.push('Calificación: sin calificar');
  } else if (criterios.calificacion) {
    filtros.push(`Calificación: ${criterios.calificacion}`);
  }
  // Va declarado como cualquier otro filtro: un listado de 3 animales que no
  // dice que son sólo los marcados se lee como si el campo tuviera 3.
  if (criterios.soloFavoritos) filtros.push('Sólo favoritos');

  return { titulo: 'Hacienda activa', filtros };
}

/**
 * Lo mismo, para los ARCHIVADOS (los dados de baja).
 *
 * Una planilla de vendidos y muertos que se lee como la hacienda es el peor
 * error posible de este informe: quien la recibe cuenta animales que ya no
 * están. Por eso el archivo SIEMPRE declara que es el archivo —aunque no haya
 * ningún filtro puesto, a diferencia de la hacienda—, y el motivo de baja, que
 * sólo existe acá, entra como un filtro más.
 */
export function descripcionArchivados(
  criterios: Parameters<typeof descripcionHacienda>[0] & {
    estado: Caballo['estado'] | null;
  },
  nombrePotrero: string | null,
  nombreLote: string | null = null,
  genealogia: { padre?: string | null; madre?: string | null } = {},
): DescripcionInforme {
  const base = descripcionHacienda(criterios, nombrePotrero, nombreLote, genealogia);
  const motivo = criterios.estado ? [`Motivo de baja: ${LABEL_ESTADO[criterios.estado]}`] : [];
  return {
    titulo: 'Archivados (dados de baja)',
    filtros: ['Sólo los animales dados de baja', ...motivo, ...base.filtros],
  };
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
  extra: {
    edad: string | null;
    altaEnSistema: string;
    /** El estado de AIE ya en texto (`textoSituacionAnemia()`): lo deriva la vista del historial. */
    anemia?: string;
  },
): [string, string][] {
  const g = (v: string | null | undefined) => (v && v !== '' ? v : '—');

  const filas: [string, string][] = [
    ['Categoría', textoCategoria(caballo.categoria)],
    ['Sexo', caballo.sexo === 'MACHO' ? 'Macho' : 'Hembra'],
    ['Generación', g(caballo.generacion)],
    ['Fecha de nacimiento', caballo.fecha_nacimiento ? fechaCorta(caballo.fecha_nacimiento) : '—'],
    ['Edad', g(extra.edad)],
    ['Pelaje', textoPelaje(caballo.pelaje)],
    ['Raza', g(caballo.raza)],
    ['Tipo de origen', textoOrigen(caballo.tipo_origen)],
    ['Potrero', g(caballo.potrero?.nombre)],
    ['Microchip', g(caballo.microchip)],
    ['Alta en el sistema', extra.altaEnSistema],
    ['Estado', LABEL_ESTADO[caballo.estado]],
  ];
  // Anemia infecciosa, el mismo texto que la ficha. Es el dato que se pide
  // junto con el papel del animal, y el PDF es justamente su papel.
  if (extra.anemia) filas.push(['Anemia (AIE)', extra.anemia]);

  // Las condiciones van como fila propia y SÓLO si hay alguna. No se escribe "sin
  // novedad" cuando la columna está vacía: los animales cargados antes de la
  // migración 013 la tienen en null sin que nadie haya afirmado que están
  // sanos, y un informe que lo dijera estaría inventando un dato. Misma regla
  // que el guión de la ficha frente a un 0 fabricado.
  //
  // A diferencia de la pantalla —donde la condición REEMPLAZA al estado en un
  // único badge— acá van las dos: un PDF es un documento que se lee entero, no
  // una fila de lista donde hay que elegir qué entra.
  const condiciones = ordenarCondiciones(caballo.condiciones);
  if (condiciones.length > 0) {
    // Todas en una fila, separadas por coma: son pocas y caben. Una fila por
    // condición haría que la tabla del PDF cambiara de alto según el animal.
    filas.push(['Condición', condiciones.map((c) => LABEL_CONDICION[c]).join(', ')]);
  }

  return filas;
}

/**
 * De dónde viene el animal: los vínculos que corresponden a su origen más los
 * datos propios del origen (centro, pelaje de la receptora, observaciones).
 *
 * Qué se muestra sale de `vinculosVisibles()` y `camposDeOrigenVisibles()`, las
 * MISMAS funciones que usan el formulario y la ficha: con una lista propia acá,
 * el PDF terminaría prometiendo un padre que en un embrión ya no se carga.
 *
 * El nombre del vínculo sale del join embebido cuando es un animal del campo y
 * del `_nombre` cuando es de afuera. Sin el segundo, un padrillo de otro haras
 * —que es el caso normal— salía en el informe como un guión.
 */
export function genealogiaDeFicha(caballo: Caballo): [string, string][] {
  const g = (v: string | null | undefined) => (v && v !== '' ? v : '—');

  const filas: [string, string][] = vinculosVisibles(caballo.tipo_origen).map(
    ({ clave, rotulo }) => [
      rotulo,
      g(caballo[clave]?.nombre ?? caballo[`${clave}_nombre`]),
    ],
  );

  for (const { clave, rotulo, forma } of camposDeOrigenVisibles(caballo.tipo_origen)) {
    if (forma === 'pelaje') filas.push([rotulo, textoPelaje(caballo.receptora_pelaje)]);
    else if (clave === 'centro_transferencia') {
      filas.push([rotulo, g(caballo.centro_transferencia)]);
    } else filas.push([rotulo, g(caballo.origen_notas)]);
  }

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
      // La etiqueta y no el valor crudo del enum ("Alta médica", no ALTA_MEDICA).
      LABEL_EVENTO[ev.tipo] ?? ev.tipo,
      // En un análisis de AIE, los datos del certificado van con la
      // descripción: es lo que se busca en el papel.
      // Lo mismo con los datos propios de cada evento (meses de gestación,
      // de qué potrero a cuál, el domador): la misma línea que la ficha.
      [
        ev.descripcion ?? '',
        textoDatosExtra(ev) ?? '',
      ].filter(Boolean).join(' · '),
      ev.resultado ?? '',
      ev.costo
        ? montoConSigno(Number(ev.costo), tipoMovimientoDeEvento(ev.tipo) === 'INGRESO')
        : '',
    ]);
}
