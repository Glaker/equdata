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
  | 'HERRADO'
  | 'DENTADO'
  | 'OTRO'
  | 'BAJA'
  | 'VENTA';

export type RolCampo = 'DUENO' | 'VETERINARIO' | 'CUIDADOR';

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
}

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
