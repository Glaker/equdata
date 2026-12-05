import {
  AsYouType, getCountries, getCountryCallingCode, parsePhoneNumberFromString,
  type CountryCode, type PhoneNumber,
} from 'libphonenumber-js';

/**
 * Teléfono de la persona (paso 1 de la bienvenida y Mi cuenta) — PURO.
 * Portado de RodeoControl (`utils/telefono.ts`).
 *
 * Se carga en dos partes: el PAÍS (que pone el prefijo, `+54`) y el número sin
 * prefijo, que se formatea mientras se escribe. Se GUARDA siempre en formato
 * internacional (`+54 9 2345 12 3456`, `+598 99 123 456`): así todos los
 * teléfonos de `user_metadata.telefono` quedan escritos igual y sirven para
 * llamar o abrir WhatsApp sin adivinar de dónde son. Antes se guardaba "tal
 * cual se tipeó" y la única regla era contar dígitos: "11 5555-5555" y
 * "011 15 5555 5555" eran el mismo número escrito de dos formas, y ninguna
 * de las dos servía para un `wa.me`.
 *
 * Argentina: se escribe característica + número ("2345 123456",
 * "11 1234 5678"); el 0, el 15 y el 9 que muchos tipean por costumbre se
 * aceptan y se limpian. Se guarda como CELULAR (`+54 9 …`), porque el contacto
 * real es por WhatsApp y un fijo sin 15 no se distingue de un celular.
 *
 * Los datos viejos (texto libre de antes) se leen como argentinos si no traen
 * `+`.
 */

export type { CountryCode };

export interface TelefonoEntrada {
  pais: CountryCode;
  /** Lo que se ve en la caja: sólo el número del país, ya formateado (sin prefijo). */
  numero: string;
}

export interface OpcionPais {
  pais: CountryCode;
  nombre: string;
  /** `+54` */
  prefijo: string;
}

export const PAIS_POR_DEFECTO: CountryCode = 'AR';
const MAX_DIGITOS = 15;

/* Los que más van a aparecer, arriba de la lista: Argentina y los vecinos. */
const PRIMEROS: CountryCode[] = ['AR', 'UY', 'PY', 'BO', 'CL', 'BR'];

/* Zona horaria → país, para los que más importan. La zona dice dónde está el
   aparato mejor que el idioma del navegador (muchos teléfonos argentinos
   vienen en `es-ES` o `en-US`). */
const PAIS_POR_ZONA: Record<string, CountryCode> = {
  'America/Montevideo': 'UY',
  'America/Asuncion': 'PY',
  'America/La_Paz': 'BO',
  'America/Santiago': 'CL',
  'America/Punta_Arenas': 'CL',
  'America/Sao_Paulo': 'BR',
  'America/Bahia': 'BR',
  'America/Fortaleza': 'BR',
  'America/Recife': 'BR',
  'America/Manaus': 'BR',
  'America/Cuiaba': 'BR',
  'America/Campo_Grande': 'BR',
  'America/Belem': 'BR',
  'America/Lima': 'PE',
  'America/Bogota': 'CO',
  'America/Mexico_City': 'MX',
  'America/Caracas': 'VE',
  'America/Guayaquil': 'EC',
  'Europe/Madrid': 'ES',
};

let paises: Set<string> | null = null;
const esPais = (p: string): p is CountryCode => {
  paises ??= new Set(getCountries());
  return paises.has(p);
};

/** País del aparato: zona horaria, después la región del idioma, y si no, Argentina. */
export function paisDelAparato(): CountryCode {
  try {
    const zona = Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
    if (zona.startsWith('America/Argentina/') || zona === 'America/Buenos_Aires' || zona === 'America/Cordoba') return 'AR';
    if (PAIS_POR_ZONA[zona]) return PAIS_POR_ZONA[zona];
  } catch { /* sin Intl: sigue con el idioma */ }

  const idiomas = typeof navigator !== 'undefined' ? (navigator.languages ?? [navigator.language]) : [];
  for (const idioma of idiomas) {
    const region = idioma?.split('-')[1]?.toUpperCase();
    if (region && esPais(region)) return region;
  }
  return PAIS_POR_DEFECTO;
}

export const prefijoDe = (pais: CountryCode) => `+${getCountryCallingCode(pais)}`;

let opciones: OpcionPais[] | null = null;
/** Todos los países con su prefijo, Argentina y vecinos primero y el resto por nombre. */
export function opcionesPaises(): OpcionPais[] {
  if (opciones) return opciones;
  let nombres: Intl.DisplayNames | null = null;
  try { nombres = new Intl.DisplayNames(['es'], { type: 'region' }); } catch { /* sin DisplayNames: el código */ }
  const todas = getCountries().map((pais) => ({
    pais,
    nombre: nombres?.of(pais) ?? pais,
    prefijo: prefijoDe(pais),
  }));
  const primeros = PRIMEROS.map((p) => todas.find((o) => o.pais === p)!).filter(Boolean);
  const resto = todas
    .filter((o) => !PRIMEROS.includes(o.pais))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  opciones = [...primeros, ...resto];
  return opciones;
}

/* Argentina: la característica nunca empieza con 0 ni con 9, así que un 0 o un
   9 al principio es el 0 de larga distancia o el 9 del celular internacional
   que el usuario tipeó por costumbre. */
