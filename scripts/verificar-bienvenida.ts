// Ejercita src/bienvenida.ts: la guía "¿Qué querés hacer?" de Inicio y el
// salto del paso de datos personales en la bienvenida.
// No levanta React ni toca Supabase.
//
// Correr:
//   npx esbuild scripts/verificar-bienvenida.ts --bundle --platform=node \
//     --format=esm --outfile=tmp.mjs && node tmp.mjs
import {
  ACTIVIDAD_PARA_OCULTAR, accionDePaso, campoArmado, faltanDatosPersonales,
  mostrarGuia, pasosPendientes, requierePrimeroUnAnimal,
} from '../src/bienvenida';
import type { DatosGuia } from '../src/bienvenida';

let fallos = 0;
function chequear(nombre: string, condicion: boolean, extra: unknown = '') {
  if (condicion) {
    console.log(`  ok    ${nombre}`);
  } else {
    fallos++;
    console.log(`  FALLA ${nombre}`, extra);
  }
}

const vacio: DatosGuia = { animales: 0, potreros: 0, tareas: 0, eventos: 0, lotes: 0, vioPlan: false };
const armado: DatosGuia = { animales: 5, potreros: 2, tareas: 1, eventos: 3, lotes: 1, vioPlan: false };

console.log('\nPasos pendientes');
const todos = pasosPendientes(vacio);
chequear('campo vacío: los seis pasos, en orden',
  JSON.stringify(todos) === JSON.stringify(['animal', 'potrero', 'tarea', 'evento', 'lote', 'plan']), todos);
chequear('lo hecho no se muestra',
  !pasosPendientes({ ...vacio, animales: 3, tareas: 1 }).some((p) => p === 'animal' || p === 'tarea'));
chequear('el plan visto se va', !pasosPendientes({ ...vacio, vioPlan: true }).includes('plan'));
chequear('campo armado: nada, AUNQUE el plan no se haya visto en este aparato',
  campoArmado(armado) && pasosPendientes(armado).length === 0);
chequear('falta sólo el lote: lote + plan',
  JSON.stringify(pasosPendientes({ ...armado, lotes: 0 })) === JSON.stringify(['lote', 'plan']));

console.log('\nCuándo se muestra');
chequear('dueño con campo vacío: sí', mostrarGuia(vacio, true));
chequear('invitado (veterinario o cuidador): nunca', !mostrarGuia(vacio, false));
chequear('campo armado: no', !mostrarGuia(armado, true));
chequear(`con ${ACTIVIDAD_PARA_OCULTAR} eventos se va aunque falten pasos`,
  !mostrarGuia({ ...vacio, animales: 10, eventos: ACTIVIDAD_PARA_OCULTAR }, true));
chequear(`con ${ACTIVIDAD_PARA_OCULTAR - 1} eventos sigue`,
  mostrarGuia({ ...vacio, animales: 10, eventos: ACTIVIDAD_PARA_OCULTAR - 1 }, true));

console.log('\nAcción de cada renglón');
chequear('evento sin animales: va al alta, no a Masivos vacío', accionDePaso('evento', false) === 'animal');
chequear('evento con animales: va a Masivos', accionDePaso('evento', true) === 'masivos');
chequear('evento sin animales lo avisa', requierePrimeroUnAnimal('evento', false));
chequear('los demás van a lo suyo',
  accionDePaso('potrero', false) === 'potrero' && accionDePaso('lote', true) === 'lote'
  && accionDePaso('plan', false) === 'plan' && !requierePrimeroUnAnimal('tarea', false));

console.log('\nDatos personales del paso 1');
const completo = { nombre: 'Gero', apellido: 'Pérez', telefono: '11 5555-5555' };
chequear('completo: no falta nada', !faltanDatosPersonales(completo));
chequear('sin teléfono: falta', faltanDatosPersonales({ ...completo, telefono: null }));
chequear('sin apellido: falta', faltanDatosPersonales({ ...completo, apellido: null }));
chequear('teléfono de 6 dígitos (cargado viejo en Mi cuenta): falta',
  faltanDatosPersonales({ ...completo, telefono: '555-555' }));
chequear('teléfono guardado en formato internacional: no falta',
  !faltanDatosPersonales({ ...completo, telefono: '+54 9 2345 12 3456' }));
chequear('teléfono de otro país: no falta',
  !faltanDatosPersonales({ ...completo, telefono: '+598 99 123 456' }));

console.log(fallos === 0 ? '\nTodo OK\n' : `\n${fallos} FALLA(S)\n`);
if (fallos > 0) process.exit(1);
