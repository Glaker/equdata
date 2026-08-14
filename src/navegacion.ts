// Fuente única de verdad de la navegación principal.
// La consumen el sidebar de desktop y el bottom nav de mobile — no duplicar
// esta lista en ningún componente.
import {
  IconArchive,
  IconBuildingWarehouse,
  IconCalendarEvent,
  IconCash,
  IconHome,
  IconHorse,
  IconMap,
  IconReportAnalytics,
} from '@tabler/icons-react';

export type Vista =
  | 'inicio'
  | 'hacienda'
  | 'bajas'
  | 'agenda'
  | 'potreros'
  | 'caja'
  | 'actividad'
  | 'misEstablecimientos';

/**
 * Vistas que existen pero NO son destinos de la navegación: se llega a ellas
 * desde adentro de otra pantalla. `miCuenta` está acá y no en `Vista` a
 * propósito — se entra por el menú del círculo del header, que es donde todo
 * el mundo la busca; meterla también en el navbar la duplicaba.
 */
export type VistaKey = Vista | 'altaCaballo' | 'fichaCaballo' | 'miCuenta';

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
  inicio: {
    label: 'Inicio', labelCorto: 'Inicio',
    seccion: 'GENERAL', icono: IconHome, primario: true,
  },
  hacienda: {
    label: 'Hacienda Activa', labelCorto: 'Hacienda',
    seccion: 'EQUINOS', icono: IconHorse, primario: true,
  },
  // Destino propio, no un filtro adentro de Hacienda: son dos listas que se
  // miran en momentos distintos (la hacienda, todos los días; las bajas, para
  // consultar un historial). Con el conmutador adentro de Hacienda, el usuario
  // podía quedarse en "bajas" sin registrarlo y creer que perdió los animales.
  // Secundario a propósito: la barra de mobile ya tiene sus 4 primarios y no
  // banca un quinto sin comerse el ancho de los labels.
  bajas: {
    label: 'Historial de Bajas', labelCorto: 'Bajas',
    seccion: 'EQUINOS', icono: IconArchive, primario: false,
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
  // Baja a secundario al entrar Inicio: la barra de mobile no banca 6 ítems
  // sin comerse el ancho de los labels. Lo urgente de Actividad (lo último
  // que pasó en el campo) ya se ve resumido en Inicio; el listado completo
  // con filtros queda a un toque, en "Más".
  actividad: {
    label: 'Registro de Actividad', labelCorto: 'Actividad',
    seccion: 'REPORTES', icono: IconReportAnalytics, primario: false,
  },
  // Sección propia, separada de ESTABLECIMIENTO: aquella habla de lo que hay
  // adentro del campo activo (potreros, caja), ésta administra los campos en
  // sí. Secundaria a propósito — se entra a crear o corregir un campo cada
  // muerte de obispo, no todos los días.
  misEstablecimientos: {
    label: 'Mis Establecimientos', labelCorto: 'Campos',
    seccion: 'MI CUENTA', icono: IconBuildingWarehouse, primario: false,
  },
};

export const SECCIONES = [
  'GENERAL',
  'EQUINOS',
  'ESTABLECIMIENTO',
  'REPORTES',
  'MI CUENTA',
];

export const DESTINOS = Object.entries(VISTAS) as [Vista, DestinoNav][];

/**
 * Ancho del sidebar de desktop. Lo consumen el AppShell y el header, que
 * alinea su barra separadora justo sobre este borde — si el número viviera
 * suelto en dos lados, se desincronizarían al primer ajuste.
 */
export const ANCHO_NAVBAR = 300;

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
