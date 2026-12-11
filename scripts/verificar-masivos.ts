// Ejercita la carga de UN evento sobre MUCHOS animales: qué animales entran,
// cómo se reparte el costo, qué le queda cambiado a cada uno y cuántos UPDATEs
// sale eso. No levanta la UI ni toca Supabase.
//
// Correr:
//   npx esbuild scripts/verificar-masivos.ts --bundle --platform=node \
//     --format=esm --outfile=tmp.mjs && node tmp.mjs
import {
  ACTIVIDADES_MASIVAS,
  TIPOS_MASIVOS,
  agruparDerivados,
  derivadosDeEvento,
  descartesDeEvento,
  esEventoMasivo,
  planearEventoMasivo,
  previoDe,
  repartirCosto,
  textoResumenMasivo,
} from '../src/masivos';
import {
  efectoEnCategoria,
  efectoEnCondicion,
  efectoEnEstadoReproductivo,
} from '../src/types';
import { LABEL_EVENTO } from '../src/formato';
import { filaAgendaParto } from '../src/parto';
import type { Caballo, TipoEvento } from '../src/types';

let fallos = 0;
function chequear(nombre: string, condicion: boolean, extra: unknown = '') {
  if (condicion) {
    console.log(`  ok    ${nombre}`);
  } else {
    fallos++;
    console.log(`  FALLA ${nombre}`, extra);
  }
}

let n = 0;
const caballo = (p: Partial<Caballo> = {}): Caballo => ({
  id: `c${++n}`,
  nombre: p.nombre ?? `Animal ${n}`,
  sexo: 'HEMBRA',
  estado: 'ACTIVO',
  establecimiento_id: 'campo',
  ...p,
});

const CAMPO = 'campo';
const planDe = (
  tipo: TipoEvento,
  caballos: Caballo[],
  extra: {
    resultado?: string | null; costoTotal?: number | null; descripcion?: string | null;
    mesesGestacion?: number | null;
    potreroDestino?: { id: string; nombre: string } | null;
    domador?: string | null;
  } = {},
) => planearEventoMasivo({
  batchId: 'batch-1',
  campoId: CAMPO,
  caballos,
  tipo,
  fecha: '2026-08-27',
  descripcion: extra.descripcion ?? null,
  resultado: extra.resultado ?? null,
  costoTotal: extra.costoTotal ?? null,
  mesesGestacion: extra.mesesGestacion ?? null,
  potreroDestino: extra.potreroDestino ?? null,
  domador: extra.domador ?? null,
});

// ---------------------------------------------------------------------------
console.log('\nCatálogo de actividades');

// Las dos que se decidió NO ofrecer. Si alguien las agrega "para completar el
// catálogo", rompe acá y tiene que leer por qué están afuera.
chequear('la BAJA no se puede cargar en lote', !esEventoMasivo('BAJA'));
chequear('la VENTA no se puede cargar en lote', !esEventoMasivo('VENTA'));
chequear('la vacunación sí', esEventoMasivo('VACUNACION'));
chequear('no hay tipos repetidos',
  new Set(TIPOS_MASIVOS).size === TIPOS_MASIVOS.length);
// Un tipo sin etiqueta se muestra como el enum crudo delante del veterinario.
chequear('todas tienen etiqueta en castellano',
  ACTIVIDADES_MASIVAS.every((a) => !!LABEL_EVENTO[a.tipo]));
// Sin ayuda, la línea de abajo del selector desaparece y todo lo que está
// debajo pega un salto al cambiar de evento.
chequear('todas tienen su línea de ayuda',
  ACTIVIDADES_MASIVAS.every((a) => a.ayuda.length > 0));

// ---------------------------------------------------------------------------
console.log('\nQué animales entran');

const yegua = caballo({ nombre: 'Guapa', sexo: 'HEMBRA' });
const padrillo = caballo({ nombre: 'Trueno', sexo: 'MACHO' });
const mixto = [yegua, padrillo];

const tacto = descartesDeEvento('TACTO', mixto);
chequear('un tacto deja afuera al macho', tacto.validos.length === 1
  && tacto.validos[0].id === yegua.id);
