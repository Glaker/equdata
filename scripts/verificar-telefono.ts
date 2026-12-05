// Ejercita src/telefono.ts: cómo se formatea el teléfono mientras se escribe,
// cómo se guarda (siempre internacional) y cómo se leen los guardados viejos.
// Portado del check-telefono.ts de RodeoControl. No levanta React ni toca Supabase.
//
// Correr:
//   npx esbuild scripts/verificar-telefono.ts --bundle --platform=node --format=esm --outfile=tmp.mjs && node tmp.mjs

import {
  formatearMientrasEscribe, leerPegadoInternacional, leerTelefonoGuardado, prolijar,
  telefonoInternacional, telefonoParaGuardar,
  type TelefonoEntrada,
} from '../src/telefono';

let fallos = 0;
function chequear(nombre: string, ok: boolean, visto?: unknown) {
  console.log(`${ok ? '✓' : '✗'} ${nombre}${ok || visto === undefined ? '' : ` → ${JSON.stringify(visto)}`}`);
  if (!ok) fallos++;
}
const guardar = (pais: TelefonoEntrada['pais'], numero: string) => telefonoParaGuardar({ pais, numero });
const valor = (pais: TelefonoEntrada['pais'], numero: string) => {
  const r = guardar(pais, numero);
  return r.ok ? r.valor : null;
};

console.log('\nMientras se escribe');
chequear('AR: característica de 4 + número', formatearMientrasEscribe('AR', '2345123456') === '2345 12-3456', formatearMientrasEscribe('AR', '2345123456'));
chequear('AR: Buenos Aires', formatearMientrasEscribe('AR', '1112345678') === '11 1234-5678', formatearMientrasEscribe('AR', '1112345678'));
chequear('las letras no entran', formatearMientrasEscribe('AR', 'abc11xx1234') === formatearMientrasEscribe('AR', '111234'));
chequear('AR: el 0 de adelante se saca', formatearMientrasEscribe('AR', '02345123456') === '2345 12-3456');
chequear('AR: el 9 de adelante se saca', formatearMientrasEscribe('AR', '91112345678') === '11 1234-5678');
chequear('vacío queda vacío', formatearMientrasEscribe('AR', '') === '');
chequear('UY: formato internacional sin el prefijo', formatearMientrasEscribe('UY', '99123456') === '99 123 456', formatearMientrasEscribe('UY', '99123456'));
chequear('no más de 15 dígitos', formatearMientrasEscribe('AR', '1'.repeat(30)).replace(/\D/g, '').length <= 15);

console.log('\nLo que se guarda: siempre internacional');
chequear('AR sin 15: se guarda como celular', valor('AR', '2345 12-3456') === '+54 9 2345 12 3456', valor('AR', '2345 12-3456'));
chequear('AR con 15: mismo resultado', valor('AR', '2345 15 123456') === '+54 9 2345 12 3456', valor('AR', '2345 15 123456'));
chequear('AR Buenos Aires con 15', valor('AR', '11 15 1234 5678') === '+54 9 11 1234 5678', valor('AR', '11 15 1234 5678'));
chequear('AR característica de 3', valor('AR', '341 555-1234') === '+54 9 341 555 1234', valor('AR', '341 555-1234'));
chequear('UY: internacional', valor('UY', '099 123 456') === '+598 99 123 456', valor('UY', '099 123 456'));
chequear('vacío da ok con "" (lo exige el esquema, no esto)', valor('AR', '') === '');
chequear('AR: número corto no se guarda', !guardar('AR', '12345').ok);
chequear('UY: dígitos de más no se guarda', !guardar('UY', '0981123456').ok);

console.log('\nAl salir de la caja');
chequear('AR: el 15 se limpia al salir', prolijar({ pais: 'AR', numero: '111512345678' }).numero === '11 1234-5678', prolijar({ pais: 'AR', numero: '111512345678' }));
chequear('incompleto: queda como está', prolijar({ pais: 'AR', numero: '2345' }).numero === '2345');

console.log('\nLeer lo guardado');
const g1 = leerTelefonoGuardado('+54 9 2345 12 3456');
chequear('guardado internacional AR', g1.pais === 'AR' && g1.numero === '2345 12-3456', g1);
const g2 = leerTelefonoGuardado('+598 99 123 456');
chequear('guardado internacional UY', g2.pais === 'UY' && g2.numero === '99 123 456', g2);
const g3 = leerTelefonoGuardado('02345-15-123456');
chequear('texto libre viejo: se lee como argentino', g3.pais === 'AR' && g3.numero === '2345 12-3456', g3);
const g4 = leerTelefonoGuardado('', 'CL');
chequear('sin dato: el país que se le pasa', g4.pais === 'CL' && g4.numero === '');

console.log('\nPara llamar (tel: / wa.me)');
chequear('internacional guardado', telefonoInternacional('+54 9 2345 12 3456') === '+5492345123456');
chequear('texto libre viejo con 15', telefonoInternacional('011 15 5555 5555') === '+5491155555555', telefonoInternacional('011 15 5555 5555'));
chequear('basura: null', telefonoInternacional('555-555') === null);
chequear('vacío: null', telefonoInternacional('') === null && telefonoInternacional(null) === null);

console.log('\nPegado con prefijo');
const p1 = leerPegadoInternacional('+598 99 123 456');
chequear('pegar con + cambia el país', p1?.pais === 'UY' && p1.numero === '99 123 456', p1);
chequear('sin + no es pegado internacional', leerPegadoInternacional('2345 123456') === null);

console.log(fallos === 0 ? '\nTodo OK\n' : `\n${fallos} FALLA(S)\n`);
if (fallos > 0) process.exit(1);
