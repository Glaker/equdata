// Estado de una suscripción a partir de su fecha de vencimiento.
//
// Es el ESPEJO EXACTO de `suscripcion_estado_derivado(date)` en la base
// (migración 007). Las dos tienen que decir lo mismo el mismo día, así que si
// cambia una regla acá, cambia allá — y al revés.
//
// Puro a propósito: `hoy` entra siempre por parámetro en vez de leerse acá
// adentro. Es lo que permite que `scripts/verificar-suscripcion.ts` ejercite el
// día del vencimiento, el día anterior y el siguiente sin tocar el reloj del
// sistema, que es justo donde estos cálculos se rompen.
import dayjs from 'dayjs';
import { formatoARS } from './formato';
import type { Plan } from './types';

/**
 * Cuántos días antes del vencimiento se empieza a avisar.
 *
 * Siete y no treinta: el aviso tiene que llegar cuando todavía se puede hacer
 * algo, pero un cartel naranja que vive un mes entero deja de leerse mucho
 * antes de que el plan se venza.
 */
export const DIAS_AVISO_VENCIMIENTO = 7;

export type UrgenciaSuscripcion =
  /** Ya pasó la fecha. El campo está bloqueado. */
  | 'vencida'
  /** Vence dentro de la ventana de aviso. Todavía se puede usar todo. */
  | 'porVencer'
  /** Vence, pero falta. */
  | 'vigente'
  /** Sin fecha de vencimiento: no se vence nunca. */
  | 'sinVencimiento';

/**
 * Semáforo de la suscripción. Mismo criterio de color que el resto de la app
 * (rojo/naranja = requiere acción, verde = al día, gris = no aplica).
 */
export const colorUrgenciaSuscripcion: Record<UrgenciaSuscripcion, string> = {
  vencida: 'red',
  porVencer: 'orange',
  vigente: 'verde',
  sinVencimiento: 'gray',
};

/**
 * Días que faltan para el vencimiento. Negativo si ya pasó, `null` si no hay
 * fecha.
 *
 * Las dos fechas se comparan como día calendario (`startOf('day')`), no como
 * instantes: sin eso, "faltan 0 días" y "faltan 1 día" dependerían de la hora a
 * la que el usuario abre la app.
 */
export function diasHastaVencimiento(
  fechaVencimiento: string | null | undefined,
  hoy: string,
): number | null {
  if (!fechaVencimiento) return null;
  return dayjs(fechaVencimiento).startOf('day').diff(dayjs(hoy).startOf('day'), 'day');
}

/**
 * Si el acceso al campo está cortado.
 *
 * **El día del vencimiento TODAVÍA cuenta como vigente.** A alguien que pagó
 * hasta el 30 no se le corta el acceso el 30 a la mañana: se le corta el 31.
 * Es la misma regla que el `<` de la función SQL, y es la que hay que mirar
 * primero cuando alguien reporte "me bloqueó un día antes".
 */
export function estaVencida(
  fechaVencimiento: string | null | undefined,
  hoy: string,
): boolean {
  const dias = diasHastaVencimiento(fechaVencimiento, hoy);
  return dias !== null && dias < 0;
}

export function urgenciaSuscripcion(
  fechaVencimiento: string | null | undefined,
  hoy: string,
): UrgenciaSuscripcion {
  const dias = diasHastaVencimiento(fechaVencimiento, hoy);
  if (dias === null) return 'sinVencimiento';
  if (dias < 0) return 'vencida';
  if (dias <= DIAS_AVISO_VENCIMIENTO) return 'porVencer';
  return 'vigente';
}

/**
 * La frase que se muestra al lado del plan.
 *
 * Dice el estado con todas las letras y no un número pelado: "Vence en 3 días"
 * se entiende sin contexto, "3" no. Mismo criterio que las etiquetas de período
 * de Caja.
 */
export function textoVencimiento(
  fechaVencimiento: string | null | undefined,
  hoy: string,
): string {
  const dias = diasHastaVencimiento(fechaVencimiento, hoy);
  if (dias === null) return 'Sin vencimiento';
  if (dias < 0) {
    const pasados = Math.abs(dias);
    return pasados === 1 ? 'Venció ayer' : `Venció hace ${pasados} días`;
  }
  if (dias === 0) return 'Vence hoy';
  if (dias === 1) return 'Vence mañana';
  return `Vence en ${dias} días`;
}

