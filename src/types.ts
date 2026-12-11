// CabalData — tipos del dominio.
// TODA interface o tipo compartido vive acá. No definir tipos de dominio
// dentro de componentes ni hooks.
import dayjs from 'dayjs';

export type SexoCaballo = 'MACHO' | 'HEMBRA';

/**
 * En qué ETAPA está el animal.
 *
 * Hasta la migración 016 esta columna mezclaba tres preguntas distintas —qué es
 * el animal (PADRILLO/CAPADO), en qué etapa está (POTRILLO) y para qué se usa
 * (YEGUA_RECEPTORA)—, y mezcladas no se podía contestar ninguna: un padrillo
 * que entraba en descanso no tenía dónde decirlo sin dejar de ser padrillo.
 * Ahora cada pregunta tiene su columna: `tipo` dice qué es, `categoria` en qué
 * anda, `estado_reproductivo` cómo viene la yegua.
 *
 * Los rangos de edad de las de cría (al pie 0-6m, destete 6m-1,5a, recría
 * 1,5-2,5a, en doma 2,5-3,5a) son ORIENTATIVOS y no se calculan: lo que mueve
 * al animal de etapa es el EVENTO que registró alguien que estuvo ahí (ver
 * `efectoEnCategoria`). Un potrillo no está destetado porque cumplió seis
 * meses, está destetado porque lo destetaron.
 *
 * Las diez valen para los DOS sexos. Se evaluó reservar las de adulto para los
 * machos —el pizarrón del veterinario las dibuja en una rama aparte de las
 * yeguas— y se descartó: una yegua también entra en training y también
 * descansa. Lo exclusivo de la hembra es el estado reproductivo, no la etapa.
 *
 * REPRODUCCION y PASEO se sumaron el 12/09/2026 (pedido de Gero). Son dos
 * destinos de adulto que antes había que forzar dentro de TRABAJO: un padrillo
 * que está sólo para servir y un caballo que se usa para andar no están en el
 * mismo trabajo, y con los dos adentro de la misma etiqueta no se podía
 * contestar cuántos animales del campo están afectados a la reproducción.
 *
 * ⚠️ REPRODUCCION es la ETAPA en la que anda el animal, NO su estado
 * reproductivo ni su tipo. Una yegua puede estar en REPRODUCCION y además
 * PREÑADA (columna aparte), y un PADRILLO sigue siendo padrillo esté en
 * reproducción, en descanso o en training: son los cuatro ejes de la 016.
 */
export type CategoriaCaballo =
  // Cría
  | 'AL_PIE'
  | 'DESTETE'
  | 'RECRIA'
  | 'EN_DOMA'
  // Adultos
  | 'NUEVO'
  | 'TRAINING'
  | 'TRABAJO'
  | 'REPRODUCCION'
  | 'PASEO'
  | 'DESCANSO';

/**
 * Las de cría y las de adulto, separadas.
 *
 * No es sólo para agrupar el desplegable: las de cría las mueve un evento y las
 * de adulto se cambian a mano, así que son dos flujos distintos y conviene que
 * el código pueda preguntar a cuál pertenece una categoría sin enumerarlas de
 * nuevo en cada lugar.
 */
export const CATEGORIAS_CRIA: CategoriaCaballo[] = [
  'AL_PIE', 'DESTETE', 'RECRIA', 'EN_DOMA',
];

export const CATEGORIAS_ADULTO: CategoriaCaballo[] = [
  'NUEVO', 'TRAINING', 'TRABAJO', 'REPRODUCCION', 'PASEO', 'DESCANSO',
];

export const esCategoriaDeCria = (c: CategoriaCaballo): boolean =>
  CATEGORIAS_CRIA.includes(c);

/**
 * Qué ES el animal, que es una pregunta distinta de en qué etapa está.
 *
 * ⚠️ NO es el sexo, aunque PADRILLO y CAPADO suenen a "tipo de macho". De
 * `sexo` dependen las FK de genealogía —`padre_id` sólo apunta a un MACHO y
 * `madre_id` a una HEMBRA— y los selects de padre/madre del formulario filtran
 * por ese valor: metiendo el tipo ahí adentro, la genealogía entera se queda
 * sin criterio. Por eso va en columna propia al lado, y de yapa entran en ella
 * MANADA y RECEPTORA, que son lo mismo del lado de las hembras.
 *
 * El reparto por sexo lo valida `TIPOS_POR_SEXO` en validaciones.ts y, además,
 * un CHECK de dos columnas en la base: el front no es una garantía porque una
 * carga masiva o una RPC no pasan por él.
 */
