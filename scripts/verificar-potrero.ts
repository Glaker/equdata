// Ejercita la lógica pura de potreros, labores y parcelas de `src/potrero.ts`.
// No levanta la UI ni toca Supabase.
//
// Correr:
//   npx esbuild scripts/verificar-potrero.ts --bundle --platform=node \
//     --format=esm --outfile=tmp.mjs && node tmp.mjs
import {
  ACTIVIDADES_LABOR,
  CRITERIOS_LABOR_VACIOS,
  LABEL_ACTIVIDAD,
  actividadesPresentes,
  cabezasPorPotrero,
  cargaAnimal,
  crearMatcherFechaLabor,
  diasDesde,
  diasEnPotrero,
  efectoEnPotrero,
  fechasInvertidas,
  filtrarLabores,
  gastoDeLabores,
  hayFiltroLabor,
  ocupacionDelPotrero,
  textoAntiguedad,
  textoCarga,
  textoEntrada,
  tropaDelPotrero,
  ultimaLaborPorPotrero,
} from '../src/potrero';
import type { Caballo, Labor } from '../src/types';

let fallos = 0;
function chequear(nombre: string, condicion: boolean, extra: unknown = '') {
  if (condicion) {
    console.log(`  ok    ${nombre}`);
  } else {
    fallos++;
    console.log(`  FALLA ${nombre}`, extra);
  }
}