/** Fecha de vencimiento en el formato que se lee en Argentina (DD/MM/AAAA). */
export function formatoFecha(fecha: string | null | undefined): string {
  if (!fecha) return '—';
  // Se parte el string en vez de pasarlo por `new Date()`: un `DATE` de Postgres
  // llega como 'YYYY-MM-DD' y `new Date('2026-08-14')` lo interpreta como UTC
  // medianoche, que en Argentina (UTC-3) es el día ANTERIOR. El vencimiento se
  // mostraría corrido un día para atrás.
  const [anio, mes, dia] = fecha.split('-');
  if (!anio || !mes || !dia) return '—';
  return `${dia}/${mes}/${anio}`;
}

export interface UsoDelPlan {
  actual: number;
  limite: number;
  /** 0 a 100, recortado. Para la barra de progreso. */
  porcentaje: number;
  /** Ya no entra ninguno más. */
  alLimite: boolean;
}

/**
 * Cuánto del cupo está usado. Se recorta a 100 a propósito: si por un cambio de
 * plan hacia abajo el campo quedó con más animales que el límite nuevo, la barra
 * se muestra llena y no desbordada — el dato de que se pasó ya lo da el texto
 * "23 de 20", que no se recorta.
 */
export function usoDelPlan(actual: number, limite: number): UsoDelPlan {
  // Un límite en cero o negativo no es un plan, es un dato roto. Se informa como
  // 100% en vez de dividir por cero y mostrar NaN en pantalla.
  if (limite <= 0) {
    return { actual, limite, porcentaje: 100, alLimite: true };
  }
  const porcentaje = Math.min(100, Math.round((actual / limite) * 100));
  return { actual, limite, porcentaje, alLimite: actual >= limite };
}

// ---------------------------------------------------------------------------
// Catálogo de planes
// ---------------------------------------------------------------------------

/** "Hasta 100 animales · 3 establecimientos". Los dos límites, siempre juntos. */
export function textoLimitesPlan(plan: Plan): string {
  const campos = plan.limite_establecimientos === 1
    ? '1 establecimiento'
    : `${plan.limite_establecimientos} establecimientos`;
  return `Hasta ${plan.limite_caballos} animales · ${campos}`;
}

/**
 * Si el plan alcanza para lo que la cuenta ya tiene cargado. Con `<=` y no `<`:
 * un campo con exactamente 50 animales entra en un plan de 50 — lo que no
 * puede es cargar el 51.
 *
 * `animales` es el TOTAL de la cuenta (migración 022), no el del campo activo.
 */
export function planAlcanza(plan: Plan, animales: number, campos: number): boolean {
  return animales <= plan.limite_caballos && campos <= plan.limite_establecimientos;
}

/**
 * El plan más chico que alcanza para lo que ya hay, en el orden del catálogo.
 * `null` si ninguno alcanza: es un caso a hablar, no a resolver eligiendo el
 * más grande como si alcanzara.
 */
export function planQueAlcanza(
  planes: Plan[],
  animales: number,
  campos: number,
): Plan | null {
  const ordenados = [...planes].sort((a, b) => a.orden - b.orden);
  return ordenados.find((p) => planAlcanza(p, animales, campos)) ?? null;
}

/**
 * Cómo se lee en pantalla el plan de una suscripción: el título del catálogo si
 * está ahí ("Básico"), y si no el nombre guardado tal cual (PRUEBA y los planes
 * cargados a mano antes del catálogo no tienen título).
 */
export function tituloDePlan(planes: Plan[], nombre: string): string {
  return planes.find((p) => p.nombre === nombre)?.titulo ?? nombre;
}

/**
 * El mensaje de WhatsApp/mail para pedir un plan. Lleva el precio escrito: es
 * lo que el que lo recibe tiene que contrastar contra la transferencia, y un
 * pedido sin monto obliga a ir a buscarlo.
 */
export function mensajePedidoPlan(
  plan: Plan,
  nombreCampo: string,
  userId: string,
): string {
  return `Hola! Quiero contratar el plan ${plan.titulo} de CabalData (${formatoARS(plan.precio_mensual)} por mes). Mi campo es "${nombreCampo}" y mi ID de cuenta es ${userId.substring(0, 8)}.`;
}
