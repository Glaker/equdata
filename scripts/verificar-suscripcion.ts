// Ejercita la lógica pura de src/suscripcion.ts sobre fechas ficticias.
// No levanta la UI ni toca Supabase.
//
// El caso que más importa acá es el BORDE del día de vencimiento: quien pagó
// hasta el 30 tiene que poder trabajar el 30. Un error de un día en esa
// comparación se traduce en un campo bloqueado 24 horas antes de tiempo, y es el
// tipo de bug que sólo aparece en producción el día exacto.
import {
  DIAS_AVISO_VENCIMIENTO,
  colorUrgenciaSuscripcion,
  diasHastaVencimiento,
  estaVencida,
  formatoFecha,
  mensajePedidoPlan,
  planAlcanza,
  planQueAlcanza,
  textoLimitesPlan,
  textoVencimiento,
  tituloDePlan,
  urgenciaSuscripcion,
  usoDelPlan,
} from '../src/suscripcion';
import type { Plan } from '../src/types';

let fallos = 0;
function chequear(nombre: string, condicion: boolean, extra = '') {
  if (condicion) {
    console.log(`  ok   ${nombre}`);
  } else {
    fallos++;
    console.log(`  FALLA ${nombre} ${extra}`);
  }
}

// Fecha fija: el script no puede depender de qué día se corre.
const HOY = '2026-08-14';

console.log('diasHastaVencimiento');
chequear('vence hoy → 0', diasHastaVencimiento('2026-08-14', HOY) === 0);
chequear('vence mañana → 1', diasHastaVencimiento('2026-08-15', HOY) === 1);
chequear('venció ayer → -1', diasHastaVencimiento('2026-08-13', HOY) === -1);
chequear('sin fecha → null', diasHastaVencimiento(null, HOY) === null);
chequear('undefined → null', diasHastaVencimiento(undefined, HOY) === null);
chequear('string vacío → null', diasHastaVencimiento('', HOY) === null);
chequear('cruza de mes', diasHastaVencimiento('2026-09-01', HOY) === 18,
  `(${diasHastaVencimiento('2026-09-01', HOY)})`);
chequear('cruza de año', diasHastaVencimiento('2027-01-01', HOY) === 140,
  `(${diasHastaVencimiento('2027-01-01', HOY)})`);

console.log('\nestaVencida — el borde del día del vencimiento');
chequear('el DÍA del vencimiento todavía NO está vencida',
  estaVencida('2026-08-14', HOY) === false);
chequear('el día siguiente sí está vencida',
  estaVencida('2026-08-13', HOY) === true);
chequear('el día anterior al vencimiento no está vencida',
  estaVencida('2026-08-15', HOY) === false);
chequear('sin fecha nunca está vencida', estaVencida(null, HOY) === false);

// Espejo de la función SQL `suscripcion_estado_derivado(date)` de la migración
// 007. Si estas tres dejan de coincidir, la app y la base discrepan sobre quién
// puede entrar — y la que manda visualmente es ésta.
console.log('\nespejo de suscripcion_estado_derivado (SQL)');
const estadoSQL = (f: string | null) => (estaVencida(f, HOY) ? 'VENCIDO' : 'ACTIVO');
chequear('vence hoy → ACTIVO', estadoSQL('2026-08-14') === 'ACTIVO');
chequear('venció ayer → VENCIDO', estadoSQL('2026-08-13') === 'VENCIDO');
chequear('sin fecha → ACTIVO', estadoSQL(null) === 'ACTIVO');

console.log('\nurgenciaSuscripcion');
chequear('vencida', urgenciaSuscripcion('2026-08-01', HOY) === 'vencida');
chequear('vence hoy → porVencer (no vencida)',
  urgenciaSuscripcion('2026-08-14', HOY) === 'porVencer');
chequear('justo en la ventana de aviso → porVencer',
  urgenciaSuscripcion('2026-08-21', HOY) === 'porVencer');
chequear('un día después de la ventana → vigente',
  urgenciaSuscripcion('2026-08-22', HOY) === 'vigente');
chequear('sin fecha → sinVencimiento',
  urgenciaSuscripcion(null, HOY) === 'sinVencimiento');
chequear('la ventana usa la constante y no un 7 suelto',
  urgenciaSuscripcion(
    `2026-08-${14 + DIAS_AVISO_VENCIMIENTO}`, HOY,
  ) === 'porVencer');

console.log('\ncolorUrgenciaSuscripcion');
chequear('hay un color para las cuatro urgencias',
  Object.keys(colorUrgenciaSuscripcion).length === 4);
chequear('vencida en rojo', colorUrgenciaSuscripcion.vencida === 'red');
chequear('por vencer en naranja', colorUrgenciaSuscripcion.porVencer === 'orange');
chequear('vigente en verde', colorUrgenciaSuscripcion.vigente === 'verde');

console.log('\ntextoVencimiento');
chequear('hoy', textoVencimiento('2026-08-14', HOY) === 'Vence hoy',
  `(${textoVencimiento('2026-08-14', HOY)})`);
