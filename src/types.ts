// EquData — tipos del dominio.
// TODA interface o tipo compartido vive acá. No definir tipos de dominio
// dentro de componentes ni hooks.

export type SexoCaballo = 'MACHO' | 'HEMBRA';

export type CategoriaCaballo =
  | 'PADRILLO'
  | 'CAPADO'
  | 'YEGUA'
  | 'POTRILLO'
  | 'POTRILLA'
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

export interface MovimientoCaja {
  id: string;
  establecimiento_id: string;
  fecha: string;
  tipo: 'INGRESO' | 'EGRESO';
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

export interface Suscripcion {
  id: string;
  user_id: string;
  plan_nombre: string;
  estado: string;
  fecha_vencimiento?: string | null;
  limite_caballos: number;
  limite_establecimientos: number;
}

export interface CampoMiembro {
  id: string;
  establecimiento_id: string;
  user_id: string;
  rol: RolCampo;
  apodo?: string | null;
}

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
