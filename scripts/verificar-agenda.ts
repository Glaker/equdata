// Ejercita la lógica de la AGENDA (src/agenda.ts): secciones por cercanía,
// fechas en palabras, el resumen del día y los atajos de fecha. No levanta la
// UI ni toca Supabase.
//
// Correr:
//   npx esbuild scripts/verificar-agenda.ts --bundle --platform=node \
//     --format=esm --outfile=tmp.mjs && node tmp.mjs
import { textoTipoTarea } from '../src/formato';
import {
  agruparTareas,
  describirFecha,
  diasEntre,
  fechaDeRapida,
  masDias,
  pasarUnDia,
  rapidaDeFecha,
  resumenDelDia,
  opcionesDeAviso,
  textoDesdeCuandoAvisa,
  OPCIONES_AVISO,
  AVISO_POR_DEFECTO,
} from '../src/agenda';

let fallos = 0;
function chequear(nombre: string, condicion: boolean, extra: unknown = '') {
  if (condicion) {
    console.log(`  ok    ${nombre}`);
  } else {
    fallos++;
    console.log(`  FALLA ${nombre}`, extra);
  }
}

// Un jueves: 26/11/2026.
const HOY = '2026-11-26';
const t = (fecha: string, id = fecha) => ({ id, fecha_programada: fecha });

console.log('\nFechas');
chequear('días entre', diasEntre('2026-11-26', '2026-11-28') === 2);
chequear('días entre, hacia atrás', diasEntre('2026-11-26', '2026-11-20') === -6);
chequear('cambio de mes', masDias('2026-11-30', 1) === '2026-12-01');
chequear('cambio de año', masDias('2026-12-31', 1) === '2027-01-01');
// El horario de verano no existe en Argentina, pero el navegador puede estar
// en otro huso: todo va en UTC para que un día no se coma al siguiente.
chequear('sumar 7 días cae el mismo día de la semana',
  describirFecha(masDias(HOY, 7), HOY).texto.startsWith('Jue'));

console.log('\nFecha en palabras');
chequear('hoy', describirFecha(HOY, HOY).texto === 'Hoy' && describirFecha(HOY, HOY).tono === 'hoy');
chequear('mañana', describirFecha('2026-11-27', HOY).texto === 'Mañana');
chequear('atrasada 1 día, en singular', describirFecha('2026-11-25', HOY).texto === 'Atrasada 1 día');
chequear('atrasada varios días', describirFecha('2026-11-20', HOY).texto === 'Atrasada 6 días'
  && describirFecha('2026-11-20', HOY).tono === 'atrasada');
chequear('más adelante: día de la semana y fecha',
  describirFecha('2026-11-30', HOY).texto === 'Lun 30/11', describirFecha('2026-11-30', HOY));
// Sin el año, "03/01" en diciembre no dice de qué año es.
chequear('de otro año lleva el año',
  describirFecha('2027-01-03', HOY).texto === 'Dom 03/01/2027', describirFecha('2027-01-03', HOY));

console.log('\nSecciones');
const g = agruparTareas([
  t('2026-12-20'), t('2026-11-20'), t(HOY), t('2026-11-27'),
  t('2026-11-28'), t('2026-12-03'), t('2026-12-04'), t('2026-11-25'),
], HOY);
chequear('atrasadas, de la más vieja a la más nueva',
  g.atrasadas.map((x) => x.fecha_programada).join() === '2026-11-20,2026-11-25');
chequear('hoy', g.hoy.length === 1);
chequear('mañana', g.manana.length === 1 && g.manana[0].fecha_programada === '2026-11-27');
// "Esta semana" son los próximos 7 días, no lunes a domingo: el domingo a la
// noche, la semana del calendario tendría un solo día.
chequear('esta semana: de pasado mañana a 7 días',
  g.semana.map((x) => x.fecha_programada).join() === '2026-11-28,2026-12-03');
chequear('el día 8 ya es "más adelante"',
  g.masAdelante.map((x) => x.fecha_programada).join() === '2026-12-04,2026-12-20');
const domingo = agruparTareas([t('2026-12-01')], '2026-11-29');
chequear('un domingo, el martes es "esta semana" y no "más adelante"', domingo.semana.length === 1);

