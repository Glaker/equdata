// Fuente única de verdad de la navegación principal.
// La consumen el sidebar de desktop y el bottom nav de mobile — no duplicar
// esta lista en ningún componente.
import {
  IconBuildingWarehouse,
  IconCalendarEvent,
  IconCash,
  IconClipboardPlus,
  IconCreditCard,
  IconHome,
  IconHorse,
  IconMap,
  IconReportAnalytics,
  IconUserShield,
  IconUsersGroup,
} from '@tabler/icons-react';

export type Vista =
  | 'inicio'
  | 'hacienda'
  | 'lotes'
  | 'masivos'
  | 'agenda'
  | 'potreros'
  | 'caja'
  | 'equipo'
  | 'actividad'
  | 'misEstablecimientos'
  | 'miPlan';

/**
 * Vistas que existen pero NO son destinos de la navegación: se llega a ellas
 * desde adentro de otra pantalla. `miCuenta` está acá y no en `Vista` a
 * propósito — se entra por el menú del círculo del header, que es donde todo
 * el mundo la busca; meterla también en el navbar la duplicaba.
 */
export type VistaKey = Vista | 'archivados' | 'altaCaballo' | 'fichaCaballo' | 'miCuenta';

/**
 * Qué destino del navbar queda marcado mientras se está en una pantalla que
 * NO es un destino.
 *
 * Los Archivados viven adentro de Hacienda —se entra por su botón, como en
 * RodeoControl—, así que mientras se los mira el ítem que se marca es
 * Hacienda: sin esto el navbar no marcaría nada y el usuario no sabría dónde
 * está parado.
 */
export const destinoActivo = (vista: VistaKey): VistaKey =>
  vista === 'archivados' ? 'hacienda' : vista;

/**
 * El nombre de una pantalla para el "Volver a…" de la ficha. Las que son
 * destinos del navbar dicen su label; los Archivados, el suyo.
 */
export const nombreDePantalla = (vista: VistaKey): string => {
  if (vista === 'archivados') return 'Archivados';
  if (vista in VISTAS) return VISTAS[vista as Vista].label;
  return 'CabalData';
};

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
  /**
   * Sólo para quien administra el campo (dueño o ADMINISTRADOR,
   * `esAdminDelCampo`). Al peón y al veterinario el destino se les OCULTA, no
   * se les deshabilita: un ítem con candado que nunca se va a abrir genera la
   * pregunta "¿por qué no anda?" (skill de diseño, 1.3). El candado queda para
   * el plan vencido, que sí se arregla.
   */
  soloAdmin?: boolean;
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
  // El Historial de Bajas ya NO es un destino: son los "Archivados" y se entra
  // desde el botón de Hacienda, con la cantidad a la vista (pedido de Gero,
  // 26/11/2026, copiando RodeoControl). Se miran poco y le ocupaban un lugar al
  // menú; lo que evitaba quedarse "parado en bajas sin darse cuenta" ahora lo
  // hace el título —dice "Archivados"— y el botón grande de volver.
  // Grupos de MANEJO, no de ubicación: por eso está en EQUINOS y no en
  // ESTABLECIMIENTO al lado de Potreros. El potrero es dónde está el animal —y
  // es del campo—; el lote es para qué se lo agrupa, y es del animal.
  // Secundario: un lote se arma cada tanto y después se usa desde Masivos.
  lotes: {
    label: 'Lotes / Grupos', labelCorto: 'Lotes',
    seccion: 'EQUINOS', icono: IconUsersGroup, primario: false,
  },
  // Destino propio y no un modal adentro de Hacienda. Nació como una acción de
  // la barra de selección y se mudó acá porque la pantalla necesita las dos
  // cosas a la vista al mismo tiempo —el grupo que se está armando y la
  // actividad que se le va a cargar—, y eso adentro de un modal termina
  // apretado. La acción de Hacienda no se sacó: ahora COPIA los marcados acá.
  masivos: {
    label: 'Eventos Masivos', labelCorto: 'Masivos',
    seccion: 'EQUINOS', icono: IconClipboardPlus, primario: false,
  },
  agenda: {
    label: 'Agenda / Tareas', labelCorto: 'Agenda',
    seccion: 'EQUINOS', icono: IconCalendarEvent, primario: true,
  },
  potreros: {
    label: 'Potreros y Mapa', labelCorto: 'Potreros',
    seccion: 'ESTABLECIMIENTO', icono: IconMap, primario: true,
  },
  // De admin, como en RodeoControl: el peón y el veterinario cargan costos
  // (sus eventos y labores generan el movimiento) pero no ven la plata. La RLS
  // de `caja` (migración 023) dice lo mismo: ni siquiera la pueden leer.
  caja: {
    label: 'Caja / Economía', labelCorto: 'Caja',
    seccion: 'ESTABLECIMIENTO', icono: IconCash, primario: false, soloAdmin: true,
  },
  // Quiénes trabajan en el campo y cómo se suma a alguien (código de 6
  // números, migración 023). En ESTABLECIMIENTO y no en MI CUENTA: es la gente
  // de ESTE campo, cambia con el selector. Secundario: se entra a invitar a
  // alguien cada tanto.
  equipo: {
    label: 'Equipo', labelCorto: 'Equipo',
    seccion: 'ESTABLECIMIENTO', icono: IconUserShield, primario: false, soloAdmin: true,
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
  // Es el ÚNICO destino que sigue accesible con el plan vencido (ver
  // `VISTAS_SIN_SUSCRIPCION`): si se bloqueara junto con el resto, el usuario
  // quedaría encerrado sin forma de llegar a la pantalla que le explica cómo
  // salir. Secundario: se entra cuando hay algo que pagar, no todos los días.
  //
  // De admin (RodeoControl): el plan lo paga el dueño. Con el plan VENCIDO la
  // app igual lleva acá a todos —es la pantalla que explica el corte, y para
  // quien no es el titular ya dice "el plan de este campo venció"—.
  miPlan: {
    label: 'Mi Plan', labelCorto: 'Plan',
    seccion: 'MI CUENTA', icono: IconCreditCard, primario: false, soloAdmin: true,
  },
};

