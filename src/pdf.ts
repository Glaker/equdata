// Dibujo de los informes en PDF.
//
// Separado de informes.ts a propósito: allá viven los números y los textos
// (lo que hay que verificar), acá sólo la puesta en página. Cambiar el estilo
// del PDF es tocar SÓLO este archivo.
//
// jsPDF se carga con import() dinámico: la librería pesa y no tiene por qué
// viajar en el bundle de alguien que nunca exporta nada. Se descarga recién
// cuando se toca el botón.
import { formatoARS } from './formato';
import {
  COLUMNAS_ACTIVIDAD,
  COLUMNAS_CAJA,
  COLUMNAS_EVENTOS_FICHA,
  COLUMNAS_HACIENDA,
  filasDeActividad,
  filasDeCaja,
  filasDeEventosFicha,
  filasDeHacienda,
  nombreDeArchivo,
  totalDeActividad,
  totalesDeCaja,
} from './informes';
import type { DescripcionInforme } from './informes';
import type { ActividadItem } from './hooks/useActividad';
import type { Caballo, Evento, MovimientoCaja } from './types';

// ---------------------------------------------------------------------------
// Medidas y estilo
// ---------------------------------------------------------------------------
// Todo en milímetros sobre A4 vertical (210 x 297).
//
// El informe va en blanco y negro a propósito: se fotocopia sin perder nada,
// se imprime en cualquier láser vieja de oficina y no gasta tinta de color.
// El día que exista el logo real se va a rediseñar con marca de agua (ver
// TAREAS.md) — ese cambio es acá adentro y no toca informes.ts.

const PAGINA = { ancho: 210, alto: 297 };
const MARGEN = 18;
const ANCHO_UTIL = PAGINA.ancho - MARGEN * 2;

const GRIS_TEXTO = 90;
const GRIS_LINEA = 200;
const NEGRO = 20;

/** Alto del logo, en mm. El ancho sale igual: el logo es cuadrado. */
const LOGO_MM = 9;

/**
 * El logo de la marca, servido desde `public/`.
 *
 * MISMO ARCHIVO que usa `components/LogoCabalData.tsx` en pantalla: antes el
 * caballo estaba duplicado —un componente de React para la pantalla y los
 * trazos SVG acá, porque un PDF no puede montar un componente—, y cambiar la
 * marca obligaba a tocar los dos. Ahora el PNG es la única fuente y cambiarlo
 * alcanza para los dos lados.
 */
const RUTA_LOGO = '/logo-cabaldata.png';

/**
 * Carga el logo y lo devuelve como PNG en escala de grises.
 *
 * Va por canvas y no directo a `addImage` por el gris: el informe es en blanco
 * y negro, y el turquesa de la marca impreso en una láser sale de un color que
 * no es ni el de la marca ni negro.
 *
 * Si algo falla (el archivo todavía no subido, el canvas bloqueado) devuelve
 * null y el informe sale sin logo: quedarse sin el PDF entero por el dibujito
 * sería bastante peor que quedarse sin el dibujito.
 */
