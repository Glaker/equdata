// Presentación y normalización de texto: cómo se muestra un dato y cómo se
// compara uno que el usuario tipeó a mano. Vive acá y no en types.ts porque
// no es dominio.
import {
  colorCalificacion, colorCondicion, colorEstado, colorEstadoReproductivo,
  esCaballoActivo, ordenarCondiciones,
} from './types';
import type {
  Calificacion,
  CategoriaCaballo,
  CondicionCaballo,
  EstadoCaballo,
  EstadoReproductivo,
  OrigenCaballo,
  Pelaje,
  PerfilUsuario,
  RolCampo,
  TipoCaballo,
  TipoEvento,
} from './types';

/**
 * Monto en pesos, sin decimales cuando son enteros.
 *
 * El signo va ANTES del peso: "-$1.570.000", nunca "$-1.570.000". Pegándole
 * el `$` al número crudo salía la segunda forma, y en la misma pantalla de
 * Caja el balance decía "$-…" mientras la lista decía "-$…".
 */
export const formatoARS = (n: number): string =>
  `${n < 0 ? '-' : ''}$${Math.abs(n).toLocaleString('es-AR', { minimumFractionDigits: 0 })}`;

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

/**
 * Los cinco grupos del RENSPA argentino: `01.118.0.01327/00`.
 *
 * Son trece dígitos con puntos entre los cuatro primeros grupos y una barra
 * antes del último. Van acá y no sueltos en el formulario porque el formato es
 * del DATO, no de una pantalla: el día que el RENSPA se muestre en otro lado
 * —una lista, un PDF— tiene que verse igual.
 */
const GRUPOS_RENSPA: { largo: number; separador: string }[] = [
  { largo: 2, separador: '' },
  { largo: 3, separador: '.' },
  { largo: 1, separador: '.' },
  { largo: 5, separador: '.' },
  { largo: 2, separador: '/' },
];

/** Cuántos dígitos tiene un RENSPA completo. */
export const DIGITOS_RENSPA = GRUPOS_RENSPA.reduce((n, g) => n + g.largo, 0);

/**
 * El RENSPA con sus puntos y su barra puestos solos, a medida que se tipea.
 *
 * Se arma SIEMPRE desde los dígitos y no agregando separadores al final de lo
 * que ya hay: así da lo mismo que el usuario los escriba, los pegue del portal
 * de SENASA con formato, o borre desde el medio — de todas esas entradas sale
 * el mismo texto. Agregar el separador "cuando toca" deja pegado un punto que
 * el backspace no puede sacar, que es el clásico de los campos con máscara.
 *
 * El separador va DESPUÉS del primer dígito del grupo siguiente y no antes:
 * quedando "01." después de dos dígitos, un backspace borraría el punto y el
 * campo se lo volvería a poner en el acto, con el cursor trabado.
 *
 * Se corta en los trece dígitos: más no es un RENSPA y dejar escribir de más
 * sólo posterga el error hasta que alguien compare contra el papel.
 */
export const formatearRenspa = (texto: string): string => {
  const digitos = soloDigitos(texto).slice(0, DIGITOS_RENSPA);

  let resto = digitos;
  let salida = '';
  for (const { largo, separador } of GRUPOS_RENSPA) {
    if (resto === '') break;
    salida += separador + resto.slice(0, largo);
    resto = resto.slice(largo);
  }
  return salida;
};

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
  AL_PIE: 'Al pie',
  DESTETE: 'Destete',
  RECRIA: 'Recría',
  EN_DOMA: 'En doma',
  NUEVO: 'Nuevo',
  TRAINING: 'Training',
  TRABAJO: 'Trabajo',
  REPRODUCCION: 'Reproducción',
  PASEO: 'Paseo',
  DESCANSO: 'Descanso',
};

/**
 * Nombre legible de cada pelaje.
 *
 * La clave se guarda sin tildes y sin espacios (`ZAINO_COLORADO`) y la etiqueta
 * es la que se lee: si la tilde viajara en el valor, el mismo pelaje llegaría
 * distinto a la base según cómo lo tipeó quien escribió el código. Tipado
 * contra `Pelaje`, así sumar uno rompe el compilador en vez de dejar una celda
 * en blanco.
 */
export const LABEL_PELAJE: Record<Pelaje, string> = {
  ZAINO: 'Zaino',
  ZAINO_COLORADO: 'Zaino colorado',
  ALAZAN: 'Alazán',
  TOSTADO: 'Tostado',
  TORDILLO: 'Tordillo',
  TOBIANO: 'Tobiano',
  OVERO: 'Overo',
  GATEADO: 'Gateado',
  LOBUNO: 'Lobuno',
  MORO: 'Moro',
  ROSILLO: 'Rosillo',
};