export type TipoCaballo = 'PADRILLO' | 'CAPADO' | 'MANADA' | 'RECEPTORA';

/**
 * Cómo viene la yegua. **Sólo hembras.**
 *
 * Salió del array `condiciones` en la migración 016 por dos motivos:
 *
 * 1. Las condiciones son un CONJUNTO libre —se pueden dar todas juntas— y
 *    estos tres son EXCLUYENTES: una yegua no puede estar vacía y preñada a la
 *    vez, y adentro del array nada lo impedía.
 * 2. Faltaban los otros dos. EN_SERVICIO y VACIA no son condiciones en el
 *    sentido sanitario, y meterlas ahí les daba tres badges más compitiendo
 *    con ENFERMO por el lugar visible de la fila.
 *
 * `null` es "todavía no se sabe", que NO es lo mismo que VACIA: una yegua que
 * nadie tocó todavía no fue declarada vacía por nadie. Misma regla que
 * ficha.ts — sin el dato, va un guión y no un valor fabricado.
 */
export type EstadoReproductivo = 'EN_SERVICIO' | 'VACIA' | 'PREÑADA';

/**
 * Cuánto vale el animal, de A (mejor) a E.
 *
 * Se guarda la LETRA y no un número: es lo que dice el veterinario y lo que va
 * a leer. Traducido a 1..5 hay que recordar cada vez si el 1 es el mejor o el
 * peor.
 *
 * Es opcional, y es la segunda excepción a "todos los campos del alta son
 * obligatorios" después de las observaciones: a un potrillo al pie nadie le
 * puede poner una A todavía, y exigirla en el alta garantiza que se cargue
 * cualquier cosa para poder pasar de pantalla. `null` = sin calificar, que no
 * es una E.
 */
export type Calificacion = 'A' | 'B' | 'C' | 'D' | 'E';

/** De mejor a peor. El orden es el del dominio, no alfabético por casualidad. */
export const CALIFICACIONES: Calificacion[] = ['A', 'B', 'C', 'D', 'E'];

/**
 * El pelaje del animal, NOMENCLADO.
 *
 * Era texto libre hasta la migración 020, y con eso "Alazan", "alazán" y "Al."
 * eran tres pelajes distintos para la base: ninguno se podía contar, filtrar ni
 * comparar. Son los once con los que trabaja el veterinario y no admiten otro.
 *
 * Se guarda la CLAVE y en pantalla va siempre `LABEL_PELAJE` de formato.ts, que
 * es el que le pone la tilde y el espacio: acá adentro no puede haberlas o el
 * valor viaja distinto a la base según cómo se haya tipeado.
 *
 * Espejo del CHECK `caballos_pelaje_check` (migración 020): si se agrega o se
 * saca uno, hay que tocarlo en los dos lados.
 */
export type Pelaje =
  | 'ZAINO'
  | 'ZAINO_COLORADO'
  | 'ALAZAN'
  | 'TOSTADO'
  | 'TORDILLO'
  | 'TOBIANO'
  | 'OVERO'
  | 'GATEADO'
  | 'LOBUNO'
  | 'MORO'
  | 'ROSILLO';

/**
 * Los once, en el orden del dominio y no alfabético: es el orden en el que los
 * dictó el veterinario y el que se lee en el desplegable. Los dos zainos van
 * juntos a propósito.
 */