async function logoComoPng(ladoPx: number): Promise<string | null> {
  try {
    const imagen = await new Promise<HTMLImageElement>((resolver, rechazar) => {
      const img = new Image();
      img.onload = () => resolver(img);
      img.onerror = rechazar;
      img.src = RUTA_LOGO;
    });

    const canvas = document.createElement('canvas');
    canvas.width = ladoPx;
    canvas.height = ladoPx;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // El logo es transparente; sobre la hoja blanca hay que apoyarlo en blanco
    // o el PNG sale con el fondo negro que trae el canvas vacío.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, ladoPx, ladoPx);
    ctx.filter = 'grayscale(1)';

    // `contain`: el logo no es exactamente cuadrado y estirarlo al cuadro lo
    // deforma.
    const escala = Math.min(ladoPx / imagen.width, ladoPx / imagen.height);
    const ancho = imagen.width * escala;
    const alto = imagen.height * escala;
    ctx.drawImage(imagen, (ladoPx - ancho) / 2, (ladoPx - alto) / 2, ancho, alto);

    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Piezas de la hoja
// ---------------------------------------------------------------------------

type Doc = import('jspdf').jsPDF;

/**
 * Encabezado: logo y marca arriba a la izquierda, el campo a la derecha.
 * Devuelve la coordenada Y donde puede empezar el contenido.
 */
function dibujarEncabezado(doc: Doc, logo: string | null, campo: string): number {
  let y = MARGEN;

  if (logo) {
    doc.addImage(logo, 'PNG', MARGEN, y - 1.5, LOGO_MM, LOGO_MM);
  }
  const xTexto = MARGEN + (logo ? LOGO_MM + 3 : 0);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(NEGRO);
  doc.text('CabalData', xTexto, y + 6);

  // El campo a la derecha, en la misma línea base que la marca.
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(GRIS_TEXTO);
  doc.text(campo, PAGINA.ancho - MARGEN, y + 6, { align: 'right' });

  y += LOGO_MM + 2;
  doc.setDrawColor(NEGRO);
  doc.setLineWidth(0.5);
  doc.line(MARGEN, y, PAGINA.ancho - MARGEN, y);

  return y + 8;
}

/** Título del informe, el animal destacado si lo hay, y los filtros si los hay. */
function dibujarTitulo(doc: Doc, desc: DescripcionInforme, yInicial: number): number {
  let y = yInicial;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(NEGRO);
  doc.text(desc.titulo, MARGEN, y);
  y += 7;

  // El animal va en grande y en negrita: un informe de UN caballo se lee muy
  // distinto que uno de todo el campo, y no puede quedar escondido entre los
  // filtros en letra chica.
  if (desc.destacado) {
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text(`Animal: ${desc.destacado.toUpperCase()}`, MARGEN, y);
    y += 6;
  }

  // Sólo si hay algo que declarar. Un informe sin filtrar no aclara nada.
  if (desc.filtros.length > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(GRIS_TEXTO);
    doc.text(`Filtros: ${desc.filtros.join(' · ')}`, MARGEN, y);
    y += 6;
  }

  return y + 2;
}

/** Ingresos, egresos y balance en tres casillas, antes de la tabla. */
function dibujarTotalesCaja(
  doc: Doc,
  totales: { ingresos: number; egresos: number; balance: number },
  yInicial: number,
): number {
  const alto = 15;
  const anchoCasilla = ANCHO_UTIL / 3;
  const casillas: [string, number][] = [
    ['INGRESOS', totales.ingresos],
    ['EGRESOS', totales.egresos],
    ['BALANCE', totales.balance],
  ];

  doc.setDrawColor(GRIS_LINEA);
  doc.setLineWidth(0.3);
  doc.rect(MARGEN, yInicial, ANCHO_UTIL, alto);

  casillas.forEach(([rotulo, valor], i) => {
    const x = MARGEN + anchoCasilla * i;
    if (i > 0) doc.line(x, yInicial, x, yInicial + alto);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(GRIS_TEXTO);
    doc.text(rotulo, x + 4, yInicial + 5.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(NEGRO);
    doc.text(formatoARS(valor), x + 4, yInicial + 12);
  });

  return yInicial + alto + 8;
}

/** Pie de todas las páginas: numeración y fecha de emisión. */
function dibujarPies(doc: Doc): void {
  const total = doc.getNumberOfPages();
  const emitido = new Date().toLocaleDateString('es-AR');

  for (let p = 1; p <= total; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(GRIS_TEXTO);
    doc.text(`Emitido el ${emitido}`, MARGEN, PAGINA.alto - 10);
    doc.text(`Página ${p} de ${total}`, PAGINA.ancho - MARGEN, PAGINA.alto - 10, {
      align: 'right',
    });
  }
}

/** Opciones de tabla compartidas: gris fino, sin relleno de color. */
function opcionesDeTabla(indiceColumnaMonto: number) {
  return {
    theme: 'plain' as const,
    styles: {
      font: 'helvetica',
      fontSize: 9,
      cellPadding: { top: 2.2, right: 2.5, bottom: 2.2, left: 2.5 },
      textColor: NEGRO,
      lineColor: GRIS_LINEA,
      lineWidth: { bottom: 0.1 } as Record<string, number>,
    },
    headStyles: {
      fontStyle: 'bold' as const,
      fontSize: 8,
      textColor: NEGRO,
      lineColor: NEGRO,
      lineWidth: { bottom: 0.4 } as Record<string, number>,
    },
    footStyles: {
      fontStyle: 'bold' as const,
      fontSize: 9.5,
      textColor: NEGRO,
      lineColor: NEGRO,
      lineWidth: { top: 0.4 } as Record<string, number>,
    },
    // Los montos a la derecha: es la única forma de poder sumarlos de un
    // vistazo cuando la columna tiene treinta filas.
    columnStyles: {
      [indiceColumnaMonto]: { halign: 'right' as const, cellWidth: 26 },
    },
    margin: { left: MARGEN, right: MARGEN, bottom: 18 },
  };
}

// ---------------------------------------------------------------------------
// Informes
// ---------------------------------------------------------------------------

interface ContextoInforme {
  campo: string;
  /** Identifica el periodo en el nombre del archivo. */
  sufijoArchivo: string;
  descripcion: DescripcionInforme;
  /**
   * Quien lo genera no administra el campo (peón o veterinario, migración
   * 023): carga costos pero no los ve, y el papel tampoco. La columna "Monto"
   * —siempre la última— y el total se sacan enteros: vacíos se leerían como
   * "esto no costó nada", y un total en $0 es un número falso.
   */
  sinPlata?: boolean;
}

/** Saca la última columna (el monto) de un encabezado o de las filas. */
const sinUltima = <T,>(fila: T[]): T[] => fila.slice(0, -1);

export async function descargarInformeCaja(
  movimientos: MovimientoCaja[],
  ctx: ContextoInforme,
): Promise<void> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  const logo = await logoComoPng(LOGO_MM * 12);

  let y = dibujarEncabezado(doc, logo, ctx.campo);
  y = dibujarTitulo(doc, ctx.descripcion, y);

  const totales = totalesDeCaja(movimientos);
  y = dibujarTotalesCaja(doc, totales, y);

  autoTable(doc, {
    ...opcionesDeTabla(COLUMNAS_CAJA.length - 1),
    startY: y,
    head: [COLUMNAS_CAJA],
    body: filasDeCaja(movimientos),
    foot: [['Total', '', '', '', '', formatoARS(totales.balance)]],
  });

  dibujarPies(doc);
  doc.save(nombreDeArchivo('caja', ctx.sufijoArchivo));
}

/**
 * Listado de la hacienda tal como se está viendo.
 *
 * Sin bloque de totales: acá no hay plata que sumar, la única cifra que
 * importa es cuántos animales son, y esa va al pie de la tabla.
 */
export async function descargarInformeHacienda(
  caballos: Caballo[],
  ctx: ContextoInforme,
): Promise<void> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  const logo = await logoComoPng(LOGO_MM * 12);

  let y = dibujarEncabezado(doc, logo, ctx.campo);
  y = dibujarTitulo(doc, ctx.descripcion, y);

  autoTable(doc, {
    ...opcionesDeTabla(COLUMNAS_HACIENDA.length - 1),
    startY: y,
    head: [COLUMNAS_HACIENDA],
    body: filasDeHacienda(caballos),
    foot: [[
      `${caballos.length} ${caballos.length === 1 ? 'animal' : 'animales'}`,
      '', '', '', '', '',
    ]],
    // El total es un conteo, no un monto: alineado a la izquierda con el
    // resto del texto, no a la derecha como una cifra de dinero.
    columnStyles: {},
  });

  dibujarPies(doc);
  doc.save(nombreDeArchivo('hacienda', ctx.sufijoArchivo));
}

export async function descargarInformeActividad(
  items: ActividadItem[],
  ctx: ContextoInforme,
): Promise<void> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  const logo = await logoComoPng(LOGO_MM * 12);

  let y = dibujarEncabezado(doc, logo, ctx.campo);
  y = dibujarTitulo(doc, ctx.descripcion, y);

  autoTable(doc, ctx.sinPlata
    ? {
      // Sin columna de monto no hay a qué alinear a la derecha: -1 no toca ninguna.
      ...opcionesDeTabla(-1),
      startY: y,
      head: [sinUltima(COLUMNAS_ACTIVIDAD)],
      body: filasDeActividad(items).map(sinUltima),
    }
    : {
      ...opcionesDeTabla(COLUMNAS_ACTIVIDAD.length - 1),
      startY: y,
      head: [COLUMNAS_ACTIVIDAD],
      body: filasDeActividad(items),
      foot: [['Total', '', '', '', '', formatoARS(totalDeActividad(items))]],
    });

  dibujarPies(doc);
  doc.save(nombreDeArchivo('actividad', ctx.sufijoArchivo));
}