/**
 * Vistas que siguen funcionando con la suscripción vencida.
 *
 * Todo lo demás muestra los datos del campo, que es justamente lo que el plan
 * vencido corta. Las tres excepciones no son arbitrarias:
 *
 * · `miPlan` — es la pantalla que EXPLICA el bloqueo y dice cómo salir. Si
 *   entrara en el bloqueo, el usuario quedaría encerrado sin destino válido.
 * · `misEstablecimientos` — quien tiene un campo vencido y otro al día necesita
 *   poder administrarlos igual.
 * · `miCuenta` — son los datos de la persona, no del campo. Nada de lo que hay
 *   ahí (nombre, email, contraseña) depende de que alguien haya pagado.
 *
 * Es `VistaKey[]` y no `Vista[]` a propósito: `miCuenta` no es un destino del
 * navbar, y dejarla afuera de esta lista la bloquearía sin que ningún ítem del
 * nav muestre por qué.
 */
export const VISTAS_SIN_SUSCRIPCION: VistaKey[] = [
  'miPlan',
  'misEstablecimientos',
  'miCuenta',
];

/** Los destinos DEL NAVBAR que se bloquean con el plan vencido. */
export const DESTINOS_BLOQUEABLES: Vista[] = (
  Object.keys(VISTAS) as Vista[]
).filter((v) => !VISTAS_SIN_SUSCRIPCION.includes(v));

/** Los destinos del navbar que sólo ve quien administra el campo. */
export const DESTINOS_SOLO_ADMIN: Vista[] = (
  Object.keys(VISTAS) as Vista[]
).filter((v) => VISTAS[v].soloAdmin);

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

/**
 * Alto del header del AppShell.
 *
 * Vive acá por lo mismo que `ANCHO_NAVBAR`: además del AppShell lo necesita
 * cualquier barra que quiera quedar pegada arriba mientras se scrollea (la de
 * selección de Hacienda). El header es `position: fixed`, así que una barra
 * `sticky` con `top: 0` se le mete por debajo y queda tapada.
 */
export const ALTO_HEADER = 64;

// Lenguaje visual compartido por sidebar y bottom nav sobre fondo petróleo.
// Nunca diferenciar activo/inactivo por opacidad: baja el contraste, que es
// justo lo que este perfil de usuario no tolera.
export const NAV_COLOR_INACTIVO = 'rgba(255,255,255,0.82)';
export const NAV_COLOR_ACTIVO = '#FFFFFF';
export const NAV_FONDO_ACTIVO = 'rgba(255,255,255,0.16)';
export const NAV_ACENTO = '#c08a4a';
// Hover: overlay claro apenas perceptible sobre el petróleo, nunca un fondo
// claro (el default de Mantine deja texto blanco sobre blanco). La señal
// fuerte de hover es el contorno suela, no el relleno.
export const NAV_FONDO_HOVER = 'rgba(255,255,255,0.06)';