export const PELAJES: Pelaje[] = [
  'ZAINO', 'ZAINO_COLORADO', 'ALAZAN', 'TOSTADO', 'TORDILLO', 'TOBIANO',
  'OVERO', 'GATEADO', 'LOBUNO', 'MORO', 'ROSILLO',
];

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
 * **Un animal puede tener VARIAS a la vez**: un animal enfermo se lesiona sin
 * dejar de estar enfermo. Por eso `caballos.condiciones` es un array y no un
 * valor único. La primera versión guardaba una sola y marcarle una lesión a un
 * enfermo le borraba la enfermedad.
 *
 * **La preñez ya NO vive acá** (migración 016): se fue a `estado_reproductivo`
 * porque los estados reproductivos son EXCLUYENTES entre sí y estas se
 * acumulan. Acá quedó lo sanitario, que es un conjunto de verdad.
 *
 * Se guardan como CONJUNTO: sin repetidos y sin orden significativo. El orden
 * para mostrarlas lo fija `ORDEN_CONDICIONES`, no el orden en que se cargaron:
 * si dependiera de eso, el mismo animal se leería distinto según en qué orden
 * se enfermó y quedó preñado.
 *
 * Un array vacío es "sin novedad": el animal está sano. En pantalla, un
 * animal sin condiciones muestra su `estado` ("Activo"); si tiene, se muestran
 * las condiciones. Es decir: **Activo se ve sólo cuando no hay otra cosa que
 * decir.**
 *
 * NO se agrega un valor combinado tipo 'ENFERMO_LESIONADO': con valores
 * combinados, cada condición nueva multiplica la lista.
 */
export type CondicionCaballo = 'ENFERMO' | 'LESIONADO';

/**
 * En qué orden se muestran cuando hay más de una.
 *
 * Por URGENCIA, no alfabético ni por orden de carga: lo que requiere acción va
 * primero, así el badge que siempre se ve —el primero— es el que hay que
 * atender. En una lista donde no entran todos, cortar por el final tiene que
 * dejar afuera lo menos urgente.
 */
export const ORDEN_CONDICIONES: CondicionCaballo[] = ['ENFERMO', 'LESIONADO'];

/** Las condiciones de un animal, sin repetidos y en el orden canónico. */
export const ordenarCondiciones = (
  condiciones?: CondicionCaballo[] | null,
): CondicionCaballo[] =>
  ORDEN_CONDICIONES.filter((c) => (condiciones ?? []).includes(c));

export type TipoEvento =
  | 'VACUNACION'
  | 'DESPARASITACION'
  | 'ECOGRAFIA'
  /** Análisis de Anemia Infecciosa Equina (Coggins). Ver src/anemia.ts. */
  | 'ANEMIA'
  | 'TACTO'
  | 'PREÑEZ'
  | 'PARTO'
  | 'SERVICIO'
  | 'DESTETE'
  | 'INICIO_RECRIA'
  | 'DOMA'
  | 'FIN_DOMA'
  | 'TRATAMIENTO'
  | 'ENFERMEDAD'
  | 'LESION'
  | 'ALTA_MEDICA'
  | 'HERRADO'
  | 'DENTADO'
  /** El animal pasa de un potrero a otro. Ver src/datosEvento.ts. */
  | 'MOVIMIENTO'
  | 'OTRO'
  | 'BAJA'
  | 'VENTA';

/**
 * El rol de alguien en un campo. Los mismos cuatro de RodeoControl
 * (migración 023): el DUEÑO no tiene fila en `campo_miembros` —es
 * `establecimientos.user_id`— y los otros tres entran con el código del campo.
 */
export type RolCampo = 'DUENO' | 'ADMINISTRADOR' | 'PEON' | 'VETERINARIO';

/** Los roles que se pueden dar al invitar: todos menos el de dueño. */
export type RolMiembro = Exclude<RolCampo, 'DUENO'>;

/** En el orden en que se ofrecen al invitar: del que menos ve al que más. */
export const ROLES_MIEMBRO: RolMiembro[] = ['PEON', 'VETERINARIO', 'ADMINISTRADOR'];

/**
 * ¿Administra este campo? Dueño o ADMINISTRADOR.
 *
 * Es la ÚNICA forma de chequear un permiso: nunca `rol === 'DUENO'`. El
 * ADMINISTRADOR tiene la misma mano que el dueño —caja, plan, ventas, equipo,
 * borrar labores—; la diferencia es estructural (no es el `user_id` del campo),
 * así que crear, editar o borrar el establecimiento siguen siendo del dueño, y
 * ahí sí se compara contra 'DUENO'. Espejo de `es_admin_del_campo()` en la base.
 *
 * `null` (todavía no se sabe el rol) es NO: mostrar la caja un instante a quien
 * no la puede ver es peor que tardar un instante en mostrársela a quien sí.
 */
