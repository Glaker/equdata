// CabalData — tipos del dominio.
// TODA interface o tipo compartido vive acá. No definir tipos de dominio
// dentro de componentes ni hooks.
import dayjs from 'dayjs';

export type SexoCaballo = 'MACHO' | 'HEMBRA';

export type CategoriaCaballo =
  | 'PADRILLO'
  | 'CAPADO'
  | 'YEGUA'
  | 'POTRILLO'
  | 'POTRANCA'
  | 'YEGUA_RECEPTORA';

export type OrigenCaballo = 'NATURAL' | 'EMBRION' | 'CLON';

export type EstadoCaballo = 'ACTIVO' | 'VENDIDO' | 'MUERTO' | 'ELIMINADO';

/**
 * Cómo está el animal HOY, aparte de si sigue o no en el campo.
 *
 * Va en una columna propia y no adentro de `estado` a propósito: `estado` es el
 * ciclo de vida (sigue acá / se vendió / se murió / se borró) y de él dependen
 * `esCaballoActivo()`, el soft-delete y el Historial de Bajas. Metiendo
 * ENFERMO ahí adentro, un animal enfermo dejaría de contar como hacienda
 * activa — que es exactamente lo contrario de lo que pasa en el campo.
 *
 * **Un animal puede tener VARIAS a la vez**: una yegua preñada se enferma sin
 * dejar de estar preñada. Por eso `caballos.condiciones` es un array y no un
 * valor único. La primera versión guardaba una sola y marcarle una enfermedad a
 * una preñada le borraba la preñez — el dato más caro de perder en un haras.
 *
 * Se guardan como CONJUNTO: sin repetidos y sin orden significativo. El orden
 * para mostrarlas lo fija `ORDEN_CONDICIONES`, no el orden en que se cargaron:
 * si dependiera de eso, el mismo animal se leería distinto según en qué orden
 * se enfermó y quedó preñado.
 *
 * Un array vacío es "sin novedad": el animal está sano y vacío. En pantalla, un
 * animal sin condiciones muestra su `estado` ("Activo"); si tiene, se muestran
 * las condiciones. Es decir: **Activo se ve sólo cuando no hay otra cosa que
 * decir.**
 *
 * NO se agrega un valor combinado tipo 'PREÑADA_ENFERMA': con valores
 * combinados, cada condición nueva multiplica la lista.
 */
export type CondicionCaballo = 'ENFERMO' | 'LESIONADO' | 'PREÑADA';

/**
 * En qué orden se muestran cuando hay más de una.
 *
 * Por URGENCIA, no alfabético ni por orden de carga: lo que requiere acción va
 * primero, así el badge que siempre se ve —el primero— es el que hay que
 * atender. En una lista donde no entran todos, cortar por el final tiene que
 * dejar afuera lo menos urgente.
 */
export const ORDEN_CONDICIONES: CondicionCaballo[] = ['ENFERMO', 'LESIONADO', 'PREÑADA'];

/** Las condiciones de un animal, sin repetidos y en el orden canónico. */
export const ordenarCondiciones = (
  condiciones?: CondicionCaballo[] | null,
): CondicionCaballo[] =>
  ORDEN_CONDICIONES.filter((c) => (condiciones ?? []).includes(c));

export type TipoEvento =
  | 'VACUNACION'
  | 'DESPARASITACION'
  | 'ECOGRAFIA'
  | 'TACTO'
  | 'PREÑEZ'
  | 'PARTO'
  | 'DESTETE'
  | 'DOMA'
  | 'TRATAMIENTO'
  | 'ENFERMEDAD'
  | 'LESION'
  | 'ALTA_MEDICA'
  | 'HERRADO'
  | 'DENTADO'
  | 'OTRO'
  | 'BAJA'
  | 'VENTA';

export type RolCampo = 'DUENO' | 'VETERINARIO' | 'CUIDADOR';

/**
 * En qué anda un potrero. Dos valores y ninguno más, igual que el CHECK de la
 * migración 015: con un valor libre, el mismo potrero se carga de dos formas y
 * los conteos de la lista dan distinto segun quién lo cargó.
 */
export type EstadoPotrero = 'SEMBRADO' | 'DESCANSO';

