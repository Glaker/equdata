// Ejercita la regla que decide de qué lado cae en caja el importe de un
// evento. No levanta la UI ni toca Supabase.
//
// Correr:
//   npx esbuild scripts/verificar-caja.ts --bundle --platform=node \
//     --format=esm --outfile=tmp.mjs && node tmp.mjs
import { EVENTOS_QUE_INGRESAN, tipoMovimientoDeEvento } from '../src/types';
import type { MovimientoCaja, TipoEvento } from '../src/types';
import {
  categoriasSugeridas, esAFuturo, esEditableDesdeCaja, montoCorto, origenMovimiento,
  textoCategoriaCaja, unificarCategoria,
} from '../src/caja';
import { formatoARS } from '../src/formato';

// Los tipos del dominio, escritos a mano a propósito: si mañana se agrega
// uno nuevo a TipoEvento y nadie decide de qué lado cae, este listado queda
// corto y el chequeo de abajo lo delata.
const TODOS: TipoEvento[] = [
  'VACUNACION', 'DESPARASITACION', 'ECOGRAFIA', 'ANEMIA', 'TACTO', 'PREÑEZ',
  'PARTO', 'DESTETE', 'DOMA', 'TRATAMIENTO', 'HERRADO', 'DENTADO',
  'ENFERMEDAD', 'LESION', 'ALTA_MEDICA',
  'OTRO', 'BAJA', 'VENTA',
];

let fallos = 0;
function chequear(nombre: string, condicion: boolean, extra: unknown = '') {
  if (condicion) {
    console.log(`  ok    ${nombre}`);
  } else {
    fallos++;
    console.log(`  FALLA ${nombre}`, extra);
  }
}

console.log('\nVenta');
chequear('VENTA entra como INGRESO',
  tipoMovimientoDeEvento('VENTA') === 'INGRESO', tipoMovimientoDeEvento('VENTA'));

console.log('\nTodo lo demás sale');
for (const tipo of TODOS.filter((t) => t !== 'VENTA')) {
  chequear(`${tipo} es EGRESO`, tipoMovimientoDeEvento(tipo) === 'EGRESO');
}

console.log('\nCoherencia de la tabla');
chequear('hoy VENTA es el único tipo que ingresa',
  EVENTOS_QUE_INGRESAN.length === 1 && EVENTOS_QUE_INGRESAN[0] === 'VENTA',
  EVENTOS_QUE_INGRESAN);
chequear('todo tipo listado como ingreso devuelve INGRESO',
  EVENTOS_QUE_INGRESAN.every((t) => tipoMovimientoDeEvento(t) === 'INGRESO'));
chequear('la lista de este script cubre los 18 tipos del dominio',
  TODOS.length === 18 && new Set(TODOS).size === 18, TODOS.length);
// Los tres de sanidad no mueven plata por sí solos, pero sí pueden llevar
// costo (una consulta, un remedio): tienen que caer del lado del egreso.
chequear('ENFERMEDAD, LESION y ALTA_MEDICA salen',
  (['ENFERMEDAD', 'LESION', 'ALTA_MEDICA'] as TipoEvento[])
    .every((t) => tipoMovimientoDeEvento(t) === 'EGRESO'));
chequear('BAJA sale (puede tener costo de disposición, no es una venta)',
  tipoMovimientoDeEvento('BAJA') === 'EGRESO');

// ---------------------------------------------------------------------------
// src/caja.ts — cómo se lee la caja
// ---------------------------------------------------------------------------
let n = 0;
const mov = (p: Partial<MovimientoCaja>): MovimientoCaja => ({
  id: String(++n), establecimiento_id: 'c', fecha: '2026-12-01', tipo: 'EGRESO',
  categoria: 'Alimento', monto: 100, caballo_id: null, caballo_nombre_en_momento: null,
  labor_id: null, ...p,
} as MovimientoCaja);

console.log('\nSigno del monto');
chequear('un negativo lleva el signo ANTES del peso', formatoARS(-1570000) === '-$1.570.000', formatoARS(-1570000));
chequear('un positivo no lleva signo', formatoARS(4500) === '$4.500', formatoARS(4500));
chequear('el cero es $0, sin signo', formatoARS(0) === '$0' && formatoARS(-0) === '$0', formatoARS(-0));

