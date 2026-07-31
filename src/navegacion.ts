// Fuente única de verdad de la navegación principal.
// La consumen el sidebar de desktop y el bottom nav de mobile — no duplicar
// esta lista en ningún componente.
import {
  IconCalendarEvent,
  IconCash,
  IconHorse,
  IconMap,
  IconReportAnalytics,
} from '@tabler/icons-react';

export type Vista = 'hacienda' | 'agenda' | 'potreros' | 'caja' | 'actividad';
export type VistaKey = Vista | 'altaCaballo' | 'fichaCaballo';

export interface DestinoNav {
  /** Label completo, usado en el sidebar de desktop. */
  label: string;
  /** Label corto para el bottom nav de mobile (menos ancho disponible). */
  labelCorto: string;
  seccion: string;
  icono: typeof IconHorse;
  /**
   * Único lugar donde se decide qué destinos van directo en la barra de
   * mobile. Un destino nuevo default a `false` (vive en el sidebar completo,
   * accesible desde el botón "Más") salvo que se decida promoverlo acá.
   */
  primario: boolean;
}

export const VISTAS: Record<Vista, DestinoNav> = {
  hacienda: {
    label: 'Hacienda Activa', labelCorto: 'Hacienda',
    seccion: 'EQUINOS', icono: IconHorse, primario: true,
  },
  agenda: {
    label: 'Agenda / Tareas', labelCorto: 'Agenda',
    seccion: 'EQUINOS', icono: IconCalendarEvent, primario: true,
  },
  potreros: {
    label: 'Potreros y Mapa', labelCorto: 'Potreros',
    seccion: 'ESTABLECIMIENTO', icono: IconMap, primario: true,
  },
  caja: {
    label: 'Caja / Economía', labelCorto: 'Caja',
    seccion: 'ESTABLECIMIENTO', icono: IconCash, primario: false,
  },
  actividad: {
    label: 'Registro de Actividad', labelCorto: 'Actividad',
    seccion: 'REPORTES', icono: IconReportAnalytics, primario: true,
  },
};

export const SECCIONES = ['EQUINOS', 'ESTABLECIMIENTO', 'REPORTES'];

export const DESTINOS = Object.entries(VISTAS) as [Vista, DestinoNav][];

// Lenguaje visual compartido por sidebar y bottom nav sobre fondo marino.
// Nunca diferenciar activo/inactivo por opacidad: baja el contraste, que es
// justo lo que este perfil de usuario no tolera.
export const NAV_COLOR_INACTIVO = 'rgba(255,255,255,0.82)';
export const NAV_COLOR_ACTIVO = '#FFFFFF';
export const NAV_FONDO_ACTIVO = 'rgba(255,255,255,0.16)';
export const NAV_ACENTO = '#D4AF37';
// Hover: overlay claro apenas perceptible sobre el marino, nunca un fondo
// claro (el default de Mantine deja texto blanco sobre blanco). La señal
// fuerte de hover es el contorno dorado, no el relleno.
export const NAV_FONDO_HOVER = 'rgba(255,255,255,0.06)';