/**
 * Qué se le hizo al potrero. Espejo del CHECK de `labores.actividad`: agregar
 * una acá sin agregarla allá hace fallar el insert con un error crudo de
 * Postgres en la cara del usuario.
 */
export type ActividadLabor =
  | 'SIEMBRA'
  | 'FUMIGADA'
  | 'COSECHA'
  | 'FERTILIZACION'
  | 'DESMALEZADA'
  | 'ALAMBRADO'
  | 'AGUADA'
  | 'OTRO';

export type TipoImagen =
  | 'CROQUIS'
  | 'FOTO'
  | 'RADIOGRAFIA'
  | 'ECOGRAFIA'
  | 'OTRO';

export interface Caballo {
  id: string;
  nombre: string;
  fecha_nacimiento?: string | null;
  generacion?: string | null;
  sexo: SexoCaballo;
  categoria: CategoriaCaballo;
  pelaje?: string | null;
  raza?: string | null;
  tipo_origen: OrigenCaballo;
  padre_id?: string | null;
  madre_id?: string | null;
  receptora_id?: string | null;
  centro_transferencia?: string | null;
  dador_id?: string | null;
  domador?: string | null;
  microchip?: string | null;
  estado: EstadoCaballo;
  /**
   * Ver `CondicionCaballo`. Vacío/ausente = sin novedad (sano y vacía).
   *
   * Se lee SIEMPRE con `ordenarCondiciones()`: la columna es un array de la
   * base y puede llegar con el orden en que se fue cargando, o con repetidos si
   * alguien tocó la fila a mano.
   */
  condiciones?: CondicionCaballo[] | null;
  detalle_baja?: string | null;
  notas?: string | null;
  establecimiento_id: string;
  potrero_id?: string | null;
  /**
   * Desde cuándo el animal está en su potrero actual.
   *
   * La escribe un TRIGGER (migración 011), nunca el cliente: el potrero se
   * puede cambiar desde varios lugares y cada uno tendría que acordarse de
   * tocar esta fecha. Es NULL cuando el animal no tiene potrero.
   */
  potrero_desde?: string | null;
  /**
   * En qué parcela del potrero está, o NULL: "suelto en el potrero".
   *
   * NULL es lo normal y no un dato que falte — un potrero sin subdividir se usa
   * entero. No tiene fecha propia como `potrero_desde`: mover un animal de
   * parcela adentro del mismo potrero no reinicia el pastoreo, que es lo que
   * ese contador mide.
   */
  parcela_id?: string | null;
  /**
   * Reseña gráfica: los trazos que dibujó el veterinario y la foto opcional
   * sobre la que se dibujaron.
   *
   * Va como `unknown` a propósito, igual que `potreros.geometria`: es una
   * columna `jsonb` cuyo CHECK sólo mira lo grueso, así que tiparla como
   * `Croquis` sería mentir sobre lo que puede llegar. Todo lo que la lee pasa
   * primero por `croquisDe()` de `croquis.ts`.
   */
  croquis?: unknown;
  created_at?: string;
  // Relaciones embebidas (joins de Supabase)
  padre?: Pick<Caballo, 'id' | 'nombre'> | null;
  madre?: Pick<Caballo, 'id' | 'nombre'> | null;
  receptora?: Pick<Caballo, 'id' | 'nombre'> | null;
  dador?: Pick<Caballo, 'id' | 'nombre'> | null;
  potrero?: Pick<Potrero, 'id' | 'nombre'> | null;
}

// Campos de un caballo que se pueden cargar o corregir desde un formulario.
// Deliberadamente NO incluye `estado` ni `detalle_baja`: el cambio de estado
// va exclusivamente por el flujo de eventos BAJA/VENTA (updateEstadoCaballo),
// que además limpia la agenda pendiente. Tampoco incluye `establecimiento_id`:
// un caballo no cambia de campo por edición.
export type CaballoPayload = Required<
  Pick<
    Caballo,
    | 'nombre'
    | 'sexo'
    | 'categoria'
    | 'tipo_origen'
    | 'fecha_nacimiento'
    | 'pelaje'
    | 'raza'
    | 'generacion'
    | 'microchip'
    | 'notas'
    | 'padre_id'
    | 'madre_id'
    | 'receptora_id'
    | 'dador_id'
    | 'potrero_id'
  >
>;

