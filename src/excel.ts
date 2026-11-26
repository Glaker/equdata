// Exportación a Excel (.xlsx).
//
// Mismo reparto que el PDF: los números y los textos viven en `informes.ts`
// —que es lo que se verifica con un script— y acá sólo está la puesta en la
// planilla. Las dos exportaciones comparten `COLUMNAS_HACIENDA` y
// `filasDeHacienda()`, así que el Excel y el PDF no pueden decir cosas
// distintas.
//
// `write-excel-file` entra con import() dinámico, igual que jsPDF: sólo la
// descarga quien toca el botón. Se eligió por sobre SheetJS (`xlsx`) porque la
// versión publicada en npm quedó congelada con vulnerabilidades conocidas y las
// correcciones sólo salen por el CDN propio de SheetJS.
import { COLUMNAS_HACIENDA, filasDeHacienda, nombreDeArchivo } from './informes';
import type { DescripcionInforme } from './informes';
import type { Caballo } from './types';

interface ContextoExcel {
  campo: string;
  /** Identifica el período o la fecha en el nombre del archivo. */
  sufijoArchivo: string;
  descripcion: DescripcionInforme;
  /**
   * Comienzo del nombre del archivo. Por defecto "hacienda"; los Archivados
   * salen como "archivados" para que dos descargas del mismo día no se pisen
   * ni se confundan en la carpeta.
   */
  prefijoArchivo?: string;
}

/** Una celda de la planilla, en el formato que espera la librería. */
type Celda = { value: string; fontWeight?: 'bold' };

const texto = (v: string): Celda => ({ value: v });
const titulo = (v: string): Celda => ({ value: v, fontWeight: 'bold' });

/**
 * Anchos de columna, en caracteres.
 *
 * Se fijan a mano porque la librería no autoajusta: sin esto, "Yegua
 * receptora" y las fechas salen cortadas con ###### y hay que ir columna por
 * columna estirándolas, que es exactamente el trabajo que el Excel venía a
 * ahorrar.
 */
const ANCHOS = [22, 18, 10, 14, 14, 18];

/**
 * Listado de la hacienda tal como se está viendo, en Excel.
 *
 * DECLARA LOS FILTROS ARRIBA DE LA TABLA, y sólo cuando hay alguno puesto.
 * Es la misma regla que el PDF y por el mismo motivo: quien recibe una planilla
 * de tres animales sin saber que estaba filtrada por potrillos entiende que el
 * campo tiene tres animales.
 *
 * Cuando no hay filtros no se escribe nada encima: así la exportación completa
 * —que es el caso normal— queda como una tabla limpia, con los encabezados en
 * la primera fila y lista para ordenar y filtrar dentro de Excel.
 */
export async function descargarExcelHacienda(
  caballos: Caballo[],
  ctx: ContextoExcel,
): Promise<void> {
  const { default: escribirXlsx } = await import('write-excel-file/browser');

  const filas: Celda[][] = [];

  if (ctx.descripcion.filtros.length > 0) {
    filas.push([titulo(ctx.descripcion.titulo), texto(ctx.campo)]);
    filas.push([titulo('Filtros aplicados'), texto(ctx.descripcion.filtros.join(' · '))]);
    // Fila en blanco: separa la cabecera del informe de la tabla, para que se
    // lean como dos cosas distintas.
    filas.push([]);
  }

  filas.push(COLUMNAS_HACIENDA.map(titulo));
  filas.push(...filasDeHacienda(caballos).map((f) => f.map(texto)));

  // El build de navegador NO recibe el nombre del archivo entre las opciones:
  // devuelve un objeto y la descarga se dispara con `toFile()`. Es distinto del
  // build de Node, que sí escribe directo — de ahí que el import apunte
  // explícitamente a `/browser`.
  const planilla = escribirXlsx(filas, {
    columns: ANCHOS.map((width) => ({ width })),
    sheet: 'Hacienda',
  });

  await planilla.toFile(
    nombreDeArchivo(ctx.prefijoArchivo ?? 'hacienda', ctx.sufijoArchivo).replace(/\.pdf$/, '.xlsx'),
  );
}
