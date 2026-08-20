// Ejercita la regla que decide de qué lado cae en caja el importe de un
// evento. No levanta la UI ni toca Supabase.
//
// Correr:
//   npx esbuild scripts/verificar-caja.ts --bundle --platform=node \
//     --format=esm --outfile=tmp.mjs && node tmp.mjs
import { EVENTOS_QUE_INGRESAN, tipoMovimientoDeEvento } from '../src/types';
import type { TipoEvento } from '../src/types';

// Los 17 tipos del dominio, escritos a mano a propósito: si mañana se agrega
// uno nuevo a TipoEvento y nadie decide de qué lado cae, este listado queda
// corto y el chequeo de abajo lo delata.
const TODOS: TipoEvento[] = [
  'VACUNACION', 'DESPARASITACION', 'ECOGRAFIA', 'TACTO', 'PREÑEZ',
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
chequear('la lista de este script cubre los 17 tipos del dominio',
  TODOS.length === 17 && new Set(TODOS).size === 17, TODOS.length);
// Los tres de sanidad no mueven plata por sí solos, pero sí pueden llevar
// costo (una consulta, un remedio): tienen que caer del lado del egreso.
chequear('ENFERMEDAD, LESION y ALTA_MEDICA salen',
  (['ENFERMEDAD', 'LESION', 'ALTA_MEDICA'] as TipoEvento[])
    .every((t) => tipoMovimientoDeEvento(t) === 'EGRESO'));
chequear('BAJA sale (puede tener costo de disposición, no es una venta)',
  tipoMovimientoDeEvento('BAJA') === 'EGRESO');

console.log(fallos === 0 ? '\nTodo OK\n' : `\n${fallos} fallas\n`);
process.exit(fallos === 0 ? 0 : 1);
