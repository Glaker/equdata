// Ejercita los LOTES: qué animales tiene cada uno, cómo se describe en una
// línea y cuándo un nombre está repetido. No levanta la UI ni toca Supabase.
//
// Correr:
//   npx esbuild scripts/verificar-lotes.ts --bundle --platform=node \
//     --format=esm --outfile=tmp.mjs && node tmp.mjs
import {
  SIN_LOTE,
  caballosDeLote,
  caballosSinLote,
  erroresLote,
  opcionesDeLote,
  ordenarLotes,
  potrerosDelLote,
  resumenDeLote,
  textoResumenLote,
  ubicacionDeLote,
  ultimoEventoDeLote,
  diasEntreFechas,
  ordenarPorActividad,
} from '../src/lotes';
import type { Caballo, Lote } from '../src/types';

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

const lote = (id: string, nombre: string): Lote => ({
  id, nombre, establecimiento_id: 'campo',
});

const POTRANCAS = lote('l1', 'Potrancas 2026');
const DOMA = lote('l2', 'Entran a doma');

// ---------------------------------------------------------------------------
console.log('\nQuién está en el lote');

const plantel = [
  caballo({ nombre: 'Uno', lote_id: 'l1', potrero_id: 'p1' }),
  caballo({ nombre: 'Dos', lote_id: 'l1', potrero_id: 'p2' }),
  // Un vendido que quedó apuntando al lote: infla el conteo con el que se
  // decide si el grupo está completo antes de llevarlo a Masivos.
  caballo({ nombre: 'Vendido', lote_id: 'l1', potrero_id: 'p1', estado: 'VENDIDO' }),
  caballo({ nombre: 'Suelto', potrero_id: 'p1' }),
  caballo({ nombre: 'Baja sin lote', estado: 'ELIMINADO' }),
];

chequear('trae sólo los del lote', caballosDeLote(plantel, 'l1').length === 2);
chequear('y ninguno dado de baja',
  caballosDeLote(plantel, 'l1').every((c) => c.estado === 'ACTIVO'));
chequear('un lote sin nadie da vacío', caballosDeLote(plantel, 'l2').length === 0);
// Es la lista que se ofrece para AGREGAR: un animal de otro lote no puede
// aparecer ahí, o se lo robaría sin decirlo.
chequear('los sin lote no incluyen a los de otro lote',
  caballosSinLote(plantel).length === 1
  && caballosSinLote(plantel)[0].nombre === 'Suelto');

// ---------------------------------------------------------------------------
console.log('\nUn lote NO es un potrero');

// Es el dato que hace visible la diferencia: sin él, la lista de lotes se lee
// igual que la de potreros y nadie entiende para qué están las dos.
chequear('cuenta en cuántos potreros está repartido',
  potrerosDelLote(caballosDeLote(plantel, 'l1')).length === 2);
// "Sin potrero" no es un lugar: contarlo como uno más diría que el lote está
// repartido en un potrero que no existe.
chequear('un animal sin potrero no cuenta como un potrero más',
  potrerosDelLote([caballo({}), caballo({ potrero_id: 'p1' })]).length === 1);

const r = resumenDeLote(plantel, 'l1');
chequear('el resumen cuenta activos, no todos', r.total === 2);
chequear('y dice cuántos no tienen potrero', r.sinPotrero === 0);

// ---------------------------------------------------------------------------
console.log('\nCómo se dice en una línea');

// "Sin animales" y "0 animales" se dicen distinto, misma regla que "Sin
// registro" vs "0 días" en el potrero: un cero suelto se lee como un error.
chequear('un lote recién creado no dice "0 animales"',
  textoResumenLote({ total: 0, potreros: 0, sinPotrero: 0 }) === 'Todavía sin animales');
chequear('uno solo va en singular',
  textoResumenLote({ total: 1, potreros: 1, sinPotrero: 0 }) === '1 animal · en 1 potrero');
chequear('repartido lo dice',
  textoResumenLote(r) === '2 animales · repartidos en 2 potreros');
chequear('sin potrero cargado lo dice aparte',
  textoResumenLote({ total: 3, potreros: 0, sinPotrero: 3 }) === '3 animales · sin potrero');
// Dos en un potrero y uno sin potrero NO es "en 1 potrero": esconde que hay
// uno del que no se sabe dónde está.
chequear('uno sin potrero se dice aparte y con la gramática bien',
  textoResumenLote({ total: 3, potreros: 1, sinPotrero: 1 })
  === '3 animales · en 1 potrero y 1 sin potrero');
chequear('y con varios potreros también',
  textoResumenLote({ total: 5, potreros: 2, sinPotrero: 1 })
  === '5 animales · repartidos en 2 potreros y 1 sin potrero');

// ---------------------------------------------------------------------------
console.log('\nNombres repetidos');

const lotes = [POTRANCAS, DOMA];
chequear('un nombre nuevo no da error',
  Object.keys(erroresLote('Padrillos', lotes)).length === 0);