export interface Evento {
  id: string;
  caballo_id: string;
  establecimiento_id: string;
  tipo: TipoEvento;
  fecha_evento: string;
  descripcion?: string | null;
  resultado?: string | null;
  costo?: number | null;
  datos_extra?: Record<string, any> | null;
  created_at?: string;
  caballos?: Pick<Caballo, 'nombre' | 'microchip'> | null;
}

export interface Imagen {
  id: string;
  caballo_id?: string | null;
  evento_id?: string | null;
  establecimiento_id: string;
  url: string;
  tipo: TipoImagen;
  descripcion?: string | null;
  created_at?: string;
}

export interface Potrero {
  id: string;
  nombre: string;
  hectareas?: number | null;
  establecimiento_id: string;
  /**
   * El polígono que el usuario dibujó sobre el satelital, en GeoJSON.
   *
   * `null` es normal y no es un error: los potreros cargados antes del mapa, y
   * los que el usuario prefiere no dibujar, siguen siendo potreros válidos. Se
   * tipa como `unknown` porque viene de una columna `jsonb` y el CHECK de la
   * base sólo mira el `type` — el que lo use tiene que pasarlo por
   * `esPoligonoValido()` de `geo.ts` antes de confiar en la forma.
   */
  geometria?: unknown;
  /** Nombre del color de la paleta (`COLORES_POTRERO` en `geo.ts`), no un hex. */
  color?: string | null;
  /**
   * En qué anda el potrero hoy.
   *
   * Lo mueven las labores SIEMBRA y COSECHA (`efectoEnPotrero()` en
   * `potrero.ts`), no un formulario. DESCANSO es el valor de fábrica: un
   * potrero recién creado no tiene nada adentro, y arrancar en SEMBRADO
   * obligaría a corregirlo a mano para decir la verdad.
   */
  estado?: EstadoPotrero | null;
  /**
   * Qué hay sembrado. Lo escribe la SIEMBRA y lo limpia la COSECHA. NULL con
   * DESCANSO es lo normal, no un dato que falte.
   */
  cultivo_actual?: string | null;
}

/**
 * Una división interna del potrero.
 *
 * NO se dibuja en el mapa a propósito: sirve para saber en cuál está cada
 * animal, y el mapa ya tiene el polígono del potrero que la contiene. Dibujar
 * subdivisiones que nadie va a mirar desde el satelital es trabajo de carga sin
 * nada del otro lado.
 */
export interface Parcela {
  id: string;
  potrero_id: string;
  establecimiento_id: string;
  nombre: string;
  hectareas?: number | null;
  created_at?: string;
}

/**
 * Qué se le hizo al potrero.
 *
 * `costo` se refleja en `caja` con una fila ligada por `caja.labor_id`: en
 * CabalData la caja es el único libro, así que un gasto que no esté ahí no
 * existe para los informes. La FK es CASCADE, así que borrar la labor borra su
 * gasto en la misma transacción.
 */
export interface Labor {
  id: string;
  potrero_id: string;
  establecimiento_id: string;
  fecha: string;
  actividad: ActividadLabor;
  /** Qué se sembró o con qué se fumigó. Texto libre: la lista no se puede cerrar. */
  cultivo?: string | null;
  detalle?: string | null;
  costo?: number | null;
  creado_por?: string | null;
  /**
   * Quién la cargó, congelado en el momento — misma idea que
   * `caja.caballo_nombre_en_momento`: el que carga puede dejar el equipo y el
   * historial tiene que seguir diciendo quién fue.
   */
  creado_por_nombre_en_momento?: string | null;
  created_at?: string;
}

/**
 * Lo editable de una labor. Sin `id` ni `potrero_id`: no se cambian.
 *
 * `costo` va como `number` a secas y NO como `number | null` de la fila: el
 * esquema de validación convierte el campo vacío en 0 antes de llegar acá, y la
 * columna es NOT NULL DEFAULT 0. Dejándolo nullable, cada lugar que compara
 * `costo > 0` para decidir si va a Caja tendría que volver a preguntarse por el
 * null que no puede llegar.
 */
export type LaborPayload = Required<
  Pick<Labor, 'fecha' | 'actividad' | 'cultivo' | 'detalle'>
> & { costo: number };

