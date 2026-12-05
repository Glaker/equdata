// Ejercita src/codigoCampo.ts y los permisos por rol de src/types.ts
// (esAdminDelCampo, puedeEditarLabor). No levanta React ni toca Supabase:
// lo que decide quién entra vive en la base y se prueba con
// scripts/pruebas-codigo-campo.sql.
//
// Correr:
//   npx esbuild scripts/verificar-codigo-campo.ts --bundle --platform=node \
//     --format=esm --outfile=tmp.mjs && node tmp.mjs
import {
  MOTIVOS_CODIGO_CAMPO, codigoCampoCompleto, digitosCodigoCampo, formatearCodigoCampo,
  linkWhatsAppCodigoCampo, mensajeCodigoCampo, textoEntroAlCampo, textoRechazoCodigo,
  venceCodigoCampo,
} from '../src/codigoCampo';
import { DESCRIPCION_ROL, LABEL_ROL } from '../src/formato';
import { ROLES_MIEMBRO, colorRol, esAdminDelCampo, puedeEditarLabor } from '../src/types';
import type { RolCampo } from '../src/types';

let fallos = 0;
function chequear(nombre: string, condicion: boolean, extra: unknown = '') {
  if (condicion) {
    console.log(`  ok    ${nombre}`);
  } else {
    fallos++;
    console.log(`  FALLA ${nombre}`, extra);
  }
}

console.log('\nLo tipeado');
chequear('pegado con guión → seis dígitos', digitosCodigoCampo('482-913') === '482913');
chequear('con espacios y puntos', digitosCodigoCampo(' 48.29 13 ') === '482913');
chequear('se corta en seis', digitosCodigoCampo('4829137') === '482913');
chequear('ceros adelante se conservan', digitosCodigoCampo('007 123') === '007123');
chequear('incompleto no habilita', !codigoCampoCompleto('48291'));
chequear('completo habilita aunque tenga espacio', codigoCampoCompleto('482 913'));

console.log('\nCómo se muestra');
chequear('de a tres', formatearCodigoCampo('482913') === '482 913', formatearCodigoCampo('482913'));
chequear('con tres números, SIN espacio colgando', formatearCodigoCampo('482') === '482');
chequear('el espacio aparece con el cuarto', formatearCodigoCampo('4829') === '482 9');
chequear('borrar el último deja tres sin espacio (el backspace no se traba)',
  formatearCodigoCampo('482 ') === '482');
chequear('idempotente', formatearCodigoCampo(formatearCodigoCampo('482913')) === '482 913');

console.log('\nEl mensaje');
const msj = mensajeCodigoCampo('  Haras El Ñandú ', '007123', 'PEON', 'https://app.cabaldata.com');
chequear('lleva el campo entre comillas y sin espacios de sobra', msj.includes('"Haras El Ñandú"'), msj);
chequear('lleva el código como se dicta', msj.includes('007 123'), msj);
chequear('lleva el rol con su etiqueta, no el valor crudo', msj.includes('como Peón') && !msj.includes('PEON'), msj);
chequear('dice que vence y que es para una persona', msj.includes('48 horas') && msj.includes('una sola persona'), msj);
chequear('sin nombre de campo: "mi campo"', mensajeCodigoCampo(' ', '123456', 'VETERINARIO', 'x').includes('a mi campo'));
const wa = linkWhatsAppCodigoCampo('Norte & Sur', '123456', 'ADMINISTRADOR', 'x');
chequear('WhatsApp sin número y con el texto codificado',
  wa.startsWith('https://wa.me/?text=') && !wa.includes(' ') && decodeURIComponent(wa.split('text=')[1]).includes('Norte & Sur'), wa);

console.log('\nVencimiento');
chequear('en hora de Argentina (UTC-3), aunque el ISO venga en UTC',
  venceCodigoCampo('2026-12-07T04:17:00Z') === '07/12 01:17', venceCodigoCampo('2026-12-07T04:17:00Z'));
