// Registrar UN evento sobre MUCHOS animales de una sola vez.
//
// Todo lo de acá es PURO: decide qué animales entran, qué filas se escriben y
// qué le queda cambiado a cada uno. No toca Supabase ni React — lo ejercita
// `scripts/verificar-masivos.ts`.
//
// La regla de qué le hace un evento a un animal NO vive acá: sale de
// `efectoEnCondicion`, `efectoEnEstadoReproductivo` y `efectoEnCategoria` de
// types.ts, las mismas tres que usa la ficha. Es lo único que garantiza que
// vacunar a un animal desde la ficha y desde una carga en lote dejen el mismo
// resultado; con una copia de la regla acá adentro, las dos formas de cargar el
// mismo evento empezarían a divergir el día que se toque una sola.
import {
  efectoEnCategoria,
  efectoEnCondicion,
  efectoEnEstadoReproductivo,
  tipoMovimientoDeEvento,
} from './types';
import type {
  Caballo,
  CategoriaCaballo,
  CondicionCaballo,
  EstadoCaballo,
  EstadoReproductivo,
  TipoEvento,
  TipoMovimientoCaja,
} from './types';
import { LABEL_EVENTO } from './formato';
import { dejaPrenada, filaAgendaParto, mesesGestacionValidos } from './parto';
import type { FilaAgendaParto } from './parto';
import { datosExtraDoma, datosExtraMovimiento, efectoDeMovimiento } from './datosEvento';
import type { DatosMovimiento } from './datosEvento';
import type { Potrero } from './types';

// ---------------------------------------------------------------------------
// Qué se puede cargar en lote
// ---------------------------------------------------------------------------

/**
 * Los eventos que se ofrecen para cargar sobre un grupo, con la línea que
 * explica qué hace cada uno.
 *
 * **BAJA y VENTA quedan afuera A PROPÓSITO, y no es un olvido a completar.**
 * Las dos cambian el `estado` del animal, arrastran la cascada que le borra las
 * tareas pendientes de la agenda y —en la venta— escriben plata en la caja: es
 * la operación más cara de deshacer de toda la app, y ofrecerla en un
 * desplegable arriba de veinte animales marcados invita al error que menos
 * perdón tiene. Se dan de baja de a uno, desde la ficha, que además es donde se
 * escribe el motivo (`detalle_baja`), que es por animal y no por tanda.
 *
 * El orden es por frecuencia de uso en un haras, no el del enum: lo sanitario
 * arriba, que es lo que se carga sobre una tropa entera un mismo día.
 */
export interface ActividadMasiva {
  tipo: TipoEvento;
  /** Una línea de qué hace. Se muestra abajo del selector, no dentro de cada opción. */
  ayuda: string;
}

export const ACTIVIDADES_MASIVAS: ActividadMasiva[] = [
  { tipo: 'VACUNACION', ayuda: 'La vuelta de vacunas sobre toda la tropa.' },
  { tipo: 'DESPARASITACION', ayuda: 'Antiparasitario a todo el grupo.' },
  { tipo: 'HERRADO', ayuda: 'La herrada del lote.' },
  { tipo: 'DENTADO', ayuda: 'Control de boca.' },

  { tipo: 'TACTO', ayuda: 'Sólo hembras. El resultado deja a cada una preñada o vacía.' },
  { tipo: 'PREÑEZ', ayuda: 'Sólo hembras. Confirma la preñez del grupo revisado.' },
  { tipo: 'ECOGRAFIA', ayuda: 'Queda en el historial; no cambia el estado de nadie.' },
  { tipo: 'SERVICIO', ayuda: 'Las hembras quedan en servicio.' },
  { tipo: 'PARTO', ayuda: 'Sólo hembras. Las deja vacías.' },

  { tipo: 'DESTETE', ayuda: 'Las crías pasan a la etapa Destete.' },
  { tipo: 'INICIO_RECRIA', ayuda: 'Las crías pasan a Recría.' },
  { tipo: 'DOMA', ayuda: 'Los animales pasan a En doma.' },
  { tipo: 'FIN_DOMA', ayuda: 'Terminan la doma y pasan a Nuevo.' },
  { tipo: 'MOVIMIENTO', ayuda: 'Pasan todos al potrero que elijas, y queda en el historial de dónde salió cada uno.' },

  { tipo: 'TRATAMIENTO', ayuda: 'Registra lo que se les está haciendo. NO los cura.' },
  { tipo: 'ENFERMEDAD', ayuda: 'Los deja marcados como enfermos.' },
  { tipo: 'LESION', ayuda: 'Los deja marcados como lesionados.' },
  { tipo: 'ALTA_MEDICA', ayuda: 'Les saca lo sanitario. No toca la preñez.' },

  { tipo: 'OTRO', ayuda: 'Algo que no está en la lista.' },
];