export interface AgendaItem {
  id: string;
  caballo_id?: string | null;
  establecimiento_id: string;
  titulo: string;
  descripcion?: string | null;
  fecha_programada: string;
  tipo?: string | null;
  completado: boolean;
  dias_anticipacion: number;
  caballos?: Pick<Caballo, 'id' | 'nombre'> | null;
}

export type TipoMovimientoCaja = 'INGRESO' | 'EGRESO';

export interface MovimientoCaja {
  id: string;
  establecimiento_id: string;
  fecha: string;
  tipo: TipoMovimientoCaja;
  categoria: string;
  detalle?: string | null;
  monto: number;
  caballo_id?: string | null;
  caballo_nombre_en_momento?: string | null;
  /**
   * Qué labor generó este movimiento, o NULL.
   *
   * Es el tercer origen posible de una fila de caja: el evento con costo trae
   * `caballo_id`, la carga a mano deja los dos en NULL, y la labor trae éste.
   * La FK es ON DELETE CASCADE — borrar la labor borra el gasto, que es lo que
   * evita el egreso huérfano que nadie puede rastrear.
   */
  labor_id?: string | null;
}

export interface Establecimiento {
  id: string;
  nombre: string;
  renspa?: string | null;
  user_id: string;
  imagen_mapa_url?: string | null;
}

/**
 * La suscripción del DUEÑO de un campo. Nunca la del usuario logueado: un
 * veterinario invitado trabaja bajo el plan del dueño del campo donde entra.
 *
 * `estado` es DERIVADO de `fecha_vencimiento` y lo escribe un trigger en la
 * base (migración 007). Es informativo: no leerlo para decidir si bloquear —
 * para eso está `estaVencida()` de `suscripcion.ts`, que evalúa la fecha. La
 * columna puede quedar desactualizada mientras nadie escriba la fila.
 */
export interface Suscripcion {
  id: string;
  user_id: string;
  plan_nombre: string;
  estado: string;
  fecha_vencimiento?: string | null;
  limite_caballos: number;
  limite_establecimientos: number;
}

/**
 * Un plan vendible del catálogo (tabla `planes`).
 *
 * **`precio_mensual` es la única fuente del precio** — entero en pesos. Ningún
 * componente puede hardcodear ni recalcular un monto por su cuenta: un precio
 * duplicado es cómo se termina cobrando dos números distintos en dos pantallas.
 *
 * PRUEBA no está en esta tabla a propósito: no se vende y no tiene precio.
 */
export interface Plan {
  nombre: string;
  titulo: string;
  precio_mensual: number;
  limite_caballos: number;
  limite_establecimientos: number;
  tagline?: string | null;
  color: string;
  orden: number;
}

export interface CampoMiembro {
  id: string;
  establecimiento_id: string;
  user_id: string;
  rol: RolCampo;
  apodo?: string | null;
}

/**
 * Datos que el usuario carga sobre sí mismo.
 *
 * Viven en `auth.users.raw_user_meta_data` —lo que Supabase expone como
 * `user.user_metadata`—, no en una tabla propia: no hace falta migración ni
 * política RLS, y sólo el dueño de la sesión los puede escribir. El email NO
 * está acá: es la credencial de acceso, la maneja Supabase Auth y se cambia
 * por otro camino (con confirmación por mail).
 *
 * OJO: `nombre` no es lo mismo que `campo_miembros.apodo`. Éste es global —
 * cómo se llama la persona en toda la app— y el apodo es cómo la conocen en
 * un campo puntual.
 */
export interface PerfilUsuario {
  nombre: string | null;
  apellido: string | null;
  telefono: string | null;
}

export const PERFIL_VACIO: PerfilUsuario = {
  nombre: null,
  apellido: null,
  telefono: null,
};

export const ESTADOS_INACTIVOS: EstadoCaballo[] = [
  'VENDIDO',
  'MUERTO',
  'ELIMINADO',
];

// Única fuente de verdad para saber si un caballo está activo.
// Nunca filtrar por estado a mano en componentes o hooks.
export const esCaballoActivo = (c: { estado: EstadoCaballo }): boolean =>
  !ESTADOS_INACTIVOS.includes(c.estado);

// Color de badge por estado. Única fuente de verdad — no redefinir
// este mapeo dentro de vistas.
export const colorEstado = (estado: EstadoCaballo): string =>
  ({
    ACTIVO: 'verde',
    VENDIDO: 'orange',
    MUERTO: 'gray',
    ELIMINADO: 'red',
  })[estado];