chequear('y lo nombra, no sólo lo cuenta',
  tacto.descartados[0]?.nombre === 'Trueno');
chequear('con el motivo en plural', tacto.motivo === 'no son hembras');

const vacuna = descartesDeEvento('VACUNACION', mixto);
chequear('una vacunación no descarta a nadie',
  vacuna.validos.length === 2 && vacuna.descartados.length === 0);
chequear('y no deja motivo escrito cuando no hay descartes', vacuna.motivo === '');

// El padrillo que sirvió tiene el evento en su historial con todo derecho: lo
// que no le corresponde es el estado reproductivo, y eso ya lo frena la
// función pura.
const servicio = descartesDeEvento('SERVICIO', mixto);
chequear('un servicio NO descarta al padrillo', servicio.validos.length === 2);
chequear('pero al padrillo no le cambia nada',
  Object.keys(derivadosDeEvento('SERVICIO', padrillo, null)).length === 0);
chequear('y a la yegua sí',
  derivadosDeEvento('SERVICIO', yegua, null).estado_reproductivo === 'EN_SERVICIO');

// Sin evento elegido todavía, la lista es la selección entera: el modal se abre
// mostrando a cuántos se les va a cargar, antes de que se elija qué.
chequear('sin tipo elegido no descarta a nadie',
  descartesDeEvento(null, mixto).validos.length === 2);

// ---------------------------------------------------------------------------
console.log('\nReparto del costo');

const suma = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) * 100) / 100;

chequear('lo que se reparte suma el total', suma(repartirCosto(1000, 4)) === 1000);
// El caso que motivó el reparto en centavos: 33,33 × 3 son 99,99 y la caja
// queda un centavo abajo de la factura en cada carga.
chequear('100 entre 3 sigue sumando 100', suma(repartirCosto(100, 3)) === 100);
chequear('y el resto se lo lleva el primero',
  repartirCosto(100, 3)[0] === 33.34 && repartirCosto(100, 3)[2] === 33.33);
chequear('un solo animal se lleva todo', repartirCosto(750, 1)[0] === 750);
chequear('sin costo, todos en cero',
  repartirCosto(0, 3).every((c) => c === 0));
chequear('sin animales no reparte nada', repartirCosto(500, 0).length === 0);

// ---------------------------------------------------------------------------
console.log('\nEl plan: eventos');

const tres = [
  caballo({ nombre: 'Uno' }),
  caballo({ nombre: 'Dos' }),
  caballo({ nombre: 'Tres' }),
];
const planVacuna = planDe('VACUNACION', tres, { costoTotal: 100, descripcion: 'Aftosa' });

chequear('un evento por animal', planVacuna.eventos.length === 3);
chequear('todos con el mismo batch_id',
  planVacuna.eventos.every((e) => e.datos_extra.batch_id === 'batch-1'));
// Sin el total, una carga a la que después le borraron un animal se lee como si
// siempre hubiera sido de los que quedan.
chequear('todos dicen cuántos entraron',
  planVacuna.eventos.every((e) => e.datos_extra.batch_total === 3));
chequear('todos llevan el previo del animal',
  planVacuna.eventos.every((e) => e.datos_extra.previo !== null));
chequear('el costo se reparte en el evento de cada uno',
  suma(planVacuna.eventos.map((e) => e.costo ?? 0)) === 100);

// El previo es lo único que hace posible deshacer, y tiene que decir cómo
// estaba el animal ANTES: si guardara el resultado, no sirve para nada.
const enferma = caballo({ nombre: 'Sana', condiciones: [] });
const planAlta = planDe('ENFERMEDAD', [enferma]);
chequear('el previo guarda el estado de ANTES del evento',
  JSON.stringify(planAlta.eventos[0].datos_extra.previo.condiciones) === '[]');
chequear('y el parche sí trae el de después',
  JSON.stringify(planAlta.grupos[0].parche.condiciones) === '["ENFERMO"]');
// `undefined` desaparece al serializar a JSON: una clave ausente y una en null
// significan cosas distintas para el que después tenga que revertir.
chequear('el previo no tiene ningún undefined adentro',
  Object.values(previoDe(caballo({}))).every((v) => v !== undefined));