/**
 * El pelaje como se muestra. Guión cuando no se cargó, igual que sus vecinos de
 * la misma fila de la ficha.
 */
export const textoPelaje = (pelaje?: Pelaje | null): string => (
  pelaje == null ? '—' : LABEL_PELAJE[pelaje]
);

/**
 * Nombre legible de cada tipo de origen.
 *
 * Vivía suelto dentro de `FichaCaballoView` como un `Record<string, string>`
 * sin tipar; se mudó acá cuando el origen pasó a ser opcional y el PDF necesitó
 * las mismas etiquetas. Tipado contra `OrigenCaballo`, así agregar un origen
 * rompe el compilador en vez de dejar una fila en blanco.
 */
export const LABEL_ORIGEN: Record<OrigenCaballo, string> = {
  NATURAL: 'Natural',
  EMBRION: 'Embrión',
  CLON: 'Clon',
};

/**
 * El origen como se muestra. Guión cuando no se cargó — igual que sus vecinos
 * en la ficha (raza, potrero), que es con lo que se lee en la misma fila.
 */
export const textoOrigen = (origen?: OrigenCaballo | null): string => (
  origen == null ? '—' : LABEL_ORIGEN[origen]
);

/**
 * La categoría como se muestra, incluido el caso en que no hay.
 *
 * NULL sólo aparece en animales cargados ANTES de la migración 016, que
 * quedaron con el enum viejo. Se dice "Sin categoría" y no un guión: el guión
 * se lee como "este dato no aplica", y acá sí aplica — falta cargarlo. Es la
 * misma distinción que hace `ficha.ts` entre "Sin registro" y un guión.
 */
export const textoCategoria = (categoria?: CategoriaCaballo | null): string => (
  categoria == null ? 'Sin categoría' : LABEL_CATEGORIA[categoria]
);

/**
 * El tipo como se muestra, incluido el caso en que no hay. Mismo criterio que
 * `textoCategoria`: el tipo es obligatorio en el alta, así que un vacío es un
 * animal cargado antes de la 016 al que le falta, no un dato que no aplica — y
 * el guión se lee como "no aplica". Las planillas (Excel) siguen con la celda
 * vacía: ahí el vacío es lo que Excel entiende como "no hay dato".
 */
export const textoTipo = (tipo?: TipoCaballo | null): string => (
  tipo == null ? 'Sin tipo' : LABEL_TIPO[tipo]
);

/**
 * La edad de referencia de cada etapa de cría, para mostrar como ayuda en el
 * desplegable ("Destete · 6 m a 1,5 años").
 *
 * Es una AYUDA y nunca una regla: lo que mueve al animal de etapa es el evento,
 * no el almanaque (ver `efectoEnCategoria`). El que se desteta tarde es un caso
 * normal, no un error de carga. Las de adulto no llevan rango porque no
 * dependen de la edad — un caballo de doce años puede estar en training.
 */
export const RANGO_ETARIO_CATEGORIA: Partial<Record<CategoriaCaballo, string>> = {
  AL_PIE: '0 a 6 meses',
  DESTETE: '6 meses a 1,5 años',
  RECRIA: '1,5 a 2,5 años',
  EN_DOMA: '2,5 a 3,5 años',
};

/**
 * Nombre legible de cada tipo. Ver `TipoCaballo`: es qué ES el animal, una
 * pregunta distinta de en qué etapa está.
 */
export const LABEL_TIPO: Record<TipoCaballo, string> = {
  PADRILLO: 'Padrillo',
  CAPADO: 'Capado',
  MANADA: 'Manada',
  RECEPTORA: 'Receptora',
};

/**
 * Nombre legible de cada estado reproductivo.
 *
 * En femenino, sin masculino genérico: el estado sólo se le aplica a una hembra
 * y no hay ningún caso en que la etiqueta acompañe a un macho. Es la misma
 * excepción que tenía "Preñada" cuando vivía en las condiciones.
 */
export const LABEL_ESTADO_REPRODUCTIVO: Record<EstadoReproductivo, string> = {
  EN_SERVICIO: 'En servicio',
  VACIA: 'Vacía',
  'PREÑADA': 'Preñada',
};