// Color del badge de condición. Misma familia semántica que `colorEstado`:
// rojo/naranja = requiere atención, violeta = reproducción (el mismo violeta
// con el que ya se pintan TACTO, PREÑEZ y PARTO en el registro de actividad,
// así que la preñez se lee igual mire donde mire).
export const colorCondicion = (condicion: CondicionCaballo): string =>
  ({
    ENFERMO: 'red',
    LESIONADO: 'orange',
    'PREÑADA': 'grape',
  })[condicion];

// Color del badge de rol en un campo. Única fuente de verdad, igual que
// colorEstado: el dueño se distingue del resto (es el único que puede editar
// o borrar el campo), veterinario y cuidador se leen como participantes.
export const colorRol = (rol: RolCampo): string =>
  ({
    DUENO: 'marino',
    VETERINARIO: 'verde',
    CUIDADOR: 'gray',
  })[rol];

/**
 * Color de la etiqueta de una fila del registro de actividad (ALTA, VENTA,
 * PARTO, INGRESO…). Única fuente de verdad, igual que `colorEstado`.
 *
 * Agrupa por lo que SIGNIFICA el hecho y no por su nombre, que es lo que
 * permite que catorce tipos de evento se lean con cinco colores en vez de
 * catorce: el ojo aprende "violeta = reproducción" y ya no necesita leer la
 * palabra. Un color por tipo sería un arcoíris sin información.
 *
 * Los grupos: entra un animal (verde), sale del campo (naranja), sanidad
 * (azul), reproducción (violeta) y manejo (gris). La caja se pinta con la
 * misma lógica que en toda la app: entra verde, sale rojo.
 */
const COLOR_POR_ETIQUETA: Record<string, string> = {
  ALTA: 'verde',
  INGRESO: 'verde',
  EGRESO: 'red',

  VENTA: 'orange',
  BAJA: 'orange',

  VACUNACION: 'blue',
  DESPARASITACION: 'blue',
  TRATAMIENTO: 'blue',
  DENTADO: 'blue',
  HERRADO: 'blue',
  ALTA_MEDICA: 'blue',

  // Enfermedad y lesión NO son sanidad de rutina: son el hecho que hay que ver
  // al recorrer el registro. Van con el color de "requiere acción" de la app,
  // el mismo de `colorCondicion`, y no en el azul del resto de la sanidad.
  ENFERMEDAD: 'red',
  LESION: 'orange',

  ECOGRAFIA: 'grape',
  TACTO: 'grape',
  'PREÑEZ': 'grape',
  PARTO: 'grape',
  DESTETE: 'grape',

  DOMA: 'gray',
  OTRO: 'gray',
};

export const colorActividad = (etiqueta: string): string =>
  COLOR_POR_ETIQUETA[etiqueta] ?? 'gray';

// ---------------------------------------------------------------------------
// Eventos que mueven plata
// ---------------------------------------------------------------------------
// Un evento con importe genera un movimiento automático en `caja`. Este mapa
// es la única fuente de verdad de hacia qué lado cae.
//
// VENTA es el único tipo por el que ENTRA plata: en la ficha se carga un
// precio de venta, no un costo. Todo el resto sale — incluida la BAJA, que
// puede tener costo de disposición.
//
// Antes esto estaba escrito como 'EGRESO' fijo dentro de useEventos, así que
// vender un caballo en $2.000.000 registraba un GASTO de $2.000.000 y dejaba
// el balance del mes mal por el doble. Si algún día aparece otro evento por
// el que entre plata (un alquiler de padrillo, por ejemplo), se agrega acá y
// en ningún otro lado.

export const EVENTOS_QUE_INGRESAN: TipoEvento[] = ['VENTA'];

export const tipoMovimientoDeEvento = (tipo: TipoEvento): TipoMovimientoCaja =>
  EVENTOS_QUE_INGRESAN.includes(tipo) ? 'INGRESO' : 'EGRESO';