// La comparación va normalizada, igual que los duplicados de caballo y el
// buscador: con strings crudos, "potrancas " entraba como un lote distinto.
chequear('el mismo nombre con otra caja se detecta',
  !!erroresLote('potrancas 2026', lotes).nombre);
chequear('y con espacios de sobra también',
  !!erroresLote('  Potrancas 2026  ', lotes).nombre);
// Sin esto, guardar un lote sin cambiarle el nombre chocaría consigo mismo.
chequear('editando, un lote no choca consigo mismo',
  Object.keys(erroresLote('Potrancas 2026', lotes, 'l1')).length === 0);
chequear('pero sí con otro', !!erroresLote('Entran a doma', lotes, 'l1').nombre);
// Un nombre vacío es problema del esquema Zod, no de acá: dos errores sobre el
// mismo campo se pisan y el usuario ve el menos útil.
chequear('el nombre vacío no lo reporta esta función',
  Object.keys(erroresLote('   ', lotes)).length === 0);

// ---------------------------------------------------------------------------
console.log('\nOrden y opciones');

const desordenados = [lote('l3', 'Zaino'), lote('l4', 'Álamo'), POTRANCAS];
chequear('se ordenan por nombre, con las tildes en su lugar',
  ordenarLotes(desordenados).map((l) => l.nombre).join(',') === 'Álamo,Potrancas 2026,Zaino');
chequear('las opciones salen ordenadas',
  opcionesDeLote(desordenados)[0].label === 'Álamo');
// Un `Select` de Mantine no puede tener una opción con value vacío: se
// confunde con "no elegiste nada", y sacar del lote es una acción real.
chequear('el centinela de "sin lote" no es la cadena vacía', SIN_LOTE !== '');

// ---------------------------------------------------------------------------
console.log('\nTarjeta del lote');

const enNorte = (p: Partial<Caballo> = {}) => caballo({
  potrero_id: 'pN', potrero: { id: 'pN', nombre: 'Norte' } as Caballo['potrero'], ...p,
});
const enSur = (p: Partial<Caballo> = {}) => caballo({
  potrero_id: 'pS', potrero: { id: 'pS', nombre: 'Sur' } as Caballo['potrero'], ...p,
});
chequear('un solo potrero: su nombre', ubicacionDeLote([enNorte(), enNorte()]) === 'Norte');
chequear('varios: el que tiene más, "y otros"',
  ubicacionDeLote([enSur(), enNorte(), enNorte()]) === 'Norte y otros');
chequear('empate: decide el nombre, no el orden de llegada',
  ubicacionDeLote([enSur(), enNorte()]) === ubicacionDeLote([enNorte(), enSur()]));
// "Sin potrero" no es un lugar: no se inventa uno.
chequear('ninguno con potrero: null', ubicacionDeLote([caballo(), caballo()]) === null);
chequear('los sin potrero no cuentan como un lugar más',
  ubicacionDeLote([enNorte(), caballo(), caballo()]) === 'Norte');

const a1 = caballo(); const a2 = caballo(); const ajeno = caballo();
const evs = [
  { caballoId: a1.id, fecha: '2026-09-01', etiqueta: 'VACUNACION' },
  { caballoId: a2.id, fecha: '2026-09-12T10:00:00', etiqueta: 'HERRADO' },
  { caballoId: ajeno.id, fecha: '2026-11-01', etiqueta: 'PARTO' },
  { caballoId: null, fecha: '2026-11-20', etiqueta: 'ALTA' },
];
const ult = ultimoEventoDeLote([a1, a2], evs);
chequear('el último de CUALQUIERA de sus animales',
  ult?.fecha === '2026-09-12' && ult.etiqueta === 'HERRADO', ult);
chequear('no cuenta eventos de animales de afuera ni sueltos',
  ultimoEventoDeLote([a1], evs)?.fecha === '2026-09-01');
// Sin eventos NO es "hace 0 días".
chequear('sin eventos: null', ultimoEventoDeLote([caballo()], evs) === null);

chequear('días entre fechas', diasEntreFechas('2026-09-12', '2026-09-14') === 2);
chequear('cruzando un cambio de mes', diasEntreFechas('2026-08-31', '2026-09-01') === 1);

const porActividad = [
  { nombre: 'Viejo', ultimaFecha: '2026-01-01' },
  { nombre: 'Nunca', ultimaFecha: null },
  { nombre: 'Nuevo', ultimaFecha: '2026-11-01' },
];
chequear('más reciente primero',
  ordenarPorActividad(porActividad, 'RECIENTE').map((l) => l.nombre).join() === 'Nuevo,Viejo,Nunca');
// El que nunca tuvo un evento es el MÁS VIEJO, no el más nuevo.
chequear('el que nunca tuvo eventos queda primero en "menos reciente"',
  ordenarPorActividad(porActividad, 'VIEJO')[0].nombre === 'Nunca');

console.log(fallos === 0 ? '\nTodo OK\n' : `\n${fallos} fallas\n`);
process.exit(fallos === 0 ? 0 : 1);