chequear('mañana en singular', textoVencimiento('2026-08-15', HOY) === 'Vence mañana');
chequear('varios días', textoVencimiento('2026-08-20', HOY) === 'Vence en 6 días',
  `(${textoVencimiento('2026-08-20', HOY)})`);
chequear('ayer en singular', textoVencimiento('2026-08-13', HOY) === 'Venció ayer');
chequear('hace varios días',
  textoVencimiento('2026-08-04', HOY) === 'Venció hace 10 días',
  `(${textoVencimiento('2026-08-04', HOY)})`);
chequear('sin fecha', textoVencimiento(null, HOY) === 'Sin vencimiento');

console.log('\nformatoFecha — no correr el día por timezone');
chequear('DD/MM/AAAA', formatoFecha('2026-08-14') === '14/08/2026',
  `(${formatoFecha('2026-08-14')})`);
chequear('el primero de enero NO se corre al 31/12 del año anterior',
  formatoFecha('2027-01-01') === '01/01/2027', `(${formatoFecha('2027-01-01')})`);
chequear('sin fecha muestra guion', formatoFecha(null) === '—');
chequear('basura no rompe', formatoFecha('cualquiera') === '—');

console.log('\nusoDelPlan');
chequear('mitad del cupo', usoDelPlan(10, 20).porcentaje === 50);
chequear('mitad del cupo no está al límite', usoDelPlan(10, 20).alLimite === false);
chequear('justo en el límite', usoDelPlan(20, 20).alLimite === true);
chequear('uno antes del límite no está al límite', usoDelPlan(19, 20).alLimite === false);
chequear('campo vacío', usoDelPlan(0, 20).porcentaje === 0);
chequear('pasado del límite se recorta a 100',
  usoDelPlan(23, 20).porcentaje === 100, `(${usoDelPlan(23, 20).porcentaje})`);
chequear('pasado del límite conserva el número real para el texto',
  usoDelPlan(23, 20).actual === 23 && usoDelPlan(23, 20).limite === 20);
chequear('límite en cero no devuelve NaN',
  Number.isFinite(usoDelPlan(5, 0).porcentaje) && usoDelPlan(5, 0).porcentaje === 100);
chequear('límite negativo tampoco', usoDelPlan(5, -1).alLimite === true);

// El catálogo tal cual quedó cargado en la migración 022. Va DESORDENADO a
// propósito: el orden lo decide la columna `orden`, no cómo llega la lista.
const plan = (nombre: string, titulo: string, precio: number, cab: number, campos: number, orden: number): Plan => ({
  nombre, titulo, precio_mensual: precio, limite_caballos: cab,
  limite_establecimientos: campos, color: 'petroleo', orden,
});
const BASICO = plan('BASICO', 'Básico', 60000, 50, 1, 1);
const PRO = plan('PRO', 'Pro', 80000, 100, 3, 2);
const PROFESIONAL = plan('PROFESIONAL', 'Profesional', 150000, 300, 7, 3);
const CATALOGO = [PROFESIONAL, BASICO, PRO];

console.log('\ncatálogo de planes');
chequear('límites con un establecimiento en singular',
  textoLimitesPlan(BASICO) === 'Hasta 50 animales · 1 establecimiento', `(${textoLimitesPlan(BASICO)})`);
chequear('límites con varios en plural',
  textoLimitesPlan(PRO) === 'Hasta 100 animales · 3 establecimientos', `(${textoLimitesPlan(PRO)})`);
chequear('justo en el límite de animales todavía alcanza', planAlcanza(BASICO, 50, 1) === true);
chequear('uno más ya no alcanza', planAlcanza(BASICO, 51, 1) === false);
chequear('sobran animales pero faltan campos: no alcanza', planAlcanza(BASICO, 10, 2) === false);
chequear('cuenta vacía → el más chico, aunque la lista venga desordenada',
  planQueAlcanza(CATALOGO, 0, 0)?.nombre === 'BASICO');
chequear('60 animales en un campo → Pro', planQueAlcanza(CATALOGO, 60, 1)?.nombre === 'PRO');
chequear('pocos animales pero 4 campos → Profesional',
  planQueAlcanza(CATALOGO, 20, 4)?.nombre === 'PROFESIONAL');
chequear('más de 300 animales → ninguno, no el más grande',
  planQueAlcanza(CATALOGO, 301, 1) === null);
chequear('catálogo vacío → ninguno', planQueAlcanza([], 0, 0) === null);
chequear('título del catálogo', tituloDePlan(CATALOGO, 'BASICO') === 'Básico');
chequear('plan fuera del catálogo queda tal cual', tituloDePlan(CATALOGO, 'PRUEBA') === 'PRUEBA');
const pedido = mensajePedidoPlan(PRO, 'La Esperanza', 'abcdef1234567890');
chequear('el pedido dice el plan, el precio y el campo',
  pedido.includes('Pro') && pedido.includes('80.000') && pedido.includes('La Esperanza'), `(${pedido})`);
chequear('el pedido lleva sólo el comienzo del id', pedido.includes('abcdef12') && !pedido.includes('abcdef123'));

console.log(fallos === 0 ? '\nTodo OK\n' : `\n${fallos} fallas\n`);
process.exit(fallos === 0 ? 0 : 1);