// ---------------------------------------------------------------------------
// Eventos que cambian la condición del animal
// ---------------------------------------------------------------------------
// Única fuente de verdad de qué evento deja al animal enfermo, lesionado o
// preñado — y de cuál se lo saca. Misma idea que `tipoMovimientoDeEvento`: la
// regla vive acá y no adentro del formulario, para poder verificarla con un
// script sin abrir la UI.

/**
 * Los dos resultados posibles de un tacto o una revisación de preñez.
 *
 * Se guardan en `eventos.resultado`, que ya existía como texto libre: no hace
 * falta una columna nueva y el historial los muestra tal cual ("Resultado:
 * Preñada"). Son constantes y no literales sueltos porque la comparación de
 * más abajo tiene que dar contra exactamente el mismo texto que escribió el
 * formulario.
 */
export const RESULTADO_PRENADA = 'Preñada';
export const RESULTADO_VACIA = 'Vacía';

/**
 * Qué le hace un evento a las condiciones del animal.
 *
 * `cambia: false` es distinto de `condiciones: []`: el primero es "este evento
 * no opina" (un herrado no dice nada de si la yegua está preñada) y el segundo
 * es "este evento la deja sin ninguna". Colapsarlos en un solo valor haría que
 * cualquier evento común borrara las condiciones que había.
 */
export type EfectoEnCondicion =
  | { cambia: false }
  | { cambia: true; condiciones: CondicionCaballo[] };

const SIN_CAMBIO: EfectoEnCondicion = { cambia: false };

/** Las dos condiciones que un alta médica resuelve. La preñez NO es una de ellas. */
const CONDICIONES_SANITARIAS: CondicionCaballo[] = ['ENFERMO', 'LESIONADO'];

/**
 * La regla completa, en un solo lugar. Cada evento SUMA o RESTA condiciones del
 * conjunto que el animal ya tenía — nunca lo reemplaza entero:
 *
 * - ENFERMEDAD suma ENFERMO y LESION suma LESIONADO. **Sin tocar la preñez**:
 *   una yegua preñada que se enferma sigue preñada, y esa es toda la razón por
 *   la que esto es un conjunto y no un valor único.
 * - ALTA_MEDICA saca lo sanitario (ENFERMO y LESIONADO) y **sólo eso**: un
 *   veterinario que da de alta una lesión no está diciendo que el animal dejó
 *   de estar preñado.
 * - PARTO saca la preñez, y sólo eso: parir no cura una enfermedad.
 * - TACTO y PREÑEZ dependen del resultado que cargó el veterinario: preñada
 *   suma, vacía resta. Sin resultado no cambian nada — un tacto del que no se
 *   anotó el resultado no autoriza a afirmar ninguna de las dos cosas.
 * - TRATAMIENTO no cura A PROPÓSITO (decisión de Gero): registra el historial
 *   del tratamiento, y el animal sigue enfermo hasta que haya un alta médica.
 *   Es la diferencia entre "lo estoy atendiendo" y "ya está".
 * - Todo el resto no toca nada.
 *
 * `PREÑADA` se le aplica sólo a una HEMBRA. El formulario ya no ofrece el
 * resultado para un macho, pero la regla se protege igual acá: es el único
 * lugar que puede garantizarlo para cualquier camino futuro (una carga masiva,
 * una RPC) — mismo criterio que el trigger de `potrero_desde`.
 *
 * Devuelve `cambia: false` cuando el conjunto resultante es igual al que ya
 * había: registrar dos enfermedades seguidas no es un cambio, y sin este
 * chequeo la ficha avisaría "ahora figura como enfermo" de algo que ya era así.
 */
export const efectoEnCondicion = (
  tipo: TipoEvento,
  ctx: {
    sexo: SexoCaballo;
    condicionesActuales?: CondicionCaballo[] | null;
    resultado?: string | null;
  },
): EfectoEnCondicion => {
  const actuales = ordenarCondiciones(ctx.condicionesActuales);

  const con = (c: CondicionCaballo) => ordenarCondiciones([...actuales, c]);
  const sin = (quitar: CondicionCaballo[]) =>
    actuales.filter((c) => !quitar.includes(c));

  const resultante = ((): CondicionCaballo[] | null => {
    switch (tipo) {
      case 'ENFERMEDAD': return con('ENFERMO');
      case 'LESION': return con('LESIONADO');
      case 'ALTA_MEDICA': return sin(CONDICIONES_SANITARIAS);
      case 'PARTO': return sin(['PREÑADA']);

      case 'TACTO':
      case 'PREÑEZ': {
        if (ctx.sexo !== 'HEMBRA') return null;
        if (ctx.resultado === RESULTADO_PRENADA) return con('PREÑADA');
        // Vacía sólo tiene efecto sobre la preñez: no cura una enfermedad ni
        // una lesión que el animal ya tenía.
        if (ctx.resultado === RESULTADO_VACIA) return sin(['PREÑADA']);
        return null;
      }

      default: return null;
    }
  })();

  if (resultante === null) return SIN_CAMBIO;
  if (mismasCondiciones(resultante, actuales)) return SIN_CAMBIO;
  return { cambia: true, condiciones: resultante };
};