/** De mejor a peor, con la letra adelante: el color nunca va solo. */
export const LABEL_CALIFICACION: Record<Calificacion, string> = {
  A: 'A — Muy buena',
  B: 'B — Buena',
  C: 'C — Regular',
  D: 'D — Baja',
  E: 'E — Muy baja',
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
  ANEMIA: 'Anemia (AIE)',
  TACTO: 'Tacto',
  PREÑEZ: 'Preñez',
  PARTO: 'Parto',
  SERVICIO: 'Servicio',
  DESTETE: 'Destete',
  INICIO_RECRIA: 'Inicio de recría',
  DOMA: 'Doma',
  FIN_DOMA: 'Fin de doma',
  TRATAMIENTO: 'Tratamiento',
  ENFERMEDAD: 'Enfermedad',
  LESION: 'Lesión',
  ALTA_MEDICA: 'Alta médica',
  HERRADO: 'Herrado',
  DENTADO: 'Dentado',
  BAJA: 'Baja',
  VENTA: 'Venta',
  MOVIMIENTO: 'Movimiento de potrero',
  OTRO: 'Otro',
};

/**
 * El tipo de una tarea de la agenda, para mostrar. `agenda.tipo` es texto
 * libre (el formulario ya no lo pide) y las tareas viejas traen ahí el valor
 * crudo de un evento —`VACUNACION`—, que en pantalla tiene que leerse
 * "Vacunación". Lo que no es un evento conocido se muestra tal cual se
 * escribió: es lo que cargó una persona, y adivinarle otra cosa lo pierde.
 */
export const textoTipoTarea = (tipo: string): string =>
  tipo === 'PARTO_ESTIMADO'
    // La tarea que anota sola la app al cargar un tacto preñada. Es el
    // `TIPO_PARTO_ESTIMADO` de src/parto.ts, escrito acá para no hacer que
    // formato.ts (que usan todos) dependa del módulo del parto.
    ? 'Parto estimado'
    : (LABEL_EVENTO as Record<string, string>)[tipo] ?? tipo;

/**
 * Nombre legible de cada condición.
 *
 * Las dos las lleva cualquier animal, así que van en masculino genérico como el
 * resto de los enums de la app — el badge acompaña al nombre, que ya dice cuál
 * es. "Preñada" se fue a `LABEL_ESTADO_REPRODUCTIVO` en la migración 016.
 */