// ---------------------------------------------------------------------------
console.log('\nEl plan: caja');

chequear('un movimiento por animal con importe', planVacuna.caja.length === 3);
chequear('todos son egresos', planVacuna.caja.every((m) => m.tipo === 'EGRESO'));
chequear('cada movimiento lleva el nombre del animal que le toca',
  planVacuna.caja.map((m) => m.caballo_nombre_en_momento).join(',') === 'Uno,Dos,Tres');
chequear('y su id, que es lo que lo distingue de uno cargado a mano',
  planVacuna.caja.every((m) => !!m.caballo_id));

// Un egreso de $0 en el libro es ruido que después hay que explicar.
const planSinCosto = planDe('VACUNACION', tres);
chequear('sin costo no se escribe nada en caja', planSinCosto.caja.length === 0);
chequear('y el evento va con el costo en null',
  planSinCosto.eventos.every((e) => e.costo === null));

// El caso que rompía cuando la caja se armaba filtrando y mapeando con el mismo
// índice: con el resto en el primero, el nombre se corría de animal.
const planUnPeso = planDe('VACUNACION', tres, { costoTotal: 0.01 });
chequear('con un solo centavo, el movimiento es del PRIMER animal',
  planUnPeso.caja.length === 1
  && planUnPeso.caja[0].caballo_nombre_en_momento === 'Uno');

// ---------------------------------------------------------------------------
console.log('\nEl plan: derivados agrupados');

const treintaYeguas = Array.from({ length: 30 }, () => caballo({ sexo: 'HEMBRA' }));
const planTacto = planDe('TACTO', treintaYeguas, { resultado: 'Preñada' });
chequear('treinta yeguas preñadas son UN solo UPDATE', planTacto.grupos.length === 1);
chequear('con los treinta ids adentro', planTacto.grupos[0].ids.length === 30);

// Lo más frecuente: un evento que no deriva nada. Sin este corte, cada carga
// mandaría un UPDATE sin columnas.
chequear('un herrado no genera ningún UPDATE',
  planDe('HERRADO', treintaYeguas).grupos.length === 0);

// Un tacto sin resultado cargado no autoriza a afirmar nada.
chequear('un tacto sin resultado tampoco',
  planDe('TACTO', treintaYeguas).grupos.length === 0);

// Un alta médica sobre un grupo mixto: los sanos no entran en ningún UPDATE.
const grupoMixto = [
  caballo({ condiciones: ['ENFERMO'] }),
  caballo({ condiciones: ['ENFERMO', 'LESIONADO'] }),
  caballo({ condiciones: [] }),
];
const planAltaMixta = planDe('ALTA_MEDICA', grupoMixto);
chequear('un alta médica sobre un grupo mixto agrupa por lo que queda',
  planAltaMixta.grupos.length === 1);
chequear('y el sano queda afuera del UPDATE',
  planAltaMixta.grupos[0].ids.length === 2);
chequear('pero el evento se le registra igual a los tres',
  planAltaMixta.eventos.length === 3);

// Dos parches con las mismas claves en distinto orden son el MISMO parche: sin
// ordenar caerían en dos grupos que hacen exactamente lo mismo.
const grupos = agruparDerivados([
  { id: 'a', parche: { condiciones: ['ENFERMO'], categoria: 'RECRIA' } },
  { id: 'b', parche: { categoria: 'RECRIA', condiciones: ['ENFERMO'] } },
]);
chequear('el orden de las claves del parche no parte el grupo en dos',
  grupos.length === 1 && grupos[0].ids.length === 2);

// ---------------------------------------------------------------------------
console.log('\nMismo resultado que cargarlo de a uno');