/** Dos conjuntos de condiciones son iguales. Asume ambos ya ordenados. */
export const mismasCondiciones = (
  a: CondicionCaballo[],
  b: CondicionCaballo[],
): boolean => a.length === b.length && a.every((c, i) => c === b[i]);

// ---------------------------------------------------------------------------
// Notificaciones
// ---------------------------------------------------------------------------
// No hay tabla `notificaciones` en la base: hoy se DERIVAN de datos que ya
// existen (agenda pendiente, límite del plan). Por eso `id` es determinístico
// —se recalcula igual en cada carga— y el estado de leído vive en el
// navegador, no en el servidor. Si algún día hay avisos que el servidor
// tiene que empujar (un miembro nuevo, un pago rechazado), ahí sí hace falta
// la tabla y este tipo se mantiene igual.

export type OrigenNotificacion = 'AGENDA' | 'SANIDAD' | 'SUSCRIPCION';

export type SeveridadNotificacion = 'alta' | 'media' | 'baja';

export interface Notificacion {
  /** Determinístico y estable mientras el motivo del aviso no cambie. */
  id: string;
  origen: OrigenNotificacion;
  severidad: SeveridadNotificacion;
  titulo: string;
  detalle?: string | null;
  /** Fecha que origina el aviso (YYYY-MM-DD), para ordenar. */
  fecha: string;
}

export const colorSeveridad: Record<SeveridadNotificacion, string> = {
  alta: 'red',
  media: 'orange',
  baja: 'marino',
};

// ---------------------------------------------------------------------------
// Semáforo de la agenda
// ---------------------------------------------------------------------------
// Única fuente de verdad de "qué tan urgente es una tarea". Lo consumen
// AgendaView (listado completo) e InicioView (lo que necesita atención hoy):
// no recalcular días ni redefinir estos colores dentro de una vista.

export type UrgenciaTarea = 'vencida' | 'proxima' | 'futura';

export const colorUrgencia: Record<UrgenciaTarea, string> = {
  vencida: 'red',
  proxima: 'orange',
  futura: 'marino',
};

export const labelUrgencia: Record<UrgenciaTarea, string> = {
  vencida: 'Vencida',
  proxima: 'Próxima',
  futura: 'Programada',
};

/** Días hasta la fecha programada: negativo si ya venció, 0 si es hoy. */
export const diasHastaTarea = (t: Pick<AgendaItem, 'fecha_programada'>): number =>
  dayjs(t.fecha_programada + 'T00:00:00').diff(dayjs().startOf('day'), 'day');

/**
 * Una tarea pasa a 'proxima' cuando entra en su ventana de aviso previo
 * (`dias_anticipacion`), que el usuario define tarea por tarea.
 */
export const urgenciaTarea = (
  t: Pick<AgendaItem, 'fecha_programada' | 'dias_anticipacion'>,
): UrgenciaTarea => {
  const dias = diasHastaTarea(t);
  if (dias < 0) return 'vencida';
  if (dias <= t.dias_anticipacion) return 'proxima';
  return 'futura';
};

/** Texto en criollo del countdown, para no obligar a restar fechas de cabeza. */
export const textoCountdown = (t: Pick<AgendaItem, 'fecha_programada'>): string => {
  const dias = diasHastaTarea(t);
  if (dias === 0) return 'Vence hoy';
  if (dias > 0) return `Vence en ${dias} día${dias === 1 ? '' : 's'}`;
  const atraso = Math.abs(dias);
  return `Vencida hace ${atraso} día${atraso === 1 ? '' : 's'}`;
};
