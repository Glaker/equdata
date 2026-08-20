// Presentación y normalización de texto: cómo se muestra un dato y cómo se
// compara uno que el usuario tipeó a mano. Vive acá y no en types.ts porque
// no es dominio.
import {
  colorCondicion, colorEstado, esCaballoActivo, ordenarCondiciones,
} from './types';
import type {
  CategoriaCaballo,
  CondicionCaballo,
  EstadoCaballo,
  PerfilUsuario,
  RolCampo,
  TipoEvento,
} from './types';

/** Monto en pesos, sin decimales cuando son enteros. */
export const formatoARS = (n: number): string =>
  `$${n.toLocaleString('es-AR', { minimumFractionDigits: 0 })}`;

// Marcas diacríticas Unicode, escritas con escapes ASCII a propósito: el
// rango literal se corrompe en cuanto un editor reescribe el archivo.
const TILDES = new RegExp('[\\u0300-\\u036f]', 'g');

/**
 * Sin espacios de sobra, sin mayúsculas y sin tildes.
 *
 * Para comparar textos que el usuario tipeó a mano y no tienen por qué
 * coincidir carácter a carácter: "Criollo" vs " criollo", "Relámpago" vs
 * "relampago". Lo usan el control de duplicados y el buscador de Hacienda —
 * si los dos no normalizan igual, buscar un animal por su nombre falla
 * justo cuando el nombre tiene tilde.
 */
export const normalizarTexto = (texto: string): string =>
  texto.trim().toLowerCase().normalize('NFD').replace(TILDES, '');

/** Sólo los dígitos: el microchip se tipea con puntos, guiones o nada. */
export const soloDigitos = (texto: string): string => texto.replace(/\D/g, '');

/** Cuántos dígitos del microchip se muestran en las listas. */
export const DIGITOS_CHIP_VISIBLES = 4;

/**
 * El microchip como se muestra en un listado: sólo los últimos cuatro dígitos,
 * precedidos por "…".
 *
 * Son quince dígitos y en una fila se leen como un número de serie que nadie
 * termina de recorrer — ocupan la columna más ancha de la hacienda para
 * aportar, en la práctica, el final. Es el mismo motivo por el que el buscador
 * es la ÚNICA excepción a "buscar por el comienzo" y matchea el chip por
 * cualquier parte: la gente se acuerda de los últimos.
 *
 * El "…" adelante NO es decoración: sin él, cuatro dígitos sueltos se leen como
 * el chip entero y quien compara contra un papel piensa que el dato está mal
 * cargado. Con los puntos suspensivos se lee como lo que es, un final.
 *
 * Normaliza con `soloDigitos()` antes de cortar: los chips viejos pueden tener
 * puntos o guiones, y sin eso "…-123" sería un final que no existe.
 *
 * Devuelve null cuando no hay chip, para que quien la llama decida qué poner
 * ahí (en la hacienda, la columna queda vacía y no desaparece).
 */
export const microchipCorto = (microchip?: string | null): string | null => {
  const digitos = soloDigitos(microchip ?? '');
  if (!digitos) return null;
  // Un chip más corto que el recorte se muestra ENTERO y sin "…": no hay nada
  // omitido que anunciar.
  if (digitos.length <= DIGITOS_CHIP_VISIBLES) return digitos;
  return `…${digitos.slice(-DIGITOS_CHIP_VISIBLES)}`;
};

/** Argentina, en minutos respecto de UTC. Fijo: acá no hay horario de verano
 *  (mismo criterio que `ahoraEnArgentina()` en InicioView.tsx). */
const OFFSET_ARGENTINA_MIN = -180;

/**
 * Hora 'HH:mm' de un timestamp completo (ej. `created_at`), en horario de
 * Argentina fijo — no el del dispositivo que mira la pantalla ni el del
 * servidor que corre el script de verificación. Sin esto, alguien que abre la
 * app desde otro huso vería una hora de carga distinta a la real.
 */
/**
 * Día 'YYYY-MM-DD' de un timestamp completo, en horario de Argentina.
 *
 * Existe para poder comparar el día en que se CARGÓ algo contra el día en que
 * PASÓ: `created_at` viene en UTC, así que recortar los diez primeros
 * caracteres da el día equivocado para todo lo cargado después de las nueve de
 * la noche — que en un campo es media jornada.
 */
export function fechaArgentina(iso: string): string {
  const corrido = new Date(new Date(iso).getTime() + OFFSET_ARGENTINA_MIN * 60_000);
  return corrido.toISOString().slice(0, 10);
}

export function horaArgentina(iso: string): string {
  const fecha = new Date(iso);
  const minutosUTC = fecha.getUTCHours() * 60 + fecha.getUTCMinutes();
  const total = ((minutosUTC + OFFSET_ARGENTINA_MIN) % 1440 + 1440) % 1440;
  const horas = Math.floor(total / 60);
  const minutos = total % 60;
  return `${String(horas).padStart(2, '0')}:${String(minutos).padStart(2, '0')}`;
}

