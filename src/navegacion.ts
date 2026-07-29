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
}

export const VISTAS: Record<Vista, DestinoNav> = {
  hacienda: {
    label: 'Hacienda Activa', labelCorto: 'Hacienda',
    seccion: 'EQUINOS', icono: IconHorse,
  },
  agenda: {
    label: 'Agenda / Tareas', labelCorto: 'Agenda',
    seccion: 'EQUINOS', icono: IconCalendarEvent,
  },
  potreros: {
    label: 'Potreros y Mapa', labelCorto: 'Potreros',
    seccion: 'ESTABLECIMIENTO', icono: IconMap,
  },
  caja: {
    label: 'Caja / Economía', labelCorto: 'Caja',
    seccion: 'ESTABLECIMIENTO', icono: IconCash,
  },
  actividad: {
    label: 'Registro de Actividad', labelCorto: 'Actividad',
    seccion: 'REPORTES', icono: IconReportAnalytics,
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