export const TIPOS_MASIVOS: TipoEvento[] = ACTIVIDADES_MASIVAS.map((a) => a.tipo);

export const esEventoMasivo = (tipo: TipoEvento): boolean =>
  TIPOS_MASIVOS.includes(tipo);

export const ayudaDeActividad = (tipo: TipoEvento): string =>
  ACTIVIDADES_MASIVAS.find((a) => a.tipo === tipo)?.ayuda ?? '';

// ---------------------------------------------------------------------------
// Qué animales entran realmente
// ---------------------------------------------------------------------------

/**
 * Los eventos que sólo tienen sentido sobre una hembra.
 *
 * Es la misma frontera que ya guardea `efectoEnEstadoReproductivo()`, pero acá
 * sirve para otra cosa: allá el guard IMPIDE escribir un estado reproductivo en
 * un macho, y acá impide que se le cargue el EVENTO. Sin este descarte, un
 * tacto sobre un grupo mixto le deja un "Tacto" en el historial al padrillo:
 * inofensivo para la base y una mentira para el que lo lea en seis meses.
 *
 * SERVICIO no está en la lista a propósito: un padrillo que sirvió tiene el
 * evento en su historial con todo derecho, y lo que no le corresponde —el
 * estado reproductivo— ya lo frena la función pura.
 */
export const EVENTOS_SOLO_HEMBRA: TipoEvento[] = ['TACTO', 'PREÑEZ', 'PARTO'];

export interface Descartes {
  /** Los que se van a procesar de verdad. */
  validos: Caballo[];
  /** Los que quedan afuera, para poder nombrarlos y no sólo contarlos. */
  descartados: Caballo[];
  /** Por qué quedan afuera, en castellano y en plural. Vacío si no hay ninguno. */
  motivo: string;
}

/**
 * Qué animales de la selección entran realmente en la actividad elegida.
 *
 * Existe para que el aviso EN VIVO del modal y el filtrado real del guardado
 * salgan del MISMO lugar. Con la regla escondida adentro del guardado, la
 * pantalla promete doce y se registran cuatro; y el usuario se entera cuando ya
 * está hecho, que es tarde para cualquier cosa que no sea deshacer.
 */
export function descartesDeEvento(
  tipo: TipoEvento | null,
  caballos: Caballo[],
  /** El potrero elegido en un MOVIMIENTO: los que ya están ahí no se mueven. */
  destino: string | null = null,
): Descartes {
  // Un "movimiento" del Norte al Norte quedaría en el historial como algo que
  // pasó y no pasó. Sin destino elegido todavía no se descarta a nadie.
  if (tipo === 'MOVIMIENTO' && destino) {
    return {
      validos: caballos.filter((c) => (c.potrero_id ?? null) !== destino),
      descartados: caballos.filter((c) => (c.potrero_id ?? null) === destino),
      motivo: 'ya están en ese potrero',
    };
  }
  if (tipo && EVENTOS_SOLO_HEMBRA.includes(tipo)) {
    return {
      validos: caballos.filter((c) => c.sexo === 'HEMBRA'),
      descartados: caballos.filter((c) => c.sexo !== 'HEMBRA'),
      motivo: 'no son hembras',
    };
  }

  return { validos: [...caballos], descartados: [], motivo: '' };
}

// ---------------------------------------------------------------------------
// El costo
// ---------------------------------------------------------------------------

/**
 * Reparte el costo TOTAL de la carga en partes iguales, en centavos, sin perder
 * ni inventar un peso.
 *
 * Se pide el total y no el costo por animal porque el total es el número que el
 * usuario tiene: la factura del veterinario dice lo que salió la vuelta de
 * vacunas, no lo que salió cada animal. Dividido a mano por veinte, ese número
 * se redondea y la caja deja de cerrar contra el papel.
 *
 * El resto de la división NO se tira: se le suma al primero. Con 100 repartidos
 * entre 3, tres cuotas de 33,33 suman 99,99 y la caja queda con un centavo
 * menos que la factura por cada carga que se haga. El desbalance es de un
 * centavo en un solo animal y la suma da exacta, que es lo que importa.
 */