/**
 * ¿Alguna palabra de `texto` empieza con `buscado`?
 *
 * Los dos tienen que venir ya normalizados. Por el COMIENZO de palabra y no
 * por cualquier parte: escribir "u" no tiene que traer a Trueno. Se prueba
 * palabra por palabra para que "Don Trueno" aparezca con "don" y con
 * "trueno", pero nunca con "rueno".
 *
 * Es la misma regla en Hacienda, Agenda y Caja: el buscador se comporta igual
 * en toda la app, así se aprende una sola vez.
 */
export const empiezaAlgunaPalabra = (texto: string, buscado: string): boolean =>
  texto.split(/\s+/).some((palabra) => palabra.startsWith(buscado));

/**
 * ¿El texto buscado corresponde a alguno de estos campos?
 *
 * Los nulos se ignoran (un movimiento sin detalle, una tarea sin animal), y
 * un buscador vacío deja pasar todo — así el caso "sin búsqueda" no necesita
 * ningún caso especial en quien la llama.
 */
export function coincideEnCampos(
  buscado: string,
  campos: (string | null | undefined)[],
): boolean {
  const texto = normalizarTexto(buscado);
  if (texto === '') return true;
  return campos.some(
    (campo) => campo != null && empiezaAlgunaPalabra(normalizarTexto(campo), texto),
  );
}

/**
 * Nombre legible de cada categoría. Única fuente: lo consumen el formulario
 * de alta/edición y el filtro de Hacienda, y tienen que decir lo mismo.
 */
export const LABEL_CATEGORIA: Record<CategoriaCaballo, string> = {
  PADRILLO: 'Padrillo',
  CAPADO: 'Capado',
  YEGUA: 'Yegua',
  POTRILLO: 'Potrillo',
  POTRANCA: 'Potranca',
  YEGUA_RECEPTORA: 'Yegua receptora',
};

/**
 * Nombre legible de cada tipo de evento.
 *
 * En pantalla nunca va el valor crudo del enum: se lee "Desparasitación", no
 * `DESPARASITACION`. Vive acá y no en la ficha —que es donde nació— desde que
 * el Registro de actividad necesitó las mismas etiquetas: con una copia en
 * cada vista, el mismo evento terminaba llamándose distinto según dónde se lo
 * mirara. Lo consumen la ficha del caballo, el registro de actividad y, por
 * arrastre, el PDF del registro.
 */
export const LABEL_EVENTO: Record<TipoEvento, string> = {
  VACUNACION: 'Vacunación',
  DESPARASITACION: 'Desparasitación',
  ECOGRAFIA: 'Ecografía',
  TACTO: 'Tacto',
  PREÑEZ: 'Preñez',
  PARTO: 'Parto',
  DESTETE: 'Destete',
  DOMA: 'Doma',
  TRATAMIENTO: 'Tratamiento',
  ENFERMEDAD: 'Enfermedad',
  LESION: 'Lesión',
  ALTA_MEDICA: 'Alta médica',
  HERRADO: 'Herrado',
  DENTADO: 'Dentado',
  BAJA: 'Baja',
  VENTA: 'Venta',
  OTRO: 'Otro',
};

/**
 * Nombre legible de cada condición.
 *
 * "Preñada" no tiene masculino a propósito: la condición sólo se le aplica a
 * una hembra (ver `efectoEnCondicion`). Enfermo y lesionado, en cambio, los
 * lleva cualquiera, y se escriben en masculino genérico como el resto de los
 * enums de la app — el badge acompaña al nombre del animal, que ya dice cuál es.
 */
export const LABEL_CONDICION: Record<CondicionCaballo, string> = {
  ENFERMO: 'Enfermo',
  LESIONADO: 'Lesionado',
  'PREÑADA': 'Preñada',
};

/** Nombre legible de cada estado, para badges y filtros. */
export const LABEL_ESTADO: Record<EstadoCaballo, string> = {
  ACTIVO: 'Activo',
  VENDIDO: 'Vendido',
  MUERTO: 'Muerto',
  ELIMINADO: 'Eliminado',
};

/**
 * Plural de cada estado, para las tarjetas de conteo del Historial de Bajas
 * ("Vendidos: 3"). Escrito y no derivado con una "s": el día que aparezca un
 * estado cuyo plural no salga de agregar una letra, esto sigue funcionando.
 */
export const LABEL_ESTADO_PLURAL: Record<EstadoCaballo, string> = {
  ACTIVO: 'Activos',
  VENDIDO: 'Vendidos',
  MUERTO: 'Muertos',
  ELIMINADO: 'Eliminados',
};

/**
 * Qué decir después de que un evento cambió las condiciones de un animal.
 *
 * Enumera el conjunto RESULTANTE y no lo que se sumó o se restó. Es a propósito:
 * lo que hay que poder verificar de un vistazo es que la preñez sigue ahí
 * después de marcar una enfermedad — con "se agregó Enfermo" a secas, quien
 * viene de la versión que pisaba las condiciones no tiene cómo saberlo.
 *
 * Usa las etiquetas tal cual, sin concordar en género: "queda como: Enfermo,
 * Preñada" evita el problema de que la misma frase tenga que servir para un
 * padrillo y para una yegua. Ver `LABEL_CONDICION`.
 */