console.log('\nOrigen y quién se corrige desde Caja');
chequear('sin evento ni labor es MANUAL', origenMovimiento(mov({})) === 'MANUAL');
chequear('con caballo_id es EVENTO', origenMovimiento(mov({ caballo_id: 'x' })) === 'EVENTO');
chequear('con labor_id es LABOR', origenMovimiento(mov({ labor_id: 'l' })) === 'LABOR');
chequear('el de un animal sin id pero con nombre congelado sigue siendo EVENTO',
  origenMovimiento(mov({ caballo_nombre_en_momento: 'Trueno' })) === 'EVENTO');
chequear('sólo el manual es editable desde Caja',
  esEditableDesdeCaja(mov({})) && !esEditableDesdeCaja(mov({ caballo_id: 'x' }))
  && !esEditableDesdeCaja(mov({ labor_id: 'l' })));

console.log('\nCategoría legible');
chequear('el evento crudo se traduce', textoCategoriaCaja('TRATAMIENTO') === 'Tratamiento', textoCategoriaCaja('TRATAMIENTO'));
chequear('la labor cruda se traduce', textoCategoriaCaja('FERTILIZACION') === 'Fertilización');
chequear('lo escrito a mano queda tal cual', textoCategoriaCaja('Sueldo del puestero') === 'Sueldo del puestero');
chequear('sólo coincidencia EXACTA: "tratamiento" en minúscula no se toca',
  textoCategoriaCaja('tratamiento') === 'tratamiento');

console.log('\nCategorías sugeridas');
const sug = categoriasSugeridas([
  mov({ categoria: 'Alimento' }), mov({ categoria: 'alimento' }), mov({ categoria: 'Alimento' }),
  mov({ categoria: 'Sueldos' }), mov({ categoria: 'Veterinaria' }), mov({ categoria: 'Sueldos' }),
  mov({ categoria: 'Combustible' }),
  mov({ categoria: 'TRATAMIENTO', caballo_id: 'x' }),
  mov({ categoria: 'SIEMBRA', labor_id: 'l' }),
  mov({ categoria: '   ' }),
]);
chequear('sin repetidas por tildes o mayúsculas', sug.filter((s) => s.toLowerCase() === 'alimento').length === 1, sug);
chequear('queda la forma escrita más usada', sug.includes('Alimento') && !sug.includes('alimento'), sug);
chequear('la más usada primero, empates alfabéticos',
  JSON.stringify(sug) === JSON.stringify(['Alimento', 'Sueldos', 'Combustible', 'Veterinaria']), sug);
chequear('no sugiere las de los automáticos', !sug.includes('TRATAMIENTO') && !sug.includes('SIEMBRA'), sug);

console.log('\nUnificar lo tipeado');
chequear('"alimento" se guarda como el "Alimento" que ya existe', unificarCategoria('alimento', sug) === 'Alimento');
chequear('con tilde de más también', unificarCategoria('  Veterinária ', sug) === 'Veterinaria');
chequear('una nueva queda como se escribió, recortada', unificarCategoria('  Fletes   del  mes ', sug) === 'Fletes del mes',
  unificarCategoria('  Fletes   del  mes ', sug));

console.log('\nA futuro');
chequear('mañana es a futuro', esAFuturo('2026-12-11', '2026-12-10'));
chequear('hoy no es a futuro', !esAFuturo('2026-12-10', '2026-12-10'));

console.log('\nMonto abreviado del gráfico');
chequear('millones con un decimal', montoCorto(4_500_000) === '$4,5 M', montoCorto(4_500_000));
chequear('millón redondo sin decimal', montoCorto(2_000_000) === '$2 M', montoCorto(2_000_000));
chequear('miles', montoCorto(900_000) === '$900 mil', montoCorto(900_000));
chequear('999.600 no dice "1.000 mil": pasa a millones', montoCorto(999_600) === '$1 M', montoCorto(999_600));
chequear('negativo con el signo adelante', montoCorto(-1_570_000) === '-$1,6 M', montoCorto(-1_570_000));
chequear('menos de mil, entero', montoCorto(850) === '$850', montoCorto(850));

console.log(fallos === 0 ? '\nTodo OK\n' : `\n${fallos} fallas\n`);
process.exit(fallos === 0 ? 0 : 1);