export const LABEL_CONDICION: Record<CondicionCaballo, string> = {
  ENFERMO: 'Enfermo',
  LESIONADO: 'Lesionado',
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
 * lo que hay que poder verificar de un vistazo es que la lesión sigue ahí
 * después de marcar una enfermedad — con "se agregó Enfermo" a secas, quien
 * viene de la versión que pisaba las condiciones no tiene cómo saberlo.
 *
 * Usa las etiquetas tal cual, sin concordar en género: la misma frase tiene que
 * servir para un padrillo y para una yegua. Ver `LABEL_CONDICION`.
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
 * Qué decir después de que un evento derivó cambios sobre el animal.
 *
 * Un solo evento puede mover hasta tres cosas —un destete cambia la etapa, un
 * tacto el estado reproductivo, un alta médica las condiciones—, y se dicen
 * TODAS en una frase: quien registró un evento tiene que poder verificar de un
 * vistazo qué quedó tocado, sobre todo lo que NO esperaba que se tocara.
 *
 * Devuelve `null` cuando no cambió nada, y no una frase tipo "no hubo cambios":
 * el aviso de "Evento registrado" ya dice lo que pasó, y agregarle que no pasó
 * nada más es ruido en la notificación de todos los días.
 *
 * Enumera el estado RESULTANTE y no lo que se sumó o se restó, por lo mismo que
 * `textoCambioDeCondicion`: lo que hay que poder verificar es cómo queda el
 * animal, no el delta.
 */
export const textoCambiosDeEvento = (
  nombre: string,
  cambios: {
    condiciones?: CondicionCaballo[];
    estadoReproductivo?: EstadoReproductivo;
    categoria?: CategoriaCaballo;
  },
): string | null => {
  const partes: string[] = [];

  if (cambios.categoria !== undefined) {
    partes.push(`pasa a ${LABEL_CATEGORIA[cambios.categoria]}`);
  }
  if (cambios.estadoReproductivo !== undefined) {
    partes.push(`queda ${LABEL_ESTADO_REPRODUCTIVO[cambios.estadoReproductivo]}`);
  }
  if (cambios.condiciones !== undefined) {
    partes.push(cambios.condiciones.length === 0
      ? 'queda sin novedad'
      : `queda como ${cambios.condiciones.map((c) => LABEL_CONDICION[c]).join(' y ')}`);
  }

  if (partes.length === 0) return null;
  return `${nombre} ${partes.join('; ')}.`;
};

/**
 * Los badges de estado de un animal: qué dicen y de qué color van.
 *
 * La regla, en un solo lugar: **si el animal tiene algo que decir —condiciones
 * sanitarias o estado reproductivo—, se muestra eso; si no, el estado.**
 * "Activo" se ve sólo cuando no hay otra cosa que decir: está ahí para no dejar
 * la fila vacía, no porque agregue algo sobre una yegua de la que ya sabemos
 * que está preñada.
 *
 * Devuelve una LISTA porque un animal puede estar preñado y enfermo a la vez —
 * desde la migración 016 eso son dos columnas distintas, y esta función es el
 * lugar donde se vuelven a juntar para mostrarse. **Lo sanitario va primero**:
 * el orden es por urgencia, así quien no tenga lugar para todos (la fila de la
 * hacienda muestra dos) puede cortar por el final sin esconder lo que hay que
 * atender. Una yegua enferma y preñada se lee "Enfermo · Preñada", nunca al
 * revés. Nunca devuelve vacío: sin nada que decir, el estado.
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
  c: {
    estado: EstadoCaballo;
    condiciones?: CondicionCaballo[] | null;
    estado_reproductivo?: EstadoReproductivo | null;
  },
): { texto: string; color: string }[] => {
  // El ciclo de vida le gana a todo: de un animal vendido, lo primero que hay
  // que saber es que no está más. Ni sus condiciones viejas ni su última
  // preñez cambian eso.
  if (!esCaballoActivo(c)) {
    return [{ texto: LABEL_ESTADO[c.estado], color: colorEstado(c.estado) }];
  }

  const badges = ordenarCondiciones(c.condiciones).map((cond) => ({
    texto: LABEL_CONDICION[cond],
    color: colorCondicion(cond),
  }));

  // `null` es "todavía no se sabe" y por eso no lleva badge: inventarle un
  // "Vacía" a una yegua que nadie revisó es afirmar algo que nadie afirmó.
  if (c.estado_reproductivo != null) {
    badges.push({
      texto: LABEL_ESTADO_REPRODUCTIVO[c.estado_reproductivo],
      color: colorEstadoReproductivo(c.estado_reproductivo),
    });
  }

  if (badges.length === 0) {
    return [{ texto: LABEL_ESTADO[c.estado], color: colorEstado(c.estado) }];
  }
  return badges;
};

/**
 * ¿Está en la hacienda y no hay nada que decir de él? Activo, sin condiciones
 * y sin estado reproductivo cargado: el caso en que `badgesDeEstado` cae al
 * "Activo".
 *
 * Lo usan las LISTAS de animales (10/12/2026) para mostrar "Sin novedad" en
 * gris en vez del badge verde: en la Hacienda Activa todos están activos, y
 * treinta "ACTIVO" iguales le sacaban el ojo a los que sí hay que mirar
 * (Enfermo, Preñada). Es la misma palabra que la opción del filtro de
 * Condición. La ficha sigue con el badge: ahí es un solo animal.
 */
export const sinNovedad = (
  c: Parameters<typeof badgesDeEstado>[0],
): boolean => esCaballoActivo(c)
  && ordenarCondiciones(c.condiciones).length === 0
  && c.estado_reproductivo == null;

/**
 * El badge de la calificación: la LETRA y su color.
 *
 * Va aparte de `badgesDeEstado` a propósito. Aquéllos contestan "cómo está el
 * animal hoy" y son mutuamente sustituibles —si no hay ninguno, se muestra el
 * estado—; la calificación es un dato permanente que convive con cualquiera de
 * ellos. Mezclados, una yegua enferma perdería su calificación de la fila justo
 * cuando se está por decidir si vale la pena tratarla.
 *
 * Devuelve `null` sin calificar: NULL no es una E, y fabricar una es peor que
 * dejar el lugar vacío.
 */
export const badgeDeCalificacion = (
  calificacion?: Calificacion | null,
): { texto: string; color: string } | null => (
  calificacion == null
    ? null
    : { texto: calificacion, color: colorCalificacion(calificacion) }
);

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
  ADMINISTRADOR: 'Administrador',
  PEON: 'Peón',
  VETERINARIO: 'Veterinario',
};

/**
 * Qué puede hacer cada rol, en una línea. Es lo que se lee al elegir el rol de
 * alguien que se invita: el nombre solo no dice que el peón no ve la plata.
 */
export const DESCRIPCION_ROL: Record<RolCampo, string> = {
  DUENO: 'Puede todo, y es el único que edita o borra el campo.',
  ADMINISTRADOR: 'Puede todo, como vos: caja, ventas, plan y equipo.',
  PEON: 'Ve la hacienda y carga el trabajo. No ve la plata.',
  VETERINARIO: 'Ve la hacienda y carga sanidad y trabajos. No ve la plata.',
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