export function repartirCosto(total: number, cantidad: number): number[] {
  if (cantidad <= 0) return [];
  if (!(total > 0)) return Array(cantidad).fill(0);

  const centavosTotales = Math.round(total * 100);
  const base = Math.floor(centavosTotales / cantidad);
  const resto = centavosTotales - base * cantidad;

  return Array.from({ length: cantidad }, (_, i) => (
    (base + (i === 0 ? resto : 0)) / 100
  ));
}

// ---------------------------------------------------------------------------
// El estado previo de cada animal
// ---------------------------------------------------------------------------

/**
 * Cómo estaba un animal JUSTO ANTES de la carga, guardado adentro del propio
 * evento (`datos_extra.previo`).
 *
 * Hoy no lo lee nadie, y se escribe igual desde el primer día: **un snapshot no
 * se puede reconstruir para atrás**. El día que exista el "deshacer esta
 * carga", las cargas hechas sin esto quedan afuera para siempre — borrar los
 * eventos saca la línea del historial, pero deja al animal marcado como enfermo
 * o cambiado de etapa sin nada que diga cómo estaba antes.
 *
 * **Todo va explícitamente en `null` cuando no hay valor.** El cliente de
 * Supabase serializa a JSON y `undefined` desaparece: una clave ausente y una
 * clave en `null` significan cosas distintas para el que después tenga que
 * decidir si pisar la columna o no.
 *
 * Guarda MÁS de lo que la carga en lote toca hoy (el estado y el motivo de baja
 * no los cambia ninguna de las actividades ofrecidas). Es a propósito: el costo
 * de escribir dos claves de más es cero, y el de descubrir que faltaban es que
 * un año de cargas no se puede deshacer.
 */
export interface PrevioCaballo {
  condiciones: CondicionCaballo[] | null;
  estado_reproductivo: EstadoReproductivo | null;
  categoria: CategoriaCaballo | null;
  estado: EstadoCaballo | null;
  detalle_baja: string | null;
  potrero_id: string | null;
  parcela_id: string | null;
}

export const previoDe = (c: Caballo): PrevioCaballo => ({
  condiciones: c.condiciones ?? null,
  estado_reproductivo: c.estado_reproductivo ?? null,
  categoria: c.categoria ?? null,
  estado: c.estado ?? null,
  detalle_baja: c.detalle_baja ?? null,
  potrero_id: c.potrero_id ?? null,
  parcela_id: c.parcela_id ?? null,
});

// ---------------------------------------------------------------------------
// El plan de escritura
// ---------------------------------------------------------------------------

/** Lo que se le deriva a un animal del evento. Vacío = el evento no le cambia nada. */
export interface ParcheDerivados {
  condiciones?: CondicionCaballo[];
  estado_reproductivo?: EstadoReproductivo;
  categoria?: CategoriaCaballo;
  /** Sólo un MOVIMIENTO: el potrero nuevo, y la parcela del viejo se limpia. */
  potrero_id?: string;
  parcela_id?: null;
}

/** Una fila de `eventos` lista para insertar. */
export interface FilaEvento {
  caballo_id: string;
  establecimiento_id: string;
  tipo: TipoEvento;
  fecha_evento: string;
  descripcion: string | null;
  resultado: string | null;
  costo: number | null;
  datos_extra: {
    /** Lo que convierte N eventos sueltos en UNA carga. Ver `PrevioCaballo`. */
    batch_id: string;
    /** Cuántos animales entraron: sin esto, una carga de la que se borró un
        animal se lee como si siempre hubiera sido de los que quedan. */
    batch_total: number;
    previo: PrevioCaballo;
    /** Sólo en un tacto o una preñez "Preñada" con los meses elegidos. Misma
        clave que el camino de a uno (y que RodeoControl). */
    meses_gestacion?: number;
    /** Sólo en un DOMA, si se escribió. */
    domador?: string;
  } & Partial<DatosMovimiento>;
}

/** Una fila de `caja`. Misma forma que la que escribe el camino de a uno. */
export interface FilaCaja {
  establecimiento_id: string;
  fecha: string;
  tipo: TipoMovimientoCaja;
  categoria: TipoEvento;
  detalle: string;
  monto: number;
  caballo_id: string;
  caballo_nombre_en_momento: string;
}

/** Los animales a los que les queda EXACTAMENTE el mismo parche: un solo UPDATE. */
export interface GrupoDerivados {
  ids: string[];
  parche: ParcheDerivados;
}