console.log('\nResumen del día');
chequear('sin nada: lo dice con palabras', resumenDelDia([], HOY) === 'Nada para hoy');
chequear('atrasadas primero',
  resumenDelDia([t('2026-11-20'), t('2026-11-21'), t(HOY)], HOY) === '2 atrasadas · 1 para hoy');
chequear('una atrasada, en singular',
  resumenDelDia([t('2026-11-25')], HOY) === '1 atrasada · Nada para hoy');
chequear('las de más adelante no cuentan', resumenDelDia([t('2026-12-20')], HOY) === 'Nada para hoy');

console.log('\nAtajos de fecha');
chequear('hoy', fechaDeRapida('hoy', HOY) === HOY);
chequear('mañana', fechaDeRapida('manana', HOY) === '2026-11-27');
chequear('en una semana', fechaDeRapida('semana', HOY) === '2026-12-03');
// Al editar, el botón marcado tiene que ser el de la fecha que ya tiene.
chequear('editar una de mañana marca "Mañana"', rapidaDeFecha('2026-11-27', HOY) === 'manana');
chequear('una fecha cualquiera es "Otra fecha"', rapidaDeFecha('2026-11-29', HOY) === 'otra');
chequear('una atrasada es "Otra fecha"', rapidaDeFecha('2026-11-20', HOY) === 'otra');

console.log('\nPasar a mañana');
// Una atrasada pasa a MAÑANA, no a su fecha + 1: eso la dejaría atrasada.
chequear('una atrasada pasa a mañana', pasarUnDia('2026-11-10', HOY) === '2026-11-27');
chequear('una de hoy pasa a mañana', pasarUnDia(HOY, HOY) === '2026-11-27');
chequear('una futura se corre un día', pasarUnDia('2026-12-10', HOY) === '2026-12-11');

// El tipo de una tarea vieja: el valor crudo de un evento se lee con su
// etiqueta, y lo escrito a mano se respeta tal cual.
chequear('tipo de evento crudo → etiqueta', textoTipoTarea('VACUNACION') === 'Vacunación');
chequear('tipo escrito a mano queda igual', textoTipoTarea('Llamar al herrero') === 'Llamar al herrero');

// Aviso previo (11/12/2026): volvió al formulario con cuatro botones.
chequear('el aviso por defecto sigue siendo 3 días', AVISO_POR_DEFECTO === 3
  && OPCIONES_AVISO.some(([d]) => d === AVISO_POR_DEFECTO));
chequear('las cuatro opciones de siempre', opcionesDeAviso(3).map(([d]) => d).join() === '0,1,3,7');
// Una tarea vieja con otro aviso no puede perderlo al editarla.
chequear('un aviso que no es de los cuatro se suma, en orden',
  opcionesDeAviso(5).map(([d]) => d).join() === '0,1,3,5,7', opcionesDeAviso(5));
chequear('…con su texto', opcionesDeAviso(5).some(([d, t]) => d === 5 && t === '5 días antes'));
chequear('desde cuándo avisa, con el día',
  textoDesdeCuandoAvisa('2026-12-03', 3, HOY) === 'Aparece en la campana y en Inicio desde el Lun 30/11.',
  textoDesdeCuandoAvisa('2026-12-03', 3, HOY));
chequear('desde mañana', textoDesdeCuandoAvisa('2026-11-28', 1, HOY)
  === 'Aparece en la campana y en Inicio desde mañana.', textoDesdeCuandoAvisa('2026-11-28', 1, HOY));
// Un aviso que ya empezó no se dice "desde el martes pasado".
chequear('si el aviso ya empezó, lo dice así',
  textoDesdeCuandoAvisa('2026-11-28', 7, HOY) === 'Ya aparece en la campana y en Inicio.');
chequear('"el mismo día" de una tarea de hoy ya aparece',
  textoDesdeCuandoAvisa(HOY, 0, HOY) === 'Ya aparece en la campana y en Inicio.');

console.log(fallos === 0 ? '\nTodo OK\n' : `\n${fallos} fallas\n`);
process.exit(fallos === 0 ? 0 : 1);