chequear('cruzando la medianoche argentina',
  venceCodigoCampo('2026-12-07T02:30:00Z') === '06/12 23:30', venceCodigoCampo('2026-12-07T02:30:00Z'));

console.log('\nRechazos');
for (const m of MOTIVOS_CODIGO_CAMPO) {
  const t = textoRechazoCodigo(m);
  chequear(`"${m}" tiene título y texto propios`, t.titulo !== 'No se pudo entrar' && t.texto.length > 0, t);
}
chequear('ya miembro: distinto adentro de la app',
  textoRechazoCodigo('ya_miembro', true).texto !== textoRechazoCodigo('ya_miembro', false).texto);
chequear('es dueño: distinto adentro de la app',
  textoRechazoCodigo('es_dueno', true).texto !== textoRechazoCodigo('es_dueno', false).texto);
chequear('error de red: el genérico', textoRechazoCodigo('error').titulo === 'No se pudo entrar');
chequear('inválido NO dice si existió (vencido, usado o inexistente leen igual)',
  !/venci|usad|no existe/i.test(textoRechazoCodigo('codigo_invalido').titulo));
chequear('aviso de entrada con campo y rol',
  textoEntroAlCampo('La Esperanza', 'VETERINARIO') === '¡Ya sos parte de La Esperanza! Entraste como Veterinario.');

console.log('\nRoles');
const todos: RolCampo[] = ['DUENO', 'ADMINISTRADOR', 'PEON', 'VETERINARIO'];
chequear('los cuatro tienen etiqueta, descripción y color',
  todos.every((r) => LABEL_ROL[r] && DESCRIPCION_ROL[r] && colorRol(r)));
chequear('CUIDADOR ya no existe', !('CUIDADOR' in LABEL_ROL));
chequear('al invitar se ofrecen los tres, sin el dueño',
  JSON.stringify(ROLES_MIEMBRO) === JSON.stringify(['PEON', 'VETERINARIO', 'ADMINISTRADOR']));
chequear('ningún rol en rojo ni naranja (no es una alerta)',
  todos.every((r) => !['red', 'orange'].includes(colorRol(r))));
chequear('el peón y el vete dicen que no ven la plata',
  DESCRIPCION_ROL.PEON.includes('No ve la plata') && DESCRIPCION_ROL.VETERINARIO.includes('No ve la plata'));

console.log('\nPermisos');
chequear('dueño administra', esAdminDelCampo('DUENO'));
chequear('ADMINISTRADOR administra (paridad con el dueño)', esAdminDelCampo('ADMINISTRADOR'));
chequear('peón no', !esAdminDelCampo('PEON'));
chequear('veterinario no', !esAdminDelCampo('VETERINARIO'));
chequear('rol todavía sin cargar: NO (no se muestra la caja por las dudas)',
  !esAdminDelCampo(null) && !esAdminDelCampo(undefined));
const laborDelPeon = { creado_por: 'peon-1' };
chequear('el peón edita la suya', puedeEditarLabor('PEON', laborDelPeon, 'peon-1'));
chequear('el peón no edita la de otro', !puedeEditarLabor('PEON', laborDelPeon, 'vete-1'));
chequear('el admin edita cualquiera', puedeEditarLabor('ADMINISTRADOR', laborDelPeon, 'admin-1'));
chequear('una labor sin autor sólo la edita un admin',
  !puedeEditarLabor('VETERINARIO', { creado_por: null }, 'vete-1')
  && puedeEditarLabor('DUENO', { creado_por: null }, 'dueno-1'));
chequear('sin sesión no edita nada que no sea admin', !puedeEditarLabor('PEON', { creado_por: null }, null));

console.log(fallos === 0 ? '\nTodo OK\n' : `\n${fallos} FALLA(S)\n`);
if (fallos > 0) process.exit(1);