const limpiarInicio = (pais: CountryCode, digitos: string) =>
  pais === 'AR' ? digitos.replace(/^[09]+/, '') : digitos;

/* Argentina se agrupa como se escribe acá ("2345 12-3456"); afuera, como en el
   formato internacional sin el prefijo ("99 123 456"), que es como se lo pasa
   a alguien de otro país. */
function agrupar(pais: CountryCode, digitos: string): string {
  if (pais === 'AR') return new AsYouType('AR').input(digitos);
  const prefijo = prefijoDe(pais);
  const conPrefijo = new AsYouType().input(prefijo + digitos);
  return conPrefijo.startsWith(prefijo) ? conPrefijo.slice(prefijo.length).trim() : digitos;
}

/** Formatea lo que se va escribiendo: sólo deja dígitos y los agrupa como se usan en ese país. */
export function formatearMientrasEscribe(pais: CountryCode, texto: string): string {
  const digitos = limpiarInicio(pais, texto.replace(/\D/g, '')).slice(0, MAX_DIGITOS);
  if (!digitos) return '';
  return agrupar(pais, digitos);
}

/**
 * Lo que alguien pega con el prefijo adelante ("+598 99 123 456"): devuelve el
 * país y el número. `null` si no empieza con `+` o no se entiende.
 */
export function leerPegadoInternacional(texto: string): TelefonoEntrada | null {
  if (!texto.trim().startsWith('+')) return null;
  const p = parsePhoneNumberFromString(texto);
  if (!p?.country) return null;
  return aEntrada(p);
}

function aEntrada(p: PhoneNumber): TelefonoEntrada {
  const pais = (p.country ?? PAIS_POR_DEFECTO) as CountryCode;
  const nacional = pais === 'AR' ? p.nationalNumber.replace(/^9/, '') : p.nationalNumber;
  return { pais, numero: agrupar(pais, nacional) };
}

/* Argentina: si quedó sin el 9 (no tipeó 15), se toma como celular. */
function comoCelularArgentino(p: PhoneNumber): PhoneNumber {
  if (p.country !== 'AR' || p.nationalNumber.startsWith('9')) return p;
  const celular = parsePhoneNumberFromString(`+549${p.nationalNumber}`);
  return celular?.isValid() ? celular : p;
}

function interpretar(e: TelefonoEntrada): PhoneNumber | undefined {
  const digitos = e.numero.replace(/\D/g, '');
  if (!digitos) return undefined;
  const p = parsePhoneNumberFromString(digitos, e.pais);
  return p ? comoCelularArgentino(p) : undefined;
}

/**
 * Lo guardado en `user_metadata.telefono` → el número completo con el prefijo
 * del país (`+5492345123456`), que es lo que piden `tel:` y `wa.me` (sin el
 * `+`). `null` si no alcanza para llamar o escribir. Un argentino sin el 9 se
 * toma como celular, igual que al guardarlo.
 */
export function telefonoInternacional(guardado: string | null | undefined): string | null {
  const texto = (guardado ?? '').trim();
  if (!texto) return null;
  const p = parsePhoneNumberFromString(texto, texto.startsWith('+') ? undefined : PAIS_POR_DEFECTO);
  const celular = p ? comoCelularArgentino(p) : undefined;
  return celular?.isValid() ? celular.number : null;
}

/** Lo guardado (internacional, o texto libre viejo) → lo que se muestra para editar. */
export function leerTelefonoGuardado(
  guardado: string | null | undefined,
  paisSinDato: CountryCode = PAIS_POR_DEFECTO,
): TelefonoEntrada {
  const texto = (guardado ?? '').trim();
  if (!texto) return { pais: paisSinDato, numero: '' };
  const p = texto.startsWith('+')
    ? parsePhoneNumberFromString(texto)
    : parsePhoneNumberFromString(texto, PAIS_POR_DEFECTO);
  if (p?.country) return aEntrada(comoCelularArgentino(p));
  const pais = texto.startsWith('+') ? paisSinDato : PAIS_POR_DEFECTO;
  return { pais, numero: formatearMientrasEscribe(pais, texto) };
}

/**
 * Al salir de la caja: deja el número prolijo (en Argentina, sin el 0 ni el
 * 15). Si todavía no es un número completo, lo deja como está.
 */
export function prolijar(e: TelefonoEntrada): TelefonoEntrada {
  const p = interpretar(e);
  return p?.isValid() ? aEntrada(p) : e;
}

export type ResultadoTelefono =
  | { ok: true; valor: string }
  | { ok: false; motivo: string };

/**
 * Lo que va a `user_metadata.telefono`: el número en formato internacional, o
 * el motivo por el que no se puede guardar. Vacío da `{ ok: true, valor: '' }`
 * (quien lo exige lo chequea aparte: `esquemaPerfil` en `validaciones.ts`).
 */
export function telefonoParaGuardar(e: TelefonoEntrada): ResultadoTelefono {
  if (!e.numero.replace(/\D/g, '')) return { ok: true, valor: '' };
  const p = interpretar(e);
  if (!p?.isValid()) {
    return {
      ok: false,
      motivo: e.pais === 'AR'
        ? 'Revisá el teléfono: va la característica y el número, por ejemplo 2345 123456 o 11 1234 5678.'
        : 'Revisá el teléfono: al número le faltan o le sobran dígitos.',
    };
  }
  return { ok: true, valor: p.formatInternational() };
}