export interface PlanMasivo {
  batchId: string;
  eventos: FilaEvento[];
  caja: FilaCaja[];
  /** Agrupados por parche idéntico. Ver `agruparDerivados`. */
  grupos: GrupoDerivados[];
  /**
   * El parto estimado de cada yegua que el evento deja preñada (src/parto.ts).
   * Vacío si no es un tacto/preñez "Preñada" o si no se eligieron los meses:
   * en lote no se mira el servicio de cada una, así que sin meses no hay de
   * dónde sacar la fecha — el panel lo avisa antes de guardar.
   */
  partos: FilaAgendaParto[];
}

export interface EntradaMasiva {
  batchId: string;
  campoId: string;
  /** Ya filtrados con `descartesDeEvento`: acá no se descarta a nadie. */
  caballos: Caballo[];
  tipo: TipoEvento;
  fecha: string;
  descripcion: string | null;
  resultado: string | null;
  /** El total de la carga, no el de cada animal. `null` = sin costo. */
  costoTotal: number | null;
  /** Meses de gestación del tacto (los mismos para todo el grupo), o `null`. */
  mesesGestacion?: number | null;
  /** El potrero al que van, en un MOVIMIENTO. */
  potreroDestino?: Pick<Potrero, 'id' | 'nombre'> | null;
  /** Quién los empezó a domar, en un DOMA. */
  domador?: string | null;
}

/** Qué le queda cambiado a un animal después del evento. */
export function derivadosDeEvento(
  tipo: TipoEvento,
  caballo: Caballo,
  resultado: string | null,
  destino: string | null = null,
): ParcheDerivados {
  const enCondicion = efectoEnCondicion(tipo, {
    condicionesActuales: caballo.condiciones,
  });
  const enRepro = efectoEnEstadoReproductivo(tipo, {
    sexo: caballo.sexo,
    estadoActual: caballo.estado_reproductivo,
    resultado,
  });
  const enCategoria = efectoEnCategoria(tipo, {
    categoriaActual: caballo.categoria,
  });
  const enPotrero = efectoDeMovimiento(tipo, {
    potreroActual: caballo.potrero_id,
    destino,
  });

  return {
    ...(enCondicion.cambia ? { condiciones: enCondicion.condiciones } : {}),
    ...(enRepro.cambia ? { estado_reproductivo: enRepro.estado } : {}),
    ...(enCategoria.cambia ? { categoria: enCategoria.categoria } : {}),
    ...(enPotrero.cambia ? { potrero_id: enPotrero.potrero_id, parcela_id: enPotrero.parcela_id } : {}),
  };
}

/**
 * Junta a los animales que terminan con el MISMO parche en un solo UPDATE.
 *
 * Un tacto sobre treinta yeguas es, casi siempre, un único UPDATE: todas
 * quedan preñadas. Con un update por animal serían treinta viajes sobre la
 * señal de un campo, y si el décimo falla queda un tercio de la tropa cambiada
 * sin que nadie sepa cuál — es el mismo motivo por el que `moverAPotrero` es un
 * solo UPDATE.
 *
 * Los que no cambian nada (parche vacío) NO forman grupo: escribirles un UPDATE
 * sin columnas es un viaje al pedo, y es el caso más frecuente (un herrado no
 * deriva nada de nadie).
 *
 * La clave se arma con las claves ORDENADAS: `{condiciones, categoria}` y
 * `{categoria, condiciones}` son el mismo parche, y sin ordenar caerían en dos
 * grupos que hacen exactamente lo mismo.
 */
export function agruparDerivados(
  parches: { id: string; parche: ParcheDerivados }[],
): GrupoDerivados[] {
  const grupos = new Map<string, GrupoDerivados>();

  for (const { id, parche } of parches) {
    const claves = Object.keys(parche).sort();
    if (claves.length === 0) continue;

    const clave = JSON.stringify(claves.map((k) => [
      k, (parche as Record<string, unknown>)[k],
    ]));

    const grupo = grupos.get(clave);
    if (grupo) grupo.ids.push(id);
    else grupos.set(clave, { ids: [id], parche });
  }

  return [...grupos.values()];
}

/**
 * Todo lo que hay que escribir para registrar un evento sobre un grupo.
 *
 * Devuelve el plan y no lo ejecuta: así el hook queda con una sola
 * responsabilidad (mandarlo) y todo lo que se puede equivocar —el reparto del
 * costo, los derivados, la agrupación— se verifica sin levantar la UI ni tocar
 * la base.
 */