/**
 * Ficha individual del caballo: sus datos, la genealogía y todo su historial.
 *
 * Es el informe de UN animal, así que el nombre va destacado arriba —igual que
 * en el de Actividad— y no escondido entre los filtros: quien lo recibe tiene
 * que ver de qué caballo se trata antes que ninguna otra cosa.
 *
 * El croquis NO entra todavía: dibujarlo exige aplastar los trazos sobre la
 * imagen de fondo, y eso es una pieza aparte (anotada en TAREAS.md).
 */
export async function descargarFichaCaballo(
  caballo: Caballo,
  eventos: Evento[],
  datos: [string, string][],
  genealogia: [string, string][],
  ctx: ContextoInforme,
): Promise<void> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  const logo = await logoComoPng(LOGO_MM * 12);

  let y = dibujarEncabezado(doc, logo, ctx.campo);
  y = dibujarTitulo(doc, ctx.descripcion, y);

  // Los datos van en DOS columnas de pares rótulo/valor y no en una tabla con
  // encabezado: son campos de una ficha, no filas de un listado, y una tabla
  // con doce filas de dos celdas se lee como una planilla de otra cosa.
  const dibujarPares = (pares: [string, string][], yInicio: number): number => {
    const anchoCol = ANCHO_UTIL / 2;
    const altoFila = 6.5;
    let yy = yInicio;

    pares.forEach(([rotulo, valor], i) => {
      const col = i % 2;
      const x = MARGEN + anchoCol * col;
      if (col === 0 && i > 0) yy += altoFila;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(GRIS_TEXTO);
      doc.text(rotulo.toUpperCase(), x, yy);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(NEGRO);
      doc.text(valor, x, yy + 4.5);
    });

    return yy + altoFila + 5;
  };

  const subtitulo = (texto: string, yy: number): number => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(NEGRO);
    doc.text(texto, MARGEN, yy);
    doc.setDrawColor(GRIS_LINEA);
    doc.setLineWidth(0.3);
    doc.line(MARGEN, yy + 1.5, MARGEN + ANCHO_UTIL, yy + 1.5);
    return yy + 7;
  };

  y = subtitulo('Datos principales', y);
  y = dibujarPares(datos, y);

  y = subtitulo('Genealogía', y);
  y = dibujarPares(genealogia, y);

  y = subtitulo('Historial de eventos', y);

  if (eventos.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(GRIS_TEXTO);
    doc.text('Sin eventos registrados.', MARGEN, y + 2);
  } else {
    autoTable(doc, {
      ...opcionesDeTabla(ctx.sinPlata ? -1 : COLUMNAS_EVENTOS_FICHA.length - 1),
      startY: y,
      head: [ctx.sinPlata ? sinUltima(COLUMNAS_EVENTOS_FICHA) : COLUMNAS_EVENTOS_FICHA],
      body: ctx.sinPlata ? filasDeEventosFicha(eventos).map(sinUltima) : filasDeEventosFicha(eventos),
    });
  }

  dibujarPies(doc);
  doc.save(nombreDeArchivo(`ficha-${caballo.nombre}`, ctx.sufijoArchivo));
}