export const esAdminDelCampo = (rol: RolCampo | null | undefined): boolean =>
  rol === 'DUENO' || rol === 'ADMINISTRADOR';

/**
 * ¿Puede editar esta labor? El admin, cualquiera; el resto, la que cargó él.
 * Espejo de la policy `labores_update` (migración 023). Borrarla es sólo de
 * admin y se pregunta con `esAdminDelCampo`.
 */
export const puedeEditarLabor = (
  rol: RolCampo | null | undefined,
  labor: { creado_por?: string | null },
  userId: string | null | undefined,
): boolean =>
  esAdminDelCampo(rol) || (!!userId && labor.creado_por === userId);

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
  /**
   * NULL sólo en animales cargados ANTES de la migración 016, que quedaron con
   * el enum viejo y hay que revisar. El alta la sigue exigiendo: nullable en la
   * base no significa "se puede dejar vacía".
   */
  categoria?: CategoriaCaballo | null;
  /** Ver `TipoCaballo`. Tiene que corresponder al sexo — lo valida un CHECK. */
  tipo?: TipoCaballo | null;
  /** Ver `EstadoReproductivo`. Sólo hembras; null = todavía no se sabe. */
  estado_reproductivo?: EstadoReproductivo | null;
  /** De A (mejor) a E. null = sin calificar, que NO es una E. */
  calificacion?: Calificacion | null;
  /** Ver `Pelaje`. Lista cerrada desde la migración 020. null = sin cargar. */
  pelaje?: Pelaje | null;
  raza?: string | null;
  /**
   * Cómo se originó el animal. Opcional desde el 27/08/2026: es un dato que en
   * un campo chico muchas veces nadie sabe, y exigirlo trababa el alta entera
   * por una pregunta que no hace falta contestar el primer día.
   */
  tipo_origen?: OrigenCaballo | null;
  /**
   * Los cuatro vínculos genealógicos van en PARES `_id` / `_nombre` desde la
   * migración 017: el id cuando el animal está cargado en este campo, el
   * nombre cuando está en otro haras. **Nunca los dos**, y lo garantiza un
   * CHECK. Se leen y se escriben con `src/genealogia.ts`, nunca a mano.
   */
  padre_id?: string | null;
  padre_nombre?: string | null;
  madre_id?: string | null;
  madre_nombre?: string | null;
  /**
   * La receptora del embrión. Se carga como NÚMERO y se resuelve igual que los
   * otros vínculos: si ese número coincide con el nombre de una yegua DE ESTE
   * campo queda el `_id` (vínculo navegable), y si no —que es lo normal, la
   * receptora suele ser de otro haras— queda el `_nombre`.
   */
  receptora_id?: string | null;
  receptora_nombre?: string | null;
  /**
   * De qué centro salió: EMBRIONARIO si `tipo_origen` es EMBRION, de CLONACIÓN
   * si es CLON. Es una sola columna porque el tipo de origen ya dice cuál de
   * los dos es, y los dos nunca conviven.
   */
  centro_transferencia?: string | null;
  /** Pelaje de la receptora (misma nomenclatura). Sólo tiene sentido en EMBRION. */
  receptora_pelaje?: Pelaje | null;
  /**
   * Observaciones DEL ORIGEN, distintas de `notas`: aquéllas son del animal,
   * éstas de cómo se originó. Con una sola columna, corregir una pisa la otra.
   */
  origen_notas?: string | null;
  /**
   * El DADOR ya no se carga desde ninguna pantalla (migración 020): en un
   * embrión y en un clon lo que hace falta registrar es la receptora y el
   * centro. Las columnas siguen en la base —el CHECK de la 017 las cruza— y no
   * se escriben más.
   */
  dador_id?: string | null;
  dador_nombre?: string | null;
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
   * En qué grupo de MANEJO está, o NULL: sin lote, que es lo normal.
   *
   * Independiente de `potrero_id` y de `parcela_id`: mover al animal de potrero
   * NO lo saca del lote. Y no tiene fecha propia como `potrero_desde` —entrar o
   * salir de un grupo no mueve al animal de lugar, que es lo que ese contador
   * mide—, por el mismo motivo que la parcela tampoco lo reinicia.
   */
  lote_id?: string | null;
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
  /*
    El grupo de manejo, resuelto contra la tabla y no copiado: si al lote le
    cambian el nombre, la fila de la hacienda lo dice bien sola. Mismo criterio
    que el potrero y que los vínculos de genealogía.
  */
  lote?: Pick<Lote, 'id' | 'nombre'> | null;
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
    | 'tipo'
    | 'calificacion'
    | 'estado_reproductivo'
    | 'tipo_origen'
    | 'fecha_nacimiento'
    | 'pelaje'
    | 'raza'
    | 'generacion'
    | 'microchip'
    | 'notas'
    | 'padre_id'
    | 'padre_nombre'
    | 'madre_id'
    | 'madre_nombre'
    | 'receptora_id'
    | 'receptora_nombre'
    | 'centro_transferencia'
    | 'receptora_pelaje'
    | 'origen_notas'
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
 * Un grupo de MANEJO de animales: "Potrancas 2026", "Los que entran a doma".
 *
 * NO es un potrero ni una parcela, y por eso es una columna aparte. El potrero
 * es DÓNDE ESTÁ el animal —físico, excluyente, y le corre el contador de días—;
 * el lote es PARA QUÉ SE LO AGRUPA, y puede estar repartido en tres potreros
 * sin dejar de ser un lote. Con las dos cosas en la misma columna, mover una
 * potranca de potrero la sacaría del grupo con el que se la viene trabajando.
 */