export function planearEventoMasivo(e: EntradaMasiva): PlanMasivo {
  const cuotas = repartirCosto(e.costoTotal ?? 0, e.caballos.length);
  const meses = mesesGestacionValidos(e.mesesGestacion);

  const eventos: FilaEvento[] = e.caballos.map((c, i) => ({
    caballo_id: c.id,
    establecimiento_id: e.campoId,
    tipo: e.tipo,
    fecha_evento: e.fecha,
    descripcion: e.descripcion || null,
    resultado: e.resultado || null,
    // 0 se guarda como null, igual que en el camino de a uno: así no dispara un
    // movimiento de caja por $0, que es ruido que después hay que explicar.
    costo: cuotas[i] > 0 ? cuotas[i] : null,
    datos_extra: {
      batch_id: e.batchId,
      batch_total: e.caballos.length,
      previo: previoDe(c),
      ...(meses !== null && dejaPrenada(e.tipo, c.sexo, e.resultado) ? { meses_gestacion: meses } : {}),
      // De dónde salió CADA uno: en un mismo movimiento vienen de potreros distintos.
      ...(e.tipo === 'MOVIMIENTO' && e.potreroDestino
        ? datosExtraMovimiento(c.potrero ?? null, e.potreroDestino)
        : {}),
      ...(e.tipo === 'DOMA' ? datosExtraDoma(e.domador) : {}),
    },
  }));

  // De qué lado de la caja cae lo decide el TIPO, nunca un literal — la misma
  // función que usa el camino de a uno. Hoy ninguna actividad en lote es de
  // ingreso (la venta no se ofrece), y aun así sale de acá: el día que entre
  // otro evento por el que entre plata, no hay nada que corregir.
  // El nombre del animal se toma del MISMO índice que la fila del evento y no
  // del índice de la lista ya filtrada: con el costo repartido, el animal que
  // se lleva el resto puede ser el único con importe y el resto quedar afuera.
  const caja: FilaCaja[] = e.caballos
    .map((c, i) => ({ caballo: c, evento: eventos[i] }))
    .filter(({ evento }) => evento.costo !== null)
    .map(({ caballo, evento }) => ({
      establecimiento_id: e.campoId,
      fecha: e.fecha,
      tipo: tipoMovimientoDeEvento(e.tipo),
      categoria: e.tipo,
      detalle: e.descripcion || LABEL_EVENTO[e.tipo],
      monto: evento.costo as number,
      caballo_id: caballo.id,
      caballo_nombre_en_momento: caballo.nombre,
    }));

  const grupos = agruparDerivados(e.caballos.map((c) => ({
    id: c.id,
    parche: derivadosDeEvento(e.tipo, c, e.resultado, e.potreroDestino?.id ?? null),
  })));

  // El MISMO armador que la ficha: un tacto cargado de a uno y en lote anota
  // el parto el mismo día.
  const partos = e.caballos
    .filter((c) => dejaPrenada(e.tipo, c.sexo, e.resultado))
    .map((c) => filaAgendaParto({
      campoId: e.campoId,
      caballoId: c.id,
      nombre: c.nombre,
      fechaEvento: e.fecha,
      mesesGestacion: meses,
    }))
    .filter((f): f is FilaAgendaParto => f !== null);

  return { batchId: e.batchId, eventos, caja, grupos, partos };
}

// ---------------------------------------------------------------------------
// Cómo se cuenta lo que pasó
// ---------------------------------------------------------------------------

const plural = (n: number, singular: string, plural_: string) =>
  `${n} ${n === 1 ? singular : plural_}`;

/**
 * El aviso de después de guardar: cuántos animales entraron y a cuántos les
 * quedó algo cambiado.
 *
 * Enumera lo que cambió Y lo que no: "a 8 no les cambió nada" es información,
 * no relleno. Sin esa mitad, quien carga un alta médica sobre veinte animales
 * de los que sólo tres estaban enfermos lee "3 animales" y cree que la carga
 * falló para los otros diecisiete.
 */
export function textoResumenMasivo(plan: PlanMasivo): string {
  const total = plan.eventos.length;
  const tocados = plan.grupos.reduce((n, g) => n + g.ids.length, 0);
  const cabecera = `${plural(total, 'animal', 'animales')} con el evento registrado`;

  const destino = plan.eventos[0]?.datos_extra.potrero_destino;
  if (destino) return `${cabecera}. Ahora ${total === 1 ? 'está' : 'están'} en ${destino}.`;

  if (tocados === 0) return `${cabecera}. No cambió el estado de ninguno.`;
  if (tocados === total) return `${cabecera}, y a todos les cambió el estado.`;
  return `${cabecera}. A ${tocados} les cambió el estado y a ${total - tocados}, no.`;
}