export const textoCambioDeCondicion = (
  nombre: string,
  despues: CondicionCaballo[],
): string => (
  despues.length === 0
    ? `${nombre} queda sin novedad.`
    : `${nombre} queda como: ${despues.map((c) => LABEL_CONDICION[c]).join(', ')}.`
);

/**
 * Los badges de estado de un animal: qué dicen y de qué color van.
 *
 * La regla, en un solo lugar: **si el animal tiene condiciones, se muestran las
 * condiciones; si no, el estado.** "Activo" se ve sólo cuando no hay otra cosa
 * que decir — está ahí para no dejar la fila vacía, no porque agregue algo
 * sobre una yegua de la que ya sabemos que está preñada.
 *
 * Devuelve una LISTA porque un animal puede estar preñado y enfermo a la vez.
 * Viene ordenada por urgencia (`ORDEN_CONDICIONES`), así que quien no tenga
 * lugar para todos puede cortar por el final sin esconder lo que hay que
 * atender. Nunca devuelve vacío: sin condiciones, el estado.
 *
 * El ciclo de vida le GANA a las condiciones: un animal vendido dice "Vendido"
 * aunque haya quedado con condiciones viejas encima. Lo primero que hay que
 * saber de un animal que no está más en el campo es que no está más.
 *
 * Va acá y no repetido en cada vista por lo mismo que `colorEstado`: la
 * hacienda, el historial de bajas, la ficha y el modal de potreros tienen que
 * decir todos lo mismo del mismo animal.
 */
export const badgesDeEstado = (
  c: { estado: EstadoCaballo; condiciones?: CondicionCaballo[] | null },
): { texto: string; color: string }[] => {
  const condiciones = esCaballoActivo(c) ? ordenarCondiciones(c.condiciones) : [];
  if (condiciones.length === 0) {
    return [{ texto: LABEL_ESTADO[c.estado], color: colorEstado(c.estado) }];
  }
  return condiciones.map((cond) => ({
    texto: LABEL_CONDICION[cond],
    color: colorCondicion(cond),
  }));
};

/**
 * Cómo se llama la persona en pantalla.
 *
 * Cae al email cuando todavía no cargó su nombre: alguien que se acaba de
 * registrar tiene el perfil vacío, y un saludo a un espacio en blanco se lee
 * como un error de la app. El email siempre existe — es con lo que entró.
 */
export function nombreParaMostrar(
  perfil: PerfilUsuario,
  email: string | null | undefined,
): string {
  const completo = [perfil.nombre, perfil.apellido]
    .filter((p) => p != null && p.trim() !== '')
    .join(' ');
  return completo !== '' ? completo : (email ?? '');
}

/**
 * Una o dos letras para el avatar. Del nombre y el apellido si están; si no,
 * la primera letra del email.
 *
 * Sin tildes a propósito: una "Á" en una caja de 40px con el resto de las
 * iniciales sin acento se ve como un manchón, no como una letra.
 */
export function inicialesDe(
  perfil: PerfilUsuario,
  email: string | null | undefined,
): string {
  const partes = [perfil.nombre, perfil.apellido]
    .map((p) => normalizarTexto(p ?? ''))
    .filter((p) => p !== '');

  if (partes.length > 0) {
    return partes.slice(0, 2).map((p) => p[0]).join('').toUpperCase();
  }
  const inicialEmail = normalizarTexto(email ?? '')[0];
  return inicialEmail ? inicialEmail.toUpperCase() : '?';
}

/** Nombre legible del rol del usuario en un campo. "DUENO" no se muestra
 *  crudo: en pantalla se lee "Dueño". */
export const LABEL_ROL: Record<RolCampo, string> = {
  DUENO: 'Dueño',
  VETERINARIO: 'Veterinario',
  CUIDADOR: 'Cuidador',
};

/**
 * Lo que dice la pestaña del navegador: `CabalData | Haras El Ñandú`.
 *
 * Va con el campo activo porque la app se usa con varias pestañas abiertas a
 * la vez —el veterinario mira un campo y el dueño otro— y con "CabalData" a
 * secas en todas, la única forma de saber cuál es cuál es abrirlas de a una.
 *
 * La marca va PRIMERO: la pestaña se corta por la derecha cuando hay muchas
 * abiertas, así que lo que sobrevive al recorte tiene que ser lo que identifica
 * a la app. Sin campo elegido —recién entrado, o sin establecimientos— queda
 * sólo la marca: un separador colgando sin nada después se lee como un error.
 */
export const tituloPestana = (nombreCampo: string | null | undefined): string => {
  const campo = (nombreCampo ?? '').trim();
  return campo === '' ? 'CabalData' : `CabalData | ${campo}`;
};
