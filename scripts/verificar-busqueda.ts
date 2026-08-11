// Ejercita la lógica pura de src/busqueda.ts sobre datos ficticios.
// No levanta la UI ni toca Supabase.
//
// Correr:
//   npx esbuild scripts/verificar-busqueda.ts --bundle --platform=node \
//     --format=esm --outfile=tmp.mjs && node tmp.mjs
import {
  CRITERIOS_VACIOS,
  SIN_POTRERO,
  coincideTexto,
  contarFiltros,
  filtrarCaballos,
  hayAlgoAplicado,
  opcionesDeGeneracion,
  opcionesDePotrero,
} from '../src/busqueda';
import { ESTADOS_INACTIVOS } from '../src/types';
import type { Caballo } from '../src/types';

let fallos = 0;
function chequear(nombre: string, condicion: boolean, extra: unknown = '') {
  if (condicion) {
    console.log(`  ok    ${nombre}`);
  } else {
    fallos++;
    console.log(`  FALLA ${nombre}`, extra);
  }
}

const caballo = (p: Partial<Caballo> & { id: string; nombre: string }): Caballo => ({
  sexo: 'MACHO',
  categoria: 'PADRILLO',
  tipo_origen: 'NATURAL',
  estado: 'ACTIVO',
  establecimiento_id: 'campo1',
  ...p,
} as Caballo);

const hacienda: Caballo[] = [
  caballo({
    id: '1', nombre: 'Relámpago', microchip: '111222333444555',
    sexo: 'MACHO', categoria: 'PADRILLO', generacion: 'P-24',
    potrero_id: 'pA', potrero: { id: 'pA', nombre: 'Norte' },
  }),
  caballo({
    id: '2', nombre: 'Luna', microchip: '999888777666555',
    sexo: 'HEMBRA', categoria: 'YEGUA', generacion: 'P-25',
    potrero_id: 'pB', potrero: { id: 'pB', nombre: 'Aguada' },
  }),
  caballo({
    id: '3', nombre: 'Tormenta', microchip: null,
    sexo: 'HEMBRA', categoria: 'POTRILLA', generacion: 'P-24',
    potrero_id: null, potrero: null,
  }),
  caballo({
    id: '4', nombre: 'Rayo', microchip: '555444333222111',
    sexo: 'MACHO', categoria: 'CAPADO', generacion: null,
    potrero_id: 'pA', potrero: { id: 'pA', nombre: 'Norte' },
  }),
  // Nombre de dos palabras: tiene que encontrarse por cualquiera de las dos.
  caballo({
    id: '5', nombre: 'Don Trueno', microchip: null,
    sexo: 'MACHO', categoria: 'PADRILLO', generacion: 'P-25',
    potrero_id: null, potrero: null,
  }),
];

const ids = (cs: Caballo[]) => cs.map((c) => c.id).sort().join(',');

console.log('\nSin criterios');
{
  const r = filtrarCaballos(hacienda, CRITERIOS_VACIOS);
  chequear('devuelve la lista entera', r.length === hacienda.length, r.length);
  chequear('hayAlgoAplicado es false', !hayAlgoAplicado(CRITERIOS_VACIOS));
  chequear('contarFiltros es 0', contarFiltros(CRITERIOS_VACIOS) === 0);
}

console.log('\nBuscar por nombre — tiene que EMPEZAR con lo buscado');
{
  const buscar = (texto: string) => ids(filtrarCaballos(hacienda, { ...CRITERIOS_VACIOS, texto }));
  chequear('nombre completo', buscar('Luna') === '2');
  chequear('ignora mayúsculas', buscar('luna') === '2');
  chequear('ignora tildes: "relampago" encuentra a Relámpago', buscar('relampago') === '1');
  chequear('ignora tildes al revés: "Relámpago" con acento también', buscar('Relámpago') === '1');
  chequear('espacios de sobra no rompen', buscar('  luna  ') === '2');
  chequear('sin coincidencias devuelve vacío', buscar('Pegaso') === '');

  // El caso que pidió Tomás: la letra del medio NO trae el animal.
  chequear('"t" trae a Tormenta y a Don Trueno', buscar('t') === '3,5', buscar('t'));
  chequear('"u" NO trae a Trueno (no empieza con u)',
    !buscar('u').includes('5'), buscar('u'));
  chequear('"orment" NO trae a Tormenta (empieza con t)', buscar('orment') === '');
  chequear('"ayo" NO trae a Rayo', buscar('ayo') === '');
  chequear('"tor" sí trae a Tormenta', buscar('tor') === '3');

  // Nombres de dos palabras: cualquiera de las dos sirve de entrada.
  chequear('"don" trae a Don Trueno', buscar('don') === '5');
  chequear('"trueno" trae a Don Trueno (segunda palabra)', buscar('trueno') === '5');
  chequear('"rueno" NO lo trae (arranca en el medio)', buscar('rueno') === '');
}