// Fechas relativas a hoy: el script tiene que pasar cualquier día del año, así
// que nada de fechas escritas a mano en los casos que dependen del calendario.
const diaLocal = (diasAtras: number): string => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - diasAtras);
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mes}-${dia}`;
};

const caballo = (p: Partial<Caballo>): Caballo => ({
  id: p.id ?? 'c1',
  nombre: p.nombre ?? 'Trueno',
  sexo: 'MACHO',
  categoria: 'PADRILLO',
  tipo_origen: 'NATURAL',
  estado: p.estado ?? 'ACTIVO',
  establecimiento_id: 'e1',
  ...p,
});

const labor = (p: Partial<Labor>): Labor => ({
  id: p.id ?? 'l1',
  potrero_id: p.potrero_id ?? 'p1',
  establecimiento_id: 'e1',
  fecha: p.fecha ?? diaLocal(0),
  actividad: p.actividad ?? 'FUMIGADA',
  ...p,
});

// ---------------------------------------------------------------------------
console.log('\nDÍAS');
// ---------------------------------------------------------------------------

chequear('hoy son 0 días', diasDesde(diaLocal(0)) === 0);
chequear('ayer es 1 día', diasDesde(diaLocal(1)) === 1);
chequear('hace 45 días', diasDesde(diaLocal(45)) === 45);

// El caso que motiva partir el string en vez de `new Date(iso)`: un DATE sin
// hora se interpreta como UTC y en Argentina cae un día para atrás.
chequear(
  'un DATE sin hora no se corre un día',
  diasDesde(diaLocal(3)) === 3,
  diasDesde(diaLocal(3)),
);
chequear(
  'un timestamp completo se recorta a su día',
  diasDesde(`${diaLocal(2)}T23:45:00.000Z`) === 2,
);

// Sin fecha va null y NUNCA 0: cero días es lo que corresponde a algo que pasó
// hoy, y si las dos cosas se muestran igual, quien lee no las puede distinguir.
chequear('sin fecha es null, no 0', diasDesde(null) === null);
chequear('string vacío es null', diasDesde('') === null);
chequear('fecha basura es null', diasDesde('no-es-una-fecha') === null);

chequear('0 días se dice "hoy"', textoAntiguedad(0) === 'hoy');
chequear('1 día se dice "ayer"', textoAntiguedad(1) === 'ayer');
chequear('2 días van en número', textoAntiguedad(2) === 'hace 2 días');
chequear('la entrada de hoy se dice "Entró hoy"', textoEntrada(0) === 'Entró hoy');
chequear('la entrada vieja va en número', textoEntrada(9) === '9 días acá');

// ---------------------------------------------------------------------------
console.log('\nDÍAS EN EL POTRERO');
// ---------------------------------------------------------------------------

chequear(
  'con potrero y fecha, cuenta los días',
  diasEnPotrero(caballo({ potrero_id: 'p1', potrero_desde: diaLocal(12) })) === 12,
);

// Un animal SIN potrero no lleva "0 días" en ninguno, lleva un guión. Es el
// mismo criterio del resto de la app: sin el dato, nunca un cero fabricado.
chequear(
  'sin potrero es null aunque tenga fecha vieja pegada',
  diasEnPotrero(caballo({ potrero_id: null, potrero_desde: diaLocal(12) })) === null,
);
chequear(
  'con potrero pero sin fecha (cargado antes de la 011) es null',
  diasEnPotrero(caballo({ potrero_id: 'p1', potrero_desde: null })) === null,
);

// ---------------------------------------------------------------------------
console.log('\nOCUPACIÓN DEL POTRERO');
// ---------------------------------------------------------------------------

// La entrada MÁS VIEJA y no la más nueva: la pregunta es hace cuánto que el
// potrero viene pastoreado, y un animal que se sumó ayer no reinicia eso.
const tropaMixta = [
  caballo({ id: 'a', potrero_id: 'p1', potrero_desde: diaLocal(90) }),
  caballo({ id: 'b', potrero_id: 'p1', potrero_desde: diaLocal(1) }),
  caballo({ id: 'c', potrero_id: 'p1', potrero_desde: diaLocal(30) }),
];
chequear(
  'la ocupación es la entrada más vieja, no la más nueva',
  ocupacionDelPotrero(tropaMixta)?.dias === 90,
  ocupacionDelPotrero(tropaMixta),
);
chequear('sin animales no hay ocupación', ocupacionDelPotrero([]) === null);
chequear(
  'si de ninguno se sabe la fecha, no se inventa un cero',
  ocupacionDelPotrero([caballo({ potrero_id: 'p1', potrero_desde: null })]) === null,
);

// ---------------------------------------------------------------------------
console.log('\nCARGA ANIMAL');
// ---------------------------------------------------------------------------

chequear('20 cabezas en 50 ha dan 0,4', cargaAnimal(20, 50) === 0.4);
chequear('se escribe con coma decimal', textoCarga(0.4) === '0,4 cab/ha');
chequear('se redondea a un decimal', textoCarga(1 / 3) === '0,3 cab/ha');

// Sin hectáreas cargadas la división no se puede hacer. Va null y la tarjeta
// muestra el conteo crudo de cabezas, que sí es cierto.
chequear('sin hectáreas no hay carga', cargaAnimal(20, null) === null);
chequear('con 0 hectáreas tampoco (no se divide por cero)', cargaAnimal(20, 0) === null);
chequear('sin animales no hay carga', cargaAnimal(0, 50) === null);

// ---------------------------------------------------------------------------
console.log('\nEFECTO DE LA LABOR SOBRE EL POTRERO');
// ---------------------------------------------------------------------------

const siembra = efectoEnPotrero('SIEMBRA', 'Alfalfa');
chequear('sembrar deja el potrero SEMBRADO', siembra?.estado === 'SEMBRADO');
chequear('sembrar guarda el cultivo', siembra?.cultivo_actual === 'Alfalfa');

const cosecha = efectoEnPotrero('COSECHA', 'Alfalfa');
chequear('cosechar devuelve el potrero a DESCANSO', cosecha?.estado === 'DESCANSO');
// Y LIMPIA el cultivo: lo que estaba sembrado ya no está. Dejarlo puesto haría
// que la tarjeta siga anunciando una pastura que se levantó el mes pasado.
chequear('cosechar limpia el cultivo', cosecha?.cultivo_actual === null);

// Las otras seis no cambian nada, y devolver null es lo que evita el UPDATE al
// pedo — mismo criterio que el `cambia: false` de `efectoEnCondicion()`.
for (const a of ACTIVIDADES_LABOR) {
  if (a === 'SIEMBRA' || a === 'COSECHA') continue;
  chequear(`${a} no cambia el estado del potrero`, efectoEnPotrero(a, 'Algo') === null);
}

// Una siembra sin cultivo cargado deja SEMBRADO igual: el estado es cierto
// aunque no se sepa de qué. El cultivo va null y no "" — la columna guarda NULL.
const siembraPelada = efectoEnPotrero('SIEMBRA', '');
chequear('sembrar sin cultivo deja SEMBRADO', siembraPelada?.estado === 'SEMBRADO');
chequear('y el cultivo vacío va como null', siembraPelada?.cultivo_actual === null);
chequear(
  'el cultivo se recorta antes de guardarse',
  efectoEnPotrero('SIEMBRA', '  Avena  ')?.cultivo_actual === 'Avena',
);

// ---------------------------------------------------------------------------
console.log('\nÚLTIMA LABOR POR POTRERO');
// ---------------------------------------------------------------------------

const labores: Labor[] = [
  labor({ id: '1', potrero_id: 'p1', fecha: diaLocal(60), actividad: 'SIEMBRA', costo: 1000 }),
  labor({ id: '2', potrero_id: 'p1', fecha: diaLocal(5), actividad: 'FUMIGADA', costo: 500, cultivo: 'Alfalfa' }),
  labor({ id: '3', potrero_id: 'p2', fecha: diaLocal(200), actividad: 'ALAMBRADO', costo: 0 }),
];
const ultimas = ultimaLaborPorPotrero(labores);
chequear('toma la labor más reciente del potrero', ultimas['p1'].id === '2');
chequear('cada potrero tiene la suya', ultimas['p2'].id === '3');
chequear('un potrero sin labores no aparece', ultimas['p3'] === undefined);

// Una labor sin potrero (fila tocada a mano) no puede tumbar el mapa de
// resultados ni aparecer bajo una clave vacía.
const conBasura = ultimaLaborPorPotrero([
  ...labores,
  labor({ id: '4', potrero_id: '', fecha: diaLocal(1) }),
  labor({ id: '5', potrero_id: 'p1', fecha: '' }),
]);
chequear('una labor sin potrero se ignora', conBasura[''] === undefined);
chequear('una labor sin fecha no se toma como la última', conBasura['p1'].id === '2');

// ---------------------------------------------------------------------------
console.log('\nFILTRO DEL HISTORIAL');
// ---------------------------------------------------------------------------

const deP1 = labores.filter((l) => l.potrero_id === 'p1');

chequear(
  'sin criterios pasa todo',
  filtrarLabores(deP1, CRITERIOS_LABOR_VACIOS).length === 2,
);
chequear('sin criterios no hay filtro puesto', !hayFiltroLabor(CRITERIOS_LABOR_VACIOS));
chequear(
  'elegir una actividad cuenta como filtro puesto',
  hayFiltroLabor({ ...CRITERIOS_LABOR_VACIOS, actividad: 'SIEMBRA' }),
);

chequear(
  'filtra por actividad',
  filtrarLabores(deP1, { ...CRITERIOS_LABOR_VACIOS, actividad: 'SIEMBRA' })[0].id === '1',
);

// El texto busca en cultivo Y en detalle: son los dos campos libres y el
// usuario no tiene por qué acordarse en cuál escribió el dato.
chequear(
  'el texto encuentra por cultivo',
  filtrarLabores(deP1, { ...CRITERIOS_LABOR_VACIOS, texto: 'alfa' })[0].id === '2',
);
chequear(
  'el texto encuentra por detalle',
  filtrarLabores(
    [labor({ id: '9', detalle: 'Con avión' })],
    { ...CRITERIOS_LABOR_VACIOS, texto: 'avion' },
  ).length === 1,
);
// Mismo buscador que el resto de la app: por COMIENZO de palabra. "vion" no
// trae "avión", igual que "u" no trae a Trueno en Hacienda.
chequear(
  'no busca por el medio de la palabra',
  filtrarLabores(
    [labor({ id: '9', detalle: 'Con avión' })],
    { ...CRITERIOS_LABOR_VACIOS, texto: 'vion' },
  ).length === 0,
);

// ---------------------------------------------------------------------------
console.log('\nRANGOS DE FECHA');
// ---------------------------------------------------------------------------

// "Últimos 30 días" son hoy y los 29 anteriores, no hoy y 30 más. El día 30 es
// el primero que queda AFUERA, y ese borde es el que se rompe solo.
const en30 = crearMatcherFechaLabor('30d');
chequear('hoy entra en los últimos 30 días', en30(diaLocal(0)));
chequear('el día 29 todavía entra', en30(diaLocal(29)));
chequear('el día 30 ya queda afuera', !en30(diaLocal(30)));
// Una labor con fecha futura (dedazo) queda afuera de un período "últimos N".
chequear('una fecha futura no entra en "últimos 30 días"', !en30(diaLocal(-1)));

const en90 = crearMatcherFechaLabor('90d');
chequear('el día 89 entra en los últimos 3 meses', en90(diaLocal(89)));
chequear('el día 90 queda afuera', !en90(diaLocal(90)));

const anio = new Date().getFullYear();
const enAnio = crearMatcherFechaLabor('anio');
chequear('el 1 de enero de este año entra', enAnio(`${anio}-01-01`));
chequear('el 31 de diciembre de este año entra', enAnio(`${anio}-12-31`));
chequear('el año pasado queda afuera', !enAnio(`${anio - 1}-12-31`));

// Rango: las dos puntas son INCLUSIVAS, que es como se lee "entre el 1 y el 31".
const entre = crearMatcherFechaLabor('rango', '2026-03-01', '2026-03-31');
chequear('el día "desde" entra', entre('2026-03-01'));
chequear('el día "hasta" entra', entre('2026-03-31'));
chequear('el día anterior al "desde" no entra', !entre('2026-02-28'));
chequear('el día siguiente al "hasta" no entra', !entre('2026-04-01'));

// Cada punta es opcional. Sin ninguna de las dos NO filtra nada, en vez de
// devolver la lista vacía apenas se elige "Entre dos fechas" y todavía no se
// cargó ninguna — eso se leería como "este potrero no tiene labores".
const sinPuntas = crearMatcherFechaLabor('rango', '', '');
chequear('"entre dos fechas" sin puntas deja pasar todo', sinPuntas('2020-01-01'));
chequear(
  'sólo con "desde" filtra por abajo',
  crearMatcherFechaLabor('rango', '2026-03-01', '')('2026-02-28') === false,
);

// Sin rango elegido no se filtra por fecha.
chequear('sin rango pasa cualquier fecha', crearMatcherFechaLabor(null)('1999-01-01'));
// Una labor sin fecha no puede colarse en un período: no se sabe cuándo fue.
chequear('una labor sin fecha no entra en un período', !en30(''));

// Dos fechas al revés dan lista vacía sin que nada lo explique. Se detecta para
// poder avisarlo, en vez de dejar la pantalla en blanco.
chequear(
  'detecta las fechas invertidas',
  fechasInvertidas({
    ...CRITERIOS_LABOR_VACIOS, rango: 'rango', desde: '2026-05-01', hasta: '2026-04-01',
  }),
);
chequear(
  'no las marca cuando están bien',
  !fechasInvertidas({
    ...CRITERIOS_LABOR_VACIOS, rango: 'rango', desde: '2026-04-01', hasta: '2026-05-01',
  }),
);
chequear(
  'con una sola punta no hay nada invertido',
  !fechasInvertidas({ ...CRITERIOS_LABOR_VACIOS, rango: 'rango', desde: '2026-05-01' }),
);

// ---------------------------------------------------------------------------
console.log('\nGASTO Y OPCIONES DEL FILTRO');
// ---------------------------------------------------------------------------

chequear('suma los costos', gastoDeLabores(deP1) === 1500);
chequear('una lista vacía gasta 0', gastoDeLabores([]) === 0);
chequear(
  'una labor sin costo no rompe la suma',
  gastoDeLabores([labor({ costo: null }), labor({ costo: 200 })]) === 200,
);

// Las opciones salen de las labores que el potrero TIENE. Una lista fija
// ofrecería "Cosecha" en un potrero donde nunca se cosechó, y esa opción da
// siempre cero resultados.
const presentes = actividadesPresentes(deP1);
chequear('sólo ofrece las actividades presentes', presentes.length === 2);
chequear('y no ofrece las que no están', !presentes.includes('COSECHA'));
// Salen en el orden canónico de ACTIVIDADES_LABOR y no en el de carga: si
// dependiera de eso, el mismo potrero ordenaría el filtro distinto cada vez.
chequear('en el orden canónico', presentes[0] === 'SIEMBRA' && presentes[1] === 'FUMIGADA');

// Toda actividad tiene etiqueta legible: en pantalla nunca va el enum crudo.
chequear(
  'todas las actividades tienen etiqueta',
  ACTIVIDADES_LABOR.every((a) => !!LABEL_ACTIVIDAD[a] && LABEL_ACTIVIDAD[a] !== a),
);

// ---------------------------------------------------------------------------
console.log('\nTROPA');
// ---------------------------------------------------------------------------

const hacienda = [
  caballo({ id: 'a', potrero_id: 'p1' }),
  caballo({ id: 'b', potrero_id: 'p1' }),
  // Un vendido que quedó apuntando al potrero en la base NO está pastando ahí.
  // Contarlo infla la carga animal, que es el número con el que se decide si
  // hay que rotar.
  caballo({ id: 'c', potrero_id: 'p1', estado: 'VENDIDO' }),
  caballo({ id: 'd', potrero_id: 'p2' }),
  caballo({ id: 'e', potrero_id: null }),
];

chequear('la tropa son sólo los activos', tropaDelPotrero(hacienda, 'p1').length === 2);
chequear('un potrero vacío da lista vacía', tropaDelPotrero(hacienda, 'p9').length === 0);

const conteo = cabezasPorPotrero(hacienda);
chequear('cuenta por potrero sin contar bajas', conteo['p1'] === 2);
chequear('y cada potrero por separado', conteo['p2'] === 1);
chequear('un animal sin potrero no cuenta en ninguno', conteo[''] === undefined);
chequear(
  'el conteo coincide con la tropa',
  conteo['p1'] === tropaDelPotrero(hacienda, 'p1').length,
);

// ---------------------------------------------------------------------------
console.log(
  fallos === 0
    ? '\n✅ Todo bien.\n'
    : `\n❌ ${fallos} chequeo${fallos === 1 ? '' : 's'} fallando.\n`,
);
process.exit(fallos === 0 ? 0 : 1);