export interface Lote {
  id: string;
  establecimiento_id: string;
  nombre: string;
  descripcion?: string | null;
  created_at?: string;
}

export type LotePayload = Required<Pick<Lote, 'nombre' | 'descripcion'>>;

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

/**
 * Una persona del equipo de un campo, como la devuelve la RPC
 * `obtener_miembros_campo` (sólo a un admin). Nombre, apellido y teléfono son
 * los de su "Mi cuenta" y pueden venir vacíos; el apodo lo pone el admin.
 */
export interface MiembroCampo {
  user_id: string;
  email: string;
  rol: RolMiembro;
  apodo: string | null;
  nombre: string | null;
  apellido: string | null;
  telefono: string | null;
  /** Cuándo entró al campo. */
  created_at: string;
}

/**
 * Un código del campo sin usar (`campo_invitaciones`, migración 023). Lo ve
 * sólo un admin: se muestra para volver a dictarlo y para anularlo.
 */
export interface InvitacionCampo {
  id: string;
  establecimiento_id: string;
  rol: RolMiembro;
  codigo: string | null;
  usado: boolean;
  creado_por: string | null;
  created_at: string;
  expires_at: string;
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
  })[condicion];

/**
 * Color del badge del estado reproductivo. Uva para todo lo reproductivo, igual
 * que `COLOR_ETIQUETA` para los eventos de esa familia: quien mira la fila
 * reconoce de qué está hablando por el color antes de leer la palabra.
 *
 * VACIA va en gris a propósito. Es un estado NORMAL —la mayoría de las yeguas
 * están vacías la mayor parte del año— y pintarlo de color lo pondría a
 * competir por la atención con ENFERMO, que es lo que sí requiere acción. El
 * gris es el mismo criterio con el que un potrero sin dibujar lleva un badge
 * neutro y no una alerta.
 */
export const colorEstadoReproductivo = (estado: EstadoReproductivo): string =>
  ({
    EN_SERVICIO: 'blue',
    'PREÑADA': 'grape',
    VACIA: 'gray',
  })[estado];