console.log('\nBuscar por microchip');
{
  const buscar = (texto: string) => ids(filtrarCaballos(hacienda, { ...CRITERIOS_VACIOS, texto }));
  chequear('chip completo', buscar('111222333444555') === '1');
  chequear('chip con puntos y guiones', buscar('111.222-333 444555') === '1');
  chequear('coincidencia parcial del chip', buscar('9998887') === '2');
  chequear('un animal sin chip no rompe la comparación', buscar('111222') === '1');
  chequear('texto sin dígitos no busca en el chip', buscar('yegua') === '');
}

console.log('\nFiltros');
{
  const f = (c: Partial<typeof CRITERIOS_VACIOS>) =>
    ids(filtrarCaballos(hacienda, { ...CRITERIOS_VACIOS, ...c }));
  chequear('por sexo', f({ sexo: 'HEMBRA' }) === '2,3');
  chequear('por categoría', f({ categoria: 'PADRILLO' }) === '1,5');
  chequear('por potrero', f({ potreroId: 'pA' }) === '1,4');
  chequear('por "sin potrero"', f({ potreroId: SIN_POTRERO }) === '3,5');
  chequear('por generación', f({ generacion: 'P-24' }) === '1,3');
  chequear('dos filtros se acumulan', f({ sexo: 'HEMBRA', generacion: 'P-24' }) === '3');
  chequear('filtro + texto se acumulan', f({ sexo: 'MACHO', texto: 'rayo' }) === '4');
  chequear('combinación sin resultados', f({ sexo: 'MACHO', categoria: 'YEGUA' }) === '');
  chequear('contarFiltros no cuenta el texto',
    contarFiltros({ ...CRITERIOS_VACIOS, texto: 'luna' }) === 0);
  chequear('contarFiltros suma los selects',
    contarFiltros({ ...CRITERIOS_VACIOS, sexo: 'MACHO', generacion: 'P-24' }) === 2);
  chequear('hayAlgoAplicado detecta sólo texto',
    hayAlgoAplicado({ ...CRITERIOS_VACIOS, texto: 'a' }));
}

console.log('\nFiltro de estado (listado de bajas)');
{
  // Lista aparte: los de arriba son todos ACTIVO y este filtro sólo tiene
  // sentido sobre animales dados de baja.
  const bajas: Caballo[] = [
    caballo({ id: 'v1', nombre: 'Vendida', estado: 'VENDIDO', sexo: 'HEMBRA' }),
    caballo({ id: 'v2', nombre: 'Vendido', estado: 'VENDIDO' }),
    caballo({ id: 'm1', nombre: 'Muerto', estado: 'MUERTO' }),
    caballo({ id: 'e1', nombre: 'Borrado', estado: 'ELIMINADO' }),
  ];
  const f = (c: Partial<typeof CRITERIOS_VACIOS>) =>
    ids(filtrarCaballos(bajas, { ...CRITERIOS_VACIOS, ...c }));

  chequear('sin filtro trae las tres bajas', f({}) === 'e1,m1,v1,v2');
  chequear('separa los vendidos', f({ estado: 'VENDIDO' }) === 'v1,v2');
  chequear('separa los muertos', f({ estado: 'MUERTO' }) === 'm1');
  chequear('separa los eliminados', f({ estado: 'ELIMINADO' }) === 'e1');
  chequear('se combina con otro filtro',
    f({ estado: 'VENDIDO', sexo: 'HEMBRA' }) === 'v1');
  chequear('se combina con el texto', f({ estado: 'VENDIDO', texto: 'vendida' }) === 'v1');
  chequear('el estado cuenta como filtro puesto',
    contarFiltros({ ...CRITERIOS_VACIOS, estado: 'MUERTO' }) === 1);
  chequear('ESTADOS_INACTIVOS cubre las tres opciones del select',
    ESTADOS_INACTIVOS.length === 3, ESTADOS_INACTIVOS);
}

console.log('\nOpciones derivadas de la lista');
{
  const potreros = opcionesDePotrero(hacienda);
  chequear('un potrero por id, sin repetir', potreros.filter((o) => o.value === 'pA').length === 1);
  chequear('ordenados alfabéticamente', potreros[0].label === 'Aguada', potreros.map((o) => o.label));
  chequear('"Sin potrero" va al final',
    potreros[potreros.length - 1].value === SIN_POTRERO);
  chequear('sin animales sueltos no aparece "Sin potrero"',
    !opcionesDePotrero(hacienda.filter((c) => c.potrero_id)).some((o) => o.value === SIN_POTRERO));

  const generaciones = opcionesDeGeneracion(hacienda);
  chequear('generaciones sin repetir y ordenadas',
    generaciones.join(',') === 'P-24,P-25', generaciones);
  chequear('las vacías no entran', !generaciones.includes(''));
}

console.log('\nBordes');
{
  chequear('lista vacía no rompe', filtrarCaballos([], CRITERIOS_VACIOS).length === 0);
  chequear('texto vacío coincide con todo',
    coincideTexto({ nombre: 'X', microchip: null }, ''));
  chequear('texto de solo espacios coincide con todo',
    coincideTexto({ nombre: 'X', microchip: null }, '   '));
}

console.log(fallos === 0 ? '\nTodo OK\n' : `\n${fallos} fallas\n`);
process.exit(fallos === 0 ? 0 : 1);
