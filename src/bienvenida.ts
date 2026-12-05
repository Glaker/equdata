/**
 * Guía para el usuario NUEVO — PURO. Adaptado del "¿Qué querés hacer?" de
 * RodeoControl.
 *
 * Dos piezas:
 *  - `faltanDatosPersonales()`: si el paso 1 de la bienvenida tiene algo que
 *    pedir (o puede arrancar directo en el campo).
 *  - `pasosPendientes()` / `mostrarGuia()`: qué renglones lleva la tarjeta
 *    "¿Qué querés hacer?" de Inicio y cuándo se apaga.
 *
 * La tarjeta se DERIVA DEL DATO, nunca de un flag: un "ya la vi" en
 * localStorage miente apenas se cambia de teléfono o se limpia el navegador, y
 * lo que importa es si el campo está armado, no si alguien vio una tarjeta.
 * La única marca por dispositivo es la de Mi Plan, que no tiene un dato
 * detrás — y está cubierta por `campoArmado` (ver abajo).
 */
import type { PerfilUsuario } from './types';
import { telefonoInternacional } from './telefono';

/** Un renglón de la guía. */
export type PasoGuia = 'animal' | 'potrero' | 'tarea' | 'evento' | 'lote' | 'plan';

/**
 * Lo que ejecuta App al elegir un renglón. No es lo mismo que el paso:
 * "Registrar un evento" sin animales lleva al alta (ver `accionDePaso`).
 */
export type AccionGuia = 'animal' | 'potrero' | 'tarea' | 'masivos' | 'lote' | 'plan';

/** Cuánto hay cargado en el campo. Todo sale de datos que Inicio ya trae. */
export interface DatosGuia {
  animales: number;
  potreros: number;
  tareas: number;
  eventos: number;
  lotes: number;
  /** Tocó "Mirá tu plan" en este dispositivo. */
  vioPlan: boolean;
}

/**
 * A partir de cuántos eventos la tarjeta se va aunque falten pasos.
 *
 * Es para el campo que ya viene trabajando y nunca va a crear un lote: a esa
 * altura la tarjeta dejó de ser una guía y pasó a ser un reproche fijo arriba
 * de la pantalla que más se mira. Mismo corte que RodeoControl.
 */
export const ACTIVIDAD_PARA_OCULTAR = 20;

/**
 * Los pasos que se verifican contra la base, en el orden en que se ofrecen.
 * Es el orden en que se arma un campo: sin animales no hay a quién vacunar, y
 * el potrero va antes de la tarea porque es lo que se pide en el alta.
 */
const PASOS_CON_DATO: { paso: PasoGuia; hecho: (d: DatosGuia) => boolean }[] = [
  { paso: 'animal', hecho: (d) => d.animales > 0 },
  { paso: 'potrero', hecho: (d) => d.potreros > 0 },
  { paso: 'tarea', hecho: (d) => d.tareas > 0 },
  { paso: 'evento', hecho: (d) => d.eventos > 0 },
  { paso: 'lote', hecho: (d) => d.lotes > 0 },
];

/** Todos los pasos con dato están hechos: el campo ya está armado. */
export const campoArmado = (d: DatosGuia): boolean =>
  PASOS_CON_DATO.every((p) => p.hecho(d));

/**
 * Los renglones que todavía faltan, en orden.
 *
 * Sólo los PENDIENTES: un paso cumplido hace meses no es información, es un
 * renglón tachado ocupando lugar en la pantalla más mirada de la app.
 *
 * Con el campo armado devuelve vacío AUNQUE la marca de Mi Plan no esté. La
 * marca vive en cada navegador, así que quien la tocó en la computadora abre
 * el celular y le aparecería de nuevo — y con todo lo demás hecho sería el
 * ÚNICO renglón: una guía de primeros pasos de un ítem en un campo que hace
 * meses que funciona.
 */
export function pasosPendientes(d: DatosGuia): PasoGuia[] {
  if (campoArmado(d)) return [];
  const conDato = PASOS_CON_DATO.filter((p) => !p.hecho(d)).map((p) => p.paso);
  return d.vioPlan ? conDato : [...conDato, 'plan'];
}

/**
 * Si la tarjeta se muestra.
 *
 * Sólo al DUEÑO: armar el campo —potreros, lotes, el plan— es tarea del que lo
 * creó. Quien entra con un código (peón, veterinario o administrador) llega
 * a un campo que ya existe, y "Mirá tu plan" ni siquiera es su plan.
 */
export function mostrarGuia(d: DatosGuia, esDueno: boolean): boolean {
  return esDueno
    && d.eventos < ACTIVIDAD_PARA_OCULTAR
    && pasosPendientes(d).length > 0;
}

/**
 * Qué hace un renglón. "Registrar un evento" sin animales cargados NO va a
 * Masivos: una lista vacía de dónde elegir es un callejón sin salida. Va al
 * alta, y el texto del renglón lo dice (`requierePrimeroUnAnimal`).
 */
export function accionDePaso(paso: PasoGuia, hayAnimales: boolean): AccionGuia {
  if (paso === 'evento') return hayAnimales ? 'masivos' : 'animal';
  return paso;
}

export const requierePrimeroUnAnimal = (paso: PasoGuia, hayAnimales: boolean): boolean =>
  paso === 'evento' && !hayAnimales;

/**
 * Si al usuario le falta algo de lo que pide el paso 1 de la bienvenida.
 *
 * Quien se registró, cargó sus datos y cerró antes de crear el campo vuelve
 * directo al paso del campo: pedirle de nuevo lo que ya dio es lo que hace
 * sentir que la app no guardó nada. El teléfono cuenta como cargado sólo si
 * sirve para llamar (`telefonoInternacional()`): uno viejo de texto libre que
 * no se entiende vuelve a pedirse, con la caja de país + número.
 */
export function faltanDatosPersonales(p: PerfilUsuario): boolean {
  return !p.nombre
    || !p.apellido
    || telefonoInternacional(p.telefono) === null;
}