/*
  La regla no se copia: sale de las mismas tres funciones puras que usa la
  ficha. Este bloque es lo que lo garantiza — el día que alguien meta un `if`
  adentro de masivos.ts, las dos formas de cargar el mismo evento empiezan a
  divergir y rompe acá.
*/
const casos: { tipo: TipoEvento; animal: Caballo; resultado: string | null }[] = [
  { tipo: 'ENFERMEDAD', animal: caballo({ condiciones: ['LESIONADO'] }), resultado: null },
  { tipo: 'ALTA_MEDICA', animal: caballo({ condiciones: ['ENFERMO'], estado_reproductivo: 'PREÑADA' }), resultado: null },
  { tipo: 'PARTO', animal: caballo({ sexo: 'HEMBRA', estado_reproductivo: 'PREÑADA' }), resultado: null },
  { tipo: 'DESTETE', animal: caballo({ categoria: 'AL_PIE' }), resultado: null },
  { tipo: 'TACTO', animal: caballo({ sexo: 'HEMBRA' }), resultado: 'Vacía' },
  { tipo: 'HERRADO', animal: caballo({ condiciones: ['ENFERMO'] }), resultado: null },
];

for (const c of casos) {
  const enCondicion = efectoEnCondicion(c.tipo, { condicionesActuales: c.animal.condiciones });
  const enRepro = efectoEnEstadoReproductivo(c.tipo, {
    sexo: c.animal.sexo,
    estadoActual: c.animal.estado_reproductivo,
    resultado: c.resultado,
  });
  const enCategoria = efectoEnCategoria(c.tipo, { categoriaActual: c.animal.categoria });
  const comoLaFicha = {
    ...(enCondicion.cambia ? { condiciones: enCondicion.condiciones } : {}),
    ...(enRepro.cambia ? { estado_reproductivo: enRepro.estado } : {}),
    ...(enCategoria.cambia ? { categoria: enCategoria.categoria } : {}),
  };
  chequear(`${c.tipo} deja lo mismo que desde la ficha`,
    JSON.stringify(derivadosDeEvento(c.tipo, c.animal, c.resultado))
    === JSON.stringify(comoLaFicha));
}

// El caso borde que la 016 separó en dos columnas: el alta médica cura y NO
// toca la preñez, tampoco en lote.
const preñadaEnferma = caballo({
  sexo: 'HEMBRA', condiciones: ['ENFERMO'], estado_reproductivo: 'PREÑADA',
});
const parcheAlta = derivadosDeEvento('ALTA_MEDICA', preñadaEnferma, null);
chequear('un alta médica en lote no le saca la preñez a nadie',
  parcheAlta.estado_reproductivo === undefined
  && JSON.stringify(parcheAlta.condiciones) === '[]');
// Y el que no cura, no cura: registrar el tratamiento del grupo no lo da de alta.
chequear('un tratamiento en lote no cura a nadie',
  planDe('TRATAMIENTO', [preñadaEnferma]).grupos.length === 0);

// ---------------------------------------------------------------------------
console.log('\nEl aviso de después de guardar');

// "A 8 no les cambió nada" es información, no relleno: sin esa mitad, quien
// carga un alta médica sobre veinte de los que sólo tres estaban enfermos lee
// "3 animales" y cree que la carga falló para los otros diecisiete.
chequear('dice a cuántos NO les cambió nada',
  textoResumenMasivo(planAltaMixta).includes('A 2 les cambió el estado y a 1, no.'));
chequear('cuando no cambia nadie lo dice entero',
  textoResumenMasivo(planDe('HERRADO', tres))
  === '3 animales con el evento registrado. No cambió el estado de ninguno.');
chequear('y cuando cambian todos, también',
  textoResumenMasivo(planTacto).endsWith('y a todos les cambió el estado.'));
chequear('un animal solo va en singular',
  textoResumenMasivo(planDe('HERRADO', [yegua])).startsWith('1 animal con'));

