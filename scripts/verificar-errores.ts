// Ejercita src/errores.ts: qué frase ve el usuario para cada error conocido de
// Supabase, Postgres y el navegador, y que lo desconocido caiga en el genérico.
//
// Correr:
//   npx esbuild scripts/verificar-errores.ts --bundle --platform=node \
//     --format=esm --outfile=tmp.mjs && node tmp.mjs
import { ERROR_GENERICO, traducirError } from '../src/errores';

let fallos = 0;
function chequear(nombre: string, condicion: boolean, extra: unknown = '') {
  if (condicion) {
    console.log(`  ok    ${nombre}`);
  } else {
    fallos++;
    console.log(`  FALLA ${nombre}`, extra);
  }
}
const pg = (code: string, message: string) => ({ code, message });
const empieza = (error: unknown, inicio: string) => traducirError(error).startsWith(inicio);

console.log('\nSeñal');
chequear('Chrome: Failed to fetch', empieza(new TypeError('Failed to fetch'), 'No hay conexión'));
chequear('Firefox: NetworkError', empieza(new TypeError('NetworkError when attempting to fetch resource.'), 'No hay conexión'));
chequear('Safari: Load failed', empieza(new TypeError('Load failed'), 'No hay conexión'));
// Supabase envuelve el TypeError en su propio error: el texto viene igual adentro.
chequear('envuelto por supabase-js', empieza({ message: 'TypeError: Failed to fetch', code: '' }, 'No hay conexión'));

console.log('\nPostgres');
chequear('duplicado (23505)', empieza(pg('23505', 'duplicate key value violates unique constraint "x"'), 'Ya hay un registro igual'));
chequear('FK (23503)', empieza(pg('23503', 'update or delete on table violates foreign key'), 'Está vinculado'));
// El caso que CLAUDE.md documenta: corregir el sexo sin limpiar el estado reproductivo.
chequear('CHECK (23514)', empieza(pg('23514', 'new row for relation "caballos" violates check constraint'), 'Algún dato no es válido'));
chequear('RLS (42501)', empieza(pg('42501', 'new row violates row-level security policy for table "caja"'), 'No tenés permiso'));
chequear('RLS sin código', empieza({ message: 'new row violates row-level security policy' }, 'No tenés permiso'));
chequear('sesión vencida', empieza({ message: 'JWT expired', code: 'PGRST301' }, 'Tu sesión venció'));

console.log('\nAuth');
chequear('login incorrecto', traducirError({ message: 'Invalid login credentials' }) === 'El email o la contraseña no son correctos.');
chequear('email sin confirmar', empieza({ message: 'Email not confirmed' }, 'Todavía no confirmaste'));
chequear('ya registrado', empieza({ message: 'User already registered' }, 'Ya hay una cuenta'));
chequear('contraseña corta', empieza({ message: 'Password should be at least 6 characters.' }, 'La contraseña es muy corta'));
chequear('contraseña igual', empieza({ message: 'New password should be different from the old password.' }, 'La contraseña nueva'));
chequear('demasiados intentos', empieza({ message: 'For security purposes, you can only request this after 42 seconds.' }, 'Hubo muchos intentos'));
chequear('email mal escrito', empieza({ message: 'Unable to validate email address: invalid format' }, 'El email no tiene'));

console.log('\nStorage');
chequear('archivo grande', empieza({ message: 'The object exceeded the maximum allowed size' }, 'El archivo es demasiado grande'));

console.log('\nLo desconocido');
chequear('cae en el genérico', traducirError({ message: 'algo raro de PostgREST' }) === ERROR_GENERICO);
chequear('con el genérico del lugar', traducirError(new Error('jsPDF: x'), 'No se pudo generar el PDF.') === 'No se pudo generar el PDF.');
chequear('null no rompe', traducirError(null) === ERROR_GENERICO);
chequear('un string suelto', empieza('Failed to fetch', 'No hay conexión'));
// Nunca se filtra el texto crudo: es lo que el módulo existe para evitar.
chequear('el texto crudo no aparece', !traducirError(pg('XX000', 'internal error at line 4')).includes('internal'));

console.log(fallos === 0 ? '\nTodo OK\n' : `\n${fallos} fallas\n`);
process.exit(fallos === 0 ? 0 : 1);