/**
 * Un color por categoría, FIJO.
 *
 * Atado a la categoría y no a la posición en el gráfico: si un campo no tiene
 * animales en descanso, el violeta del destete tiene que seguir siendo el
 * violeta del destete. Con colores por orden de aparición, la misma categoría
 * cambia de color entre dos campos —o entre dos días— y el gráfico deja de
 * poder leerse de memoria.
 *
 * Los DIEZ pasan el validador de daltonismo (separación ΔE ≥ 8 en protan,
 * deuteran y tritan). Se exporta para que el validador pueda leerlos:
 *
 *   npx esbuild scripts/verificar-colores.ts --bundle --platform=node \
 *     --format=esm --outfile=tmp.mjs && node tmp.mjs
 *
 * Si se agrega una categoría hay que volver a correrlo: no alcanza con elegir
 * "otro color que se vea distinto".
 *
 * Las cuatro de cría van en la familia fría y las seis de adulto en la
 * cálida, así el gráfico se lee en dos bloques antes de leer la referencia.
 * DESCANSO va en el petróleo más oscuro a propósito: es la única categoría que
 * significa "no está haciendo nada", y un tono casi neutro lo dice sin competir
 * por la atención.
 *
 * El naranja de TRABAJO es el 6 de la escala, un ladrillo y no un rojo; la
 * combinación salió de una búsqueda entre los tonos de theme.ts que maximiza
 * la peor separación (ΔE 14,5, contra el mínimo de 8).
 *
 * **Ningún ROJO en esta lista, a propósito.** En CabalData el rojo significa
 * "esto requiere atención" —plan vencido, sanidad vencida, egresos—: gastarlo
 * en una categoría neutra le enseña al usuario que el rojo no siempre es
 * urgente. La búsqueda de la paleta lo excluyó por eso y no por estética.
 */
export const COLOR_CATEGORIA: Record<CategoriaCaballo, string> = {
  // Todos salen de las escalas de theme.ts (paleta B, 27/11/2026): el gráfico
  // tiene que verse de la misma familia que el resto de la app.
  // Cría: la familia fría, de más claro a más oscuro según crecen.
  AL_PIE: '#4b86bd',       // azul.5
  DESTETE: '#1864ab',      // azul.6
  RECRIA: '#66307a',       // uva.7
  EN_DOMA: '#7fb1b9',      // petroleo.3
  // Adultos: la familia cálida.
  NUEVO: '#2b7a43',        // verde.6
  TRAINING: '#e5c75c',     // dorado.3
  TRABAJO: '#b93c0b',      // naranja.6
  REPRODUCCION: '#c08a4a', // suela.4
  PASEO: '#a9d8b5',        // verde.2
  DESCANSO: '#1a3f46',     // petroleo.8
};


/**
 * Color de la calificación. Va de verde (A) a rojo (E), que es la escala que
 * se lee sin leyenda: nadie necesita que le expliquen que el rojo es peor.
 *
 * ⚠️ El color NUNCA va solo: la letra se muestra siempre al lado. Un ojo que no
 * distingue el verde del rojo tiene que poder leer la calificación igual —
 * misma regla que la referencia del gráfico de categorías, que lleva el número
 * junto al color.
 */
export const colorCalificacion = (calificacion: Calificacion): string =>
  ({
    A: 'teal',
    B: 'lime',
    C: 'yellow',
    D: 'orange',
    E: 'red',
  })[calificacion];

