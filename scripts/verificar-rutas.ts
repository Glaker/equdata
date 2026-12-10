// Ejercita src/rutas.ts: la dirección de cada pantalla, ida y vuelta.
import { leerRuta, rutaDe } from '../src/rutas';
import type { VistaKey } from '../src/navegacion';

let fallas = 0;
const ok = (cond: boolean, msg: string) => {
  if (!cond) { fallas++; console.error('✗', msg); } else console.log('✓', msg);
};

const vistas: VistaKey[] = [
  'inicio', 'hacienda', 'archivados', 'altaCaballo', 'lotes', 'masivos', 'agenda',
  'potreros', 'caja', 'equipo', 'actividad', 'misEstablecimientos', 'miPlan', 'miCuenta',
];
for (const v of vistas) {
  const r = rutaDe({ vista: v, caballoId: null });
  ok(leerRuta(r)?.vista === v, `ida y vuelta de ${v} (${r})`);
}
const direcciones = vistas.map((v) => rutaDe({ vista: v, caballoId: null }));
ok(new Set(direcciones).size === direcciones.length, 'ninguna dirección repetida');

// La landing es /inicio/: el tablero no puede usarla.
ok(!direcciones.some((d) => d === '/inicio' || d.startsWith('/inicio/')), 'ninguna pantalla en /inicio (es la landing)');
ok(leerRuta('/inicio') === null && leerRuta('/inicio/') === null, '/inicio no se lee como pantalla de la app');

const id = '3f2a9c1e-0b7d-4e55-9a61-2c8d1f0e7a42';
const ficha = rutaDe({ vista: 'fichaCaballo', caballoId: id });
ok(ficha === `/hacienda/animal/${id}`, 'la ficha lleva el animal');
const leida = leerRuta(ficha);
ok(leida?.vista === 'fichaCaballo' && leida.caballoId === id, 'la ficha se lee con su animal');
ok(rutaDe({ vista: 'fichaCaballo', caballoId: null }) === '/hacienda', 'ficha sin animal cae en la hacienda');
ok(leerRuta('/hacienda/animal/') === null, 'ficha sin id no es una pantalla');
ok(leerRuta('/hacienda/animal/a/b') === null, 'ficha con barra de más no es una pantalla');

// Lo que llega de afuera.
ok(leerRuta('/') === null, 'la raíz no es una pantalla (se reemplaza por Inicio)');
ok(leerRuta('/hacienda/')?.vista === 'hacienda', 'tolera la barra final');
ok(leerRuta('/Agenda')?.vista === 'agenda', 'tolera mayúsculas');
ok(leerRuta('/cualquiera') === null, 'una dirección desconocida no es una pantalla');

if (fallas) { console.error(`\n${fallas} falla(s)`); process.exit(1); }
console.log('\nrutas OK');