// ---------------------------------------------------------------------------
console.log('\nParto estimado en lote (src/parto.ts)');
{
  const otra = caballo({ nombre: 'Gitana', sexo: 'HEMBRA' });
  const conMeses = planDe('TACTO', [yegua, otra, padrillo], { resultado: 'Preñada', mesesGestacion: 2 });
  chequear('un parto por yegua que queda preñada, ninguno para el padrillo',
    conMeses.partos.map((p) => p.titulo).join('|') === 'Parto: Guapa|Parto: Gitana', conMeses.partos);
  // El MISMO armador que la ficha: misma fecha que filaAgendaParto.
  const deLaFicha = filaAgendaParto({
    campoId: CAMPO, caballoId: yegua.id, nombre: yegua.nombre, fechaEvento: '2026-08-27', mesesGestacion: 2,
  });
  chequear('la fecha es la misma que cargándolo de a uno',
    conMeses.partos[0].fecha_programada === deLaFicha?.fecha_programada);
  chequear('los meses quedan en el evento de cada yegua',
    conMeses.eventos[0].datos_extra.meses_gestacion === 2);
  chequear('…y no en el del padrillo', conMeses.eventos[2].datos_extra.meses_gestacion === undefined);
  chequear('sin meses no se anota ninguno (en lote no se mira el servicio)',
    planDe('TACTO', [yegua], { resultado: 'Preñada' }).partos.length === 0);
  chequear('un tacto vacía no anota parto',
    planDe('TACTO', [yegua], { resultado: 'Vacía', mesesGestacion: 2 }).partos.length === 0);
  chequear('una vacunación no anota parto',
    planDe('VACUNACION', [yegua], { mesesGestacion: 2 }).partos.length === 0);
}

// ---------------------------------------------------------------------------
console.log('\nMovimiento de potrero y domador en lote (src/datosEvento.ts)');
{
  const NORTE = { id: 'p-norte', nombre: 'Norte' };
  const AGUADA = { id: 'p-aguada', nombre: 'La Aguada' };
  const enNorte = caballo({ nombre: 'Lucero', potrero_id: 'p-norte', potrero: NORTE, parcela_id: 'par-1' });
  const suelto = caballo({ nombre: 'Pampa', potrero_id: null, potrero: null });
  const yaEnAguada = caballo({ nombre: 'Tormenta', potrero_id: 'p-aguada', potrero: AGUADA });

  chequear('el movimiento se puede cargar en lote', esEventoMasivo('MOVIMIENTO'));
  const d = descartesDeEvento('MOVIMIENTO', [enNorte, suelto, yaEnAguada], 'p-aguada');
  chequear('los que ya están en el destino quedan afuera, con el motivo',
    d.descartados.map((c) => c.nombre).join() === 'Tormenta' && d.motivo === 'ya están en ese potrero'
    && d.validos.length === 2, d);
  chequear('sin destino elegido todavía no se descarta a nadie',
    descartesDeEvento('MOVIMIENTO', [enNorte, yaEnAguada]).descartados.length === 0);

  const plan = planDe('MOVIMIENTO', [enNorte, suelto], { potreroDestino: AGUADA });
  chequear('cada uno guarda SU origen',
    plan.eventos[0].datos_extra.potrero_origen === 'Norte'
    && plan.eventos[1].datos_extra.potrero_origen === null, plan.eventos.map((e) => e.datos_extra));
  chequear('…y el mismo destino', plan.eventos.every((e) => e.datos_extra.potrero_destino === 'La Aguada'));
  // Los dos terminan con el mismo parche (aunque vengan de lugares distintos): un UPDATE.
  chequear('todos se mueven en UN solo UPDATE, con la parcela limpia',
    plan.grupos.length === 1 && plan.grupos[0].ids.length === 2
    && plan.grupos[0].parche.potrero_id === 'p-aguada' && plan.grupos[0].parche.parcela_id === null,
    plan.grupos);
  chequear('el aviso dice dónde quedaron',
    textoResumenMasivo(plan) === '2 animales con el evento registrado. Ahora están en La Aguada.',
    textoResumenMasivo(plan));
  chequear('un herrado no mueve a nadie aunque llegue un destino',
    planDe('HERRADO', [enNorte], { potreroDestino: AGUADA }).grupos.length === 0);

  const doma = planDe('DOMA', [enNorte], { domador: ' Juan Pérez ' });
  chequear('la doma guarda el domador', doma.eventos[0].datos_extra.domador === 'Juan Pérez');
  chequear('sin domador no se guarda la clave',
    planDe('DOMA', [enNorte]).eventos[0].datos_extra.domador === undefined);
  chequear('el domador sólo viaja en la doma',
    planDe('HERRADO', [enNorte], { domador: 'Juan' }).eventos[0].datos_extra.domador === undefined);
}

console.log(fallos === 0 ? '\nTodo OK\n' : `\n${fallos} fallas\n`);
process.exit(fallos === 0 ? 0 : 1);
