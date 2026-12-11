// Ejercita src/datosEvento.ts: el MOVIMIENTO entre potreros (qué guarda y
// cuándo mueve al animal), el DOMADOR del evento de doma y la línea de datos
// propios que muestran la ficha y el PDF. No levanta la UI ni toca Supabase.
//
// Correr:
//   npx esbuild scripts/verificar-datos-evento.ts --bundle --platform=node \
//     --format=esm --outfile=tmp.mjs && node tmp.mjs
import {
  datosExtraDoma,
  datosExtraMovimiento,
  datosMovimientoDe,
  domadorDe,
  efectoDeMovimiento,
  textoDatosExtra,
  textoMovimiento,
} from '../src/datosEvento';
import { LABEL_EVENTO } from '../src/formato';

let fallos = 0;
function chequear(nombre: string, condicion: boolean, extra: unknown = '') {
  if (condicion) {
    console.log(`  ok    ${nombre}`);
  } else {
    fallos++;
    console.log(`  FALLA ${nombre}`, extra);
  }
}

const NORTE = { id: 'p-norte', nombre: 'Norte' };
const AGUADA = { id: 'p-aguada', nombre: 'La Aguada' };

console.log('\nMovimiento: qué se guarda');
{
  const d = datosExtraMovimiento(NORTE, AGUADA);
  chequear('origen y destino, con id y nombre', d.potrero_origen_id === 'p-norte'
    && d.potrero_origen === 'Norte' && d.potrero_destino_id === 'p-aguada'
    && d.potrero_destino === 'La Aguada', d);
  const suelto = datosExtraMovimiento(null, AGUADA);
  chequear('sin potrero de origen: null, no un nombre inventado',
    suelto.potrero_origen === null && suelto.potrero_origen_id === null);
  chequear('se lee como "De Norte a La Aguada"', textoMovimiento(d) === 'De Norte a La Aguada');
  chequear('sin origen: "De sin potrero a La Aguada"',
    textoMovimiento(suelto) === 'De sin potrero a La Aguada');
  chequear('ida y vuelta por el jsonb', JSON.stringify(datosMovimientoDe(d)) === JSON.stringify(d));
  chequear('un jsonb sin destino no es un movimiento legible',
    datosMovimientoDe({ potrero_origen: 'Norte' }) === null);
  chequear('un jsonb null no rompe', datosMovimientoDe(null) === null);
  chequear('un array no rompe', datosMovimientoDe([1, 2]) === null);
  chequear('la etiqueta en pantalla', LABEL_EVENTO.MOVIMIENTO === 'Movimiento de potrero');
}

console.log('\nMovimiento: cuándo mueve al animal');
{
  const e = efectoDeMovimiento('MOVIMIENTO', { potreroActual: 'p-norte', destino: 'p-aguada' });
  chequear('a otro potrero: lo mueve', e.cambia && e.potrero_id === 'p-aguada', e);
  // La parcela era una división del potrero viejo: en el nuevo no existe.
  chequear('…y le limpia la parcela', e.cambia && e.parcela_id === null);
  chequear('al mismo potrero: no escribe nada',
    !efectoDeMovimiento('MOVIMIENTO', { potreroActual: 'p-norte', destino: 'p-norte' }).cambia);
  chequear('un animal sin potrero sí se mueve',
    efectoDeMovimiento('MOVIMIENTO', { potreroActual: null, destino: 'p-norte' }).cambia);
  chequear('sin destino, nada',
    !efectoDeMovimiento('MOVIMIENTO', { potreroActual: 'p-norte', destino: null }).cambia);
  chequear('otro evento nunca mueve, aunque traiga destino',
    !efectoDeMovimiento('HERRADO', { potreroActual: 'p-norte', destino: 'p-aguada' }).cambia);
}

console.log('\nDoma: el domador');
{
  chequear('se guarda recortado', datosExtraDoma('  Juan Pérez ').domador === 'Juan Pérez');
  chequear('vacío no se guarda como ""', Object.keys(datosExtraDoma('   ')).length === 0);
  chequear('null tampoco', Object.keys(datosExtraDoma(null)).length === 0);
  chequear('se lee del jsonb', domadorDe({ domador: 'Juan Pérez' }) === 'Juan Pérez');
  chequear('sin domador, null', domadorDe({}) === null && domadorDe(null) === null);
}

console.log('\nLa línea del historial (ficha y PDF)');
{
  chequear('movimiento', textoDatosExtra({
    tipo: 'MOVIMIENTO', datos_extra: datosExtraMovimiento(NORTE, AGUADA),
  }) === 'De Norte a La Aguada');
  chequear('doma con domador', textoDatosExtra({
    tipo: 'DOMA', datos_extra: { domador: 'Juan Pérez' },
  }) === 'Domador: Juan Pérez');
  chequear('doma sin domador: nada', textoDatosExtra({ tipo: 'DOMA', datos_extra: null }) === null);
  chequear('anemia: el certificado', !!textoDatosExtra({
    tipo: 'ANEMIA', datos_extra: { certificado: '1234' },
  })?.includes('1234'));
  chequear('tacto: los meses de gestación', textoDatosExtra({
    tipo: 'TACTO', datos_extra: { meses_gestacion: 3 },
  }) === '3 meses de gestación');
  // El batch_id de Masivos no es un dato para mostrar.
  chequear('un evento de Masivos sin datos propios: nada', textoDatosExtra({
    tipo: 'VACUNACION', datos_extra: { batch_id: 'x', batch_total: 3 },
  }) === null);
  // Un domador escrito en un evento que no es doma (fila tocada a mano) no se muestra.
  chequear('el domador sólo se lee en la doma', textoDatosExtra({
    tipo: 'HERRADO', datos_extra: { domador: 'Juan' },
  }) === null);
}

console.log(fallos === 0 ? '\nTodo OK\n' : `\n${fallos} fallas\n`);
process.exit(fallos === 0 ? 0 : 1);