// Color del badge de rol en un campo. Única fuente de verdad, igual que
// colorEstado. Dueño y administrador en la familia de la marca (manejan el
// campo), veterinario en azul (manejo e información, el papel del azul en la
// paleta) y peón en gris. Ningún rojo ni naranja: un rol no es una alerta. Y
// el color nunca va solo: el badge lleva siempre `LABEL_ROL`.
export const colorRol = (rol: RolCampo): string =>
  ({
    DUENO: 'petroleo',
    ADMINISTRADOR: 'suela',
    VETERINARIO: 'blue',
    PEON: 'gray',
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
  ANEMIA: 'blue',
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
  SERVICIO: 'grape',
  DESTETE: 'grape',

  // Los saltos de etapa: no son sanidad ni reproducción, son manejo. Van en
  // gris para que no compitan en el registro con lo que requiere acción.
  DOMA: 'gray',
  INICIO_RECRIA: 'gray',
  FIN_DOMA: 'gray',
  MOVIMIENTO: 'gray',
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
 * - ALTA_MEDICA saca lo sanitario (ENFERMO y LESIONADO), que desde la
 *   migración 016 es todo lo que hay acá adentro.
 * - TRATAMIENTO no cura A PROPÓSITO (decisión de Gero): registra el historial
 *   del tratamiento, y el animal sigue enfermo hasta que haya un alta médica.
 *   Es la diferencia entre "lo estoy atendiendo" y "ya está".
 * - Todo el resto no toca nada. **PARTO, TACTO y PREÑEZ ya no entran acá**:
 *   se fueron a `efectoEnEstadoReproductivo` junto con la preñez. Un alta
 *   médica nunca pudo sacarle la preñez a una yegua y ahora eso no depende de
 *   recordarlo, depende de que sean dos columnas distintas.
 *
 * Devuelve `cambia: false` cuando el conjunto resultante es igual al que ya
 * había: registrar dos enfermedades seguidas no es un cambio, y sin este
 * chequeo la ficha avisaría "ahora figura como enfermo" de algo que ya era así.
 */
export const efectoEnCondicion = (
  tipo: TipoEvento,
  ctx: { condicionesActuales?: CondicionCaballo[] | null },
): EfectoEnCondicion => {
  const actuales = ordenarCondiciones(ctx.condicionesActuales);

  const con = (c: CondicionCaballo) => ordenarCondiciones([...actuales, c]);

  const resultante = ((): CondicionCaballo[] | null => {
    switch (tipo) {
      case 'ENFERMEDAD': return con('ENFERMO');
      case 'LESION': return con('LESIONADO');
      case 'ALTA_MEDICA': return actuales.filter((c) => !CONDICIONES_SANITARIAS.includes(c));
      default: return null;
    }
  })();

  if (resultante === null) return SIN_CAMBIO;
  if (mismasCondiciones(resultante, actuales)) return SIN_CAMBIO;
  return { cambia: true, condiciones: resultante };
};

// ---------------------------------------------------------------------------
// Eventos que mueven al animal de etapa
// ---------------------------------------------------------------------------

/**
 * Qué le hace un evento a la CATEGORÍA del animal.
 *
 * Mismo contrato que `efectoEnCondicion`: `cambia: false` es "este evento no
 * opina" y no "dejalo sin categoría". Colapsarlos haría que un herrado le
 * borrara la etapa a un animal.
 */
export type EfectoEnCategoria =
  | { cambia: false }
  | { cambia: true; categoria: CategoriaCaballo };

const SIN_CAMBIO_CATEGORIA: EfectoEnCategoria = { cambia: false };

/**
 * Los cuatro eventos que mueven una cría de etapa, en un solo lugar.
 *
 * - DESTETE → DESTETE
 * - INICIO_RECRIA → RECRIA
 * - DOMA → EN_DOMA
 * - FIN_DOMA → NUEVO (el animal termina la doma y entra a la vida adulta)
 *
 * **La edad no interviene.** Un potrillo no está destetado porque cumplió seis
 * meses: está destetado porque alguien lo destetó y lo registró. Los rangos del
 * pizarrón (0-6m, 6m-1,5a, 1,5-2,5a, 2,5-3,5a) son orientativos y quedan como
 * ayuda en el formulario, nunca como regla — el animal que se desteta tarde es
 * un caso normal, no un error de carga.
 *
 * **Las categorías de ADULTO no salen de acá**, salvo el NUEVO con el que se
 * entra: pasar de trabajo a descanso y volver es una decisión de manejo que se
 * toma varias veces por año, y atarla a un evento obligaría a inventar cuatro
 * eventos que nadie querría cargar. Se cambian a mano, y en lote.
 *
 * FIN_DOMA cae en NUEVO por decisión de Gero, con la aclaración de que más
 * adelante el evento va a preguntar a qué categoría de adulto pasa. Cuando eso
 * exista, se agrega acá y en ningún otro lado.
 */
export const efectoEnCategoria = (
  tipo: TipoEvento,
  ctx: { categoriaActual?: CategoriaCaballo | null },
): EfectoEnCategoria => {
  const destino = ((): CategoriaCaballo | null => {
    switch (tipo) {
      case 'DESTETE': return 'DESTETE';
      case 'INICIO_RECRIA': return 'RECRIA';
      case 'DOMA': return 'EN_DOMA';
      case 'FIN_DOMA': return 'NUEVO';
      default: return null;
    }
  })();

  if (destino === null) return SIN_CAMBIO_CATEGORIA;
  // Registrar dos destetes seguidos no es un cambio: sin este chequeo la ficha
  // avisaría "ahora figura como destete" de algo que ya era así, y escribiría
  // en la base al pedo. Mismo criterio que efectoEnCondicion y efectoEnPotrero.
  if (destino === ctx.categoriaActual) return SIN_CAMBIO_CATEGORIA;
  return { cambia: true, categoria: destino };
};

/**
 * Qué queda del estado reproductivo cuando se CORRIGE el sexo del animal.
 *
 * No es lo mismo que `efectoEnEstadoReproductivo`: aquélla contesta "qué pasó"
 * a partir de un evento, ésta contesta "qué puede seguir siendo cierto" después
 * de cambiar el sexo. Un macho no tiene estado reproductivo, así que pasar una
 * hembra a macho lo borra; al revés no inventa nada —una yegua recién corregida
 * queda en `null`, que es "todavía no se sabe" y no "vacía".
 *
 * Vive acá y no en el formulario porque es lo que impide un error que el
 * usuario ve como un cuelgue: el CHECK `caballos_estado_reproductivo_check`
 * exige `sexo = 'HEMBRA'` para cualquier valor no nulo, así que un UPDATE que
 * cambia el sexo sin tocar esta columna es **rechazado por Postgres** y la
 * edición falla con un mensaje crudo ("violates check constraint…") delante de
 * un veterinario. Como el CHECK cruza dos columnas, cualquier camino que toque
 * el sexo tiene que pasar por acá — mismo criterio que el guard de sexo en
 * `efectoEnCondicion` y que el trigger de `potrero_desde`.
 */
export const estadoReproductivoTrasCambioDeSexo = (
  sexo: SexoCaballo,
  actual?: EstadoReproductivo | null,
): EstadoReproductivo | null => (sexo === 'HEMBRA' ? (actual ?? null) : null);

/**
 * Qué le hace un evento al ESTADO REPRODUCTIVO de la yegua.
 *
 * - SERVICIO → EN_SERVICIO. Es el único que puede empezar el ciclo: sin él,
 *   ese estado no tenía forma de aparecer.
 * - TACTO y PREÑEZ → según el resultado que cargó el veterinario. **Sin
 *   resultado no cambian nada**: un tacto del que nadie anotó el resultado no
 *   autoriza a afirmar ni que está preñada ni que está vacía.
 * - PARTO → VACIA. Parió: ya no está preñada, y queda vacía hasta el próximo
 *   servicio. Esto es más de lo que hacía antes —cuando la preñez vivía en el
 *   array, el parto sólo la SACABA y la yegua quedaba sin decir nada—, y es lo
 *   correcto: después de un parto sí se sabe cómo viene.
 * - Todo el resto no toca nada.
 *
 * **Sólo HEMBRA.** El guard va acá y no sólo en el formulario: es el único
 * lugar que lo garantiza para cualquier camino futuro (una carga masiva, una
 * RPC), mismo criterio que el trigger de `potrero_desde` y que el CHECK de dos
 * columnas en la base.
 */
export type EfectoEnEstadoReproductivo =
  | { cambia: false }
  | { cambia: true; estado: EstadoReproductivo };

const SIN_CAMBIO_REPRODUCTIVO: EfectoEnEstadoReproductivo = { cambia: false };

export const efectoEnEstadoReproductivo = (
  tipo: TipoEvento,
  ctx: {
    sexo: SexoCaballo;
    estadoActual?: EstadoReproductivo | null;
    resultado?: string | null;
  },
): EfectoEnEstadoReproductivo => {
  if (ctx.sexo !== 'HEMBRA') return SIN_CAMBIO_REPRODUCTIVO;

  const destino = ((): EstadoReproductivo | null => {
    switch (tipo) {
      case 'SERVICIO': return 'EN_SERVICIO';
      case 'PARTO': return 'VACIA';

      case 'TACTO':
      case 'PREÑEZ': {
        if (ctx.resultado === RESULTADO_PRENADA) return 'PREÑADA';
        if (ctx.resultado === RESULTADO_VACIA) return 'VACIA';
        return null;
      }

      default: return null;
    }
  })();

  if (destino === null) return SIN_CAMBIO_REPRODUCTIVO;
  if (destino === ctx.estadoActual) return SIN_CAMBIO_REPRODUCTIVO;
  return { cambia: true, estado: destino };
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
  baja: 'petroleo',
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
  futura: 'petroleo',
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
