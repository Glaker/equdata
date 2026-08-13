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
  filasDeActividad,
  filasDeCaja,
  nombreDeArchivo,
  totalDeActividad,
  totalesDeCaja,
} from './informes';
import type { DescripcionInforme } from './informes';
import type { ActividadItem } from './hooks/useActividad';
import type { MovimientoCaja } from './types';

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

/** Alto del logo, en mm. El ancho sale igual: el ícono es cuadrado. */
const LOGO_MM = 9;

/**
 * El caballo de la marca, tal como lo dibuja `@tabler/icons-react`.
 *
 * DUPLICADO A CONCIENCIA: `components/LogoEquData.tsx` renderiza el mismo
 * ícono para la pantalla, pero un PDF no puede montar un componente de React.
 * Cuando llegue el logo real hay que cambiar LOS DOS lugares — está anotado en
 * CLAUDE.md y en TAREAS.md.
 */
const TRAZOS_LOGO = [
  'M7 10l-.85 8.507a1.357 1.357 0 0 0 1.35 1.493h.146a2 2 0 0 0 1.857 -1.257l.994 -2.486a2 2 0 0 1 1.857 -1.257h1.292a2 2 0 0 1 1.857 1.257l.994 2.486a2 2 0 0 0 1.857 1.257h.146a1.37 1.37 0 0 0 1.364 -1.494l-.864 -9.506h-8c0 -3 -3 -5 -6 -5l-3 6l2 2l3 -2',
  'M22 14v-2a3 3 0 0 0 -3 -3',
];

/**
 * Convierte el ícono a PNG usando un canvas del navegador.
 *
 * jsPDF no dibuja SVG, así que hay que rasterizarlo. Se genera al triple de
 * tamaño para que no se vea pixelado al imprimir a 300 dpi.
 *
 * Si algo falla (un navegador raro, el canvas bloqueado) devuelve null y el
 * informe sale sin logo: quedarse sin el PDF entero por el dibujito sería
 * bastante peor que quedarse sin el dibujito.
 */
async function logoComoPng(ladoPx: number): Promise<string | null> {
  try {
    const trazos = TRAZOS_LOGO
      .map((d) => `<path d="${d}" />`)
      .join('');
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${ladoPx}" height="${ladoPx}" `
      + `viewBox="0 0 24 24" fill="none" stroke="#141f27" stroke-width="1.7" `
      + `stroke-linecap="round" stroke-linejoin="round">${trazos}</svg>`;

    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    try {
      const imagen = await new Promise<HTMLImageElement>((resolver, rechazar) => {
        const img = new Image();
        img.onload = () => resolver(img);
        img.onerror = rechazar;
        img.src = url;
      });

      const canvas = document.createElement('canvas');
      canvas.width = ladoPx;
      canvas.height = ladoPx;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(imagen, 0, 0, ladoPx, ladoPx);
      return canvas.toDataURL('image/png');
    } finally {
      URL.revokeObjectURL(url);
    }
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
  doc.text('EquData', xTexto, y + 6);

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
}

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

  autoTable(doc, {
    ...opcionesDeTabla(COLUMNAS_ACTIVIDAD.length - 1),
    startY: y,
    head: [COLUMNAS_ACTIVIDAD],
    body: filasDeActividad(items),
    foot: [['Total', '', '', '', formatoARS(totalDeActividad(items))]],
  });

  dibujarPies(doc);
  doc.save(nombreDeArchivo('actividad', ctx.sufijoArchivo));
}
