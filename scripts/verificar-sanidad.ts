// Ejercita la lógica pura de src/sanidad.ts sobre datos ficticios.
// No levanta la UI ni toca Supabase.
import dayjs from 'dayjs';
import {
  PLAZOS_SANIDAD,
  animalesSinRegistro,
  calcularSanidad,
  soloVencidas,
  textoAtraso,
} from '../src/sanidad';

const haceDias = (n: number) => dayjs().subtract(n, 'day').format('YYYY-MM-DD');

let fallos = 0;
function chequear(nombre: string, condicion: boolean, extra = '') {
  if (condicion) {
    console.log(`  ok   ${nombre}`);
  } else {
    fallos++;
    console.log(`  FALLA ${nombre} ${extra}`);
  }
}

const caballos = [
  { id: 'c1', nombre: 'Tormenta' },   // vacuna vieja + desparasitación al día
  { id: 'c2', nombre: 'Luna' },       // todo al día
  { id: 'c3', nombre: 'Relámpago' },  // sin ningún registro
  { id: 'c4', nombre: 'Bruja' },      // sólo vacunación, al día
  { id: 'c5', nombre: 'Zaino' },      // bordes exactos del plazo
];

const eventos = [
  // c1: la vacuna más reciente es la de hace 400 días, aunque venga desordenada
  { caballo_id: 'c1', tipo: 'VACUNACION' as const, fecha_evento: haceDias(400) },
  { caballo_id: 'c1', tipo: 'VACUNACION' as const, fecha_evento: haceDias(900) },
  { caballo_id: 'c1', tipo: 'DESPARASITACION' as const, fecha_evento: haceDias(30) },

  { caballo_id: 'c2', tipo: 'VACUNACION' as const, fecha_evento: haceDias(100) },
  { caballo_id: 'c2', tipo: 'DESPARASITACION' as const, fecha_evento: haceDias(10) },

  { caballo_id: 'c4', tipo: 'VACUNACION' as const, fecha_evento: haceDias(5) },

  // c5: justo en el plazo (no vencida) y justo pasado (vencida)
  { caballo_id: 'c5', tipo: 'DESPARASITACION' as const, fecha_evento: haceDias(PLAZOS_SANIDAD.DESPARASITACION) },
  { caballo_id: 'c5', tipo: 'VACUNACION' as const, fecha_evento: haceDias(PLAZOS_SANIDAD.VACUNACION + 1) },

  // Ruido que tiene que ignorarse
  { caballo_id: null, tipo: 'VACUNACION' as const, fecha_evento: haceDias(3) },
];

const estados = calcularSanidad(caballos, eventos);
const buscar = (id: string, tipo: 'VACUNACION' | 'DESPARASITACION') =>
  estados.find((e) => e.caballoId === id && e.tipo === tipo)!;

console.log('\ncalcularSanidad');
chequear('devuelve una fila por animal y práctica', estados.length === caballos.length * 2,
  `(${estados.length})`);
chequear('toma el evento MÁS RECIENTE, no el primero de la lista',
  buscar('c1', 'VACUNACION').diasDesde === 400,
  `(${buscar('c1', 'VACUNACION').diasDesde})`);
chequear('vacunación de hace 400 días está vencida', buscar('c1', 'VACUNACION').vencida);
chequear('desparasitación de hace 30 días NO está vencida', !buscar('c1', 'DESPARASITACION').vencida);
chequear('animal al día no aparece vencido en nada',
  !buscar('c2', 'VACUNACION').vencida && !buscar('c2', 'DESPARASITACION').vencida);

console.log('\nsin registro ≠ vencida');
chequear('animal sin ningún evento queda sinRegistro', buscar('c3', 'VACUNACION').sinRegistro);
chequear('animal sin ningún evento NO queda vencida', !buscar('c3', 'VACUNACION').vencida);
chequear('sin registro deja diasDesde en null', buscar('c3', 'DESPARASITACION').diasDesde === null);
chequear('evento con caballo_id null se ignora', buscar('c3', 'VACUNACION').ultimaFecha === null);

console.log('\nbordes exactos del plazo');
chequear('justo en el plazo NO vence', !buscar('c5', 'DESPARASITACION').vencida,
  `(${buscar('c5', 'DESPARASITACION').diasDesde} días)`);
chequear('un día pasado el plazo SÍ vence', buscar('c5', 'VACUNACION').vencida,
  `(${buscar('c5', 'VACUNACION').diasDesde} días)`);

console.log('\nsoloVencidas');
const vencidas = soloVencidas(estados);
chequear('devuelve exactamente las vencidas', vencidas.length === 2,
  `(${vencidas.map((v) => `${v.caballoNombre}/${v.tipo}`).join(', ')})`);
chequear('ordena de más atrasado a menos',
  (vencidas[0].diasDesde ?? 0) >= (vencidas[1].diasDesde ?? 0));

console.log('\nanimalesSinRegistro');
chequear('cuenta sólo a quien no tiene NINGUNA de las dos prácticas',
  animalesSinRegistro(estados) === 1, `(${animalesSinRegistro(estados)})`);
chequear('un animal con una sola práctica cargada no cuenta como sin registro',
  !(buscar('c4', 'VACUNACION').sinRegistro));

console.log('\ncaso campo nuevo (nadie cargó nada)');
const nuevos = calcularSanidad(caballos, []);
chequear('ningún vencido cuando no hay historial', soloVencidas(nuevos).length === 0);
chequear('todos cuentan como sin registro', animalesSinRegistro(nuevos) === caballos.length);

console.log('\ntextoAtraso');
chequear('días para atrasos cortos', textoAtraso(45) === 'hace 45 días', `(${textoAtraso(45)})`);
chequear('meses para atrasos medios', textoAtraso(400) === 'hace 13 meses', `(${textoAtraso(400)})`);
chequear('años para atrasos largos', textoAtraso(1100) === 'hace 3 años', `(${textoAtraso(1100)})`);

console.log(fallos === 0 ? '\nTodo OK\n' : `\n${fallos} fallas\n`);
process.exit(fallos === 0 ? 0 : 1);
