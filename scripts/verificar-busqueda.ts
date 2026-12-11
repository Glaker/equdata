// Ejercita la lógica pura de src/busqueda.ts sobre datos ficticios.
// No levanta la UI ni toca Supabase.
//
// Correr:
//   npx esbuild scripts/verificar-busqueda.ts --bundle --platform=node \
//     --format=esm --outfile=tmp.mjs && node tmp.mjs
import {
  CRITERIOS_VACIOS,
  SIN_NOVEDAD,
  SIN_REGISTRO,
  SIN_POTRERO,
  SIN_LOTE,
  conFavoritosArriba,
  ordenarCaballos,
  coincideTexto,
  contarFiltros,
  filtrarCaballos,
  hayAlgoAplicado,
  opcionesDeGeneracion,
  opcionesDePotrero,
  opcionesDeLote,
  opcionesDeVinculo,
  claveDeVinculo,
} from '../src/busqueda';
import { ESTADOS_INACTIVOS } from '../src/types';
import type { Orden } from '../src/busqueda';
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
  categoria: 'TRABAJO',
  tipo_origen: 'NATURAL',
  estado: 'ACTIVO',
  establecimiento_id: 'campo1',
  ...p,
} as Caballo);

const hacienda: Caballo[] = [
  caballo({
    id: '1', nombre: 'Relámpago', microchip: '111222333444555',
    sexo: 'MACHO', categoria: 'TRABAJO', generacion: 'P-24',
    potrero_id: 'pA', potrero: { id: 'pA', nombre: 'Norte' },
  }),
  caballo({
    id: '2', nombre: 'Luna', microchip: '999888777666555',
    sexo: 'HEMBRA', categoria: 'DESCANSO', generacion: 'P-25',
    potrero_id: 'pB', potrero: { id: 'pB', nombre: 'Aguada' },
  }),
  caballo({
    id: '3', nombre: 'Tormenta', microchip: null,
    sexo: 'HEMBRA', categoria: 'RECRIA', generacion: 'P-24',
    potrero_id: null, potrero: null,
  }),
  caballo({
    id: '4', nombre: 'Rayo', microchip: '555444333222111',
    sexo: 'MACHO', categoria: 'TRAINING', generacion: null,
    potrero_id: 'pA', potrero: { id: 'pA', nombre: 'Norte' },
  }),
  // Nombre de dos palabras: tiene que encontrarse por cualquiera de las dos.
  caballo({
    id: '5', nombre: 'Don Trueno', microchip: null,
    sexo: 'MACHO', categoria: 'TRABAJO', generacion: 'P-25',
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
  chequear('por categoría', f({ categoria: 'TRABAJO' }) === '1,5');
  chequear('por potrero', f({ potreroId: 'pA' }) === '1,4');
  chequear('por "sin potrero"', f({ potreroId: SIN_POTRERO }) === '3,5');
  chequear('por generación', f({ generaciones: ['P-24'] }) === '1,3');
  chequear('dos filtros se acumulan', f({ sexo: 'HEMBRA', generaciones: ['P-24'] }) === '3');
  chequear('filtro + texto se acumulan', f({ sexo: 'MACHO', texto: 'rayo' }) === '4');
  chequear('combinación sin resultados', f({ sexo: 'MACHO', categoria: 'DESCANSO' }) === '');
  chequear('contarFiltros no cuenta el texto',
    contarFiltros({ ...CRITERIOS_VACIOS, texto: 'luna' }) === 0);
  chequear('contarFiltros suma los selects',
    contarFiltros({ ...CRITERIOS_VACIOS, sexo: 'MACHO', generaciones: ['P-24'] }) === 2);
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

console.log('\nOrden');
{
  const conEdad: Caballo[] = [
    caballo({ id: 'v', nombre: 'Viejo', fecha_nacimiento: '2010-01-01' }),
    caballo({ id: 'j', nombre: 'Joven', fecha_nacimiento: '2024-06-01' }),
    caballo({ id: 'm', nombre: 'Medio', fecha_nacimiento: '2018-03-15' }),
    caballo({ id: 's', nombre: 'Anonimo', fecha_nacimiento: null }),
  ];
  const orden = (o: Orden) => ordenarCaballos(conEdad, o).map((c) => c.id).join(',');

  chequear('por nombre, alfabético', orden('nombre') === 's,j,m,v', orden('nombre'));
  chequear('más viejos primero', orden('masViejos') === 'v,m,j,s', orden('masViejos'));
  chequear('más jóvenes primero', orden('masJovenes') === 'j,m,v,s', orden('masJovenes'));

  // El borde que arruina la lista: sin fecha, ordenado como cadena vacía,
  // el animal quedaría PRIMERO en "más viejos" — la app diría que el más
  // viejo del campo es uno del que no sabemos nada.
  chequear('sin fecha va al final en "más viejos"', orden('masViejos').endsWith('s'));
  chequear('sin fecha va al final TAMBIÉN en "más jóvenes"', orden('masJovenes').endsWith('s'));

  chequear('no muta la lista original', conEdad[0].id === 'v');
  chequear('lista vacía no rompe', ordenarCaballos([], 'masViejos').length === 0);
}

console.log('\nFavoritos');
{
  const lista: Caballo[] = [
    caballo({ id: 'a', nombre: 'Alfa', fecha_nacimiento: '2020-01-01' }),
    caballo({ id: 'b', nombre: 'Beta', fecha_nacimiento: '2012-01-01' }),
    caballo({ id: 'c', nombre: 'Gama', fecha_nacimiento: '2023-01-01' }),
  ];
  const con = (favs: string[], o: Orden) =>
    conFavoritosArriba(lista, favs, o).map((c) => c.id).join(',');

  chequear('sin favoritos ordena normal', con([], 'masViejos') === 'b,a,c', con([], 'masViejos'));
  chequear('el favorito sube al tope', con(['c'], 'masViejos') === 'c,b,a', con(['c'], 'masViejos'));

  // Lo que pidió Tomás: cambiar el orden NO tiene que mover a los favoritos.
  chequear('el favorito queda arriba con cualquier orden',
    con(['c'], 'masJovenes').startsWith('c') && con(['c'], 'nombre').startsWith('c'));
  chequear('el resto sí cambia con el orden',
    con(['c'], 'masViejos') === 'c,b,a' && con(['c'], 'masJovenes') === 'c,a,b',
    con(['c'], 'masJovenes'));

  chequear('varios favoritos van entre ellos por nombre, no por edad',
    con(['b', 'c'], 'masViejos') === 'b,c,a', con(['b', 'c'], 'masViejos'));
  chequear('un favorito que no está en la lista se ignora',
    con(['zzz'], 'nombre') === 'a,b,c');
  // Con TODOS marcados no hay nada que separar, así que manda el orden
  // elegido. Es el caso de "Sólo favoritos": si se forzara el alfabético, el
  // botón de ordenar dejaría de hacer efecto justo ahí.
  chequear('todos favoritos: manda el orden elegido, no el alfabético',
    con(['a', 'b', 'c'], 'masJovenes') === con([], 'masJovenes'),
    con(['a', 'b', 'c'], 'masJovenes'));

  console.log('\nFiltro "Sólo favoritos"');
  {
    const soloFav = { ...CRITERIOS_VACIOS, soloFavoritos: true };
    const ids2 = (cs: typeof lista) => cs.map((c) => c.id).join(',');

    chequear('deja sólo los marcados',
      ids2(filtrarCaballos(lista, soloFav, ['a', 'c'])) === 'a,c',
      ids2(filtrarCaballos(lista, soloFav, ['a', 'c'])));
    chequear('sin ninguno marcado no queda nada',
      filtrarCaballos(lista, soloFav, []).length === 0);
    chequear('apagado no filtra nada',
      filtrarCaballos(lista, CRITERIOS_VACIOS, ['a']).length === lista.length);

    // Se combina con el resto, no los reemplaza.
    const favYHembra = { ...soloFav, sexo: 'HEMBRA' as const };
    const r = filtrarCaballos(lista, favYHembra, ['a', 'b', 'c']);
    chequear('se combina con los otros filtros',
      r.every((c) => c.sexo === 'HEMBRA') && r.length < lista.length, ids2(r));

    chequear('cuenta como filtro puesto', contarFiltros(soloFav) === 1);
    chequear('y "Limpiar todo" lo apaga', CRITERIOS_VACIOS.soloFavoritos === false);
  }

  // Los filtros SÍ los afectan: la lista llega ya filtrada, así que un
  // favorito que no pasa el filtro simplemente no está.
  const soloHembras = filtrarCaballos(lista, { ...CRITERIOS_VACIOS, sexo: 'HEMBRA' });
  chequear('un favorito que no pasa el filtro no aparece',
    conFavoritosArriba(soloHembras, ['a'], 'nombre').length === 0,
    soloHembras.length);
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

  // Texto libre: la misma generación escrita distinto es UNA opción, y el
  // filtro la encuentra escrita de cualquiera de las formas.
  const mezclada = [
    ...hacienda,
    caballo({ id: '6', nombre: 'Brisa', microchip: null, sexo: 'HEMBRA',
      categoria: 'RECRIA', generacion: 'p-24 ', potrero_id: null, potrero: null }),
  ];
  const gm = opcionesDeGeneracion(mezclada);
  chequear('"p-24 " y "P-24" son una sola opción, con la escritura más usada',
    gm.join(',') === 'P-24,P-25', gm);
  chequear('el filtro de generación no distingue mayúsculas ni espacios',
    ids(filtrarCaballos(mezclada, { ...CRITERIOS_VACIOS, generaciones: ['P-24'] })) === '1,3,6');
  chequear('…en los dos sentidos',
    ids(filtrarCaballos(mezclada, { ...CRITERIOS_VACIOS, generaciones: ['p-24'] })) === '1,3,6');
}

console.log('\nLote');
{
  // Dos en "Yeguas de cría", uno en "Padrillos", el resto sin lote.
  const conLotes = hacienda.map((c) => (
    c.id === '2' || c.id === '3' ? { ...c, lote_id: 'l1', lote: { id: 'l1', nombre: 'Yeguas de cría' } }
      : c.id === '1' ? { ...c, lote_id: 'l2', lote: { id: 'l2', nombre: 'Padrillos' } }
        : { ...c, lote_id: null, lote: null }
  ));
  const fl = (loteId: string) => ids(filtrarCaballos(conLotes, { ...CRITERIOS_VACIOS, loteId }));
  chequear('por lote', fl('l1') === '2,3');
  chequear('por "sin lote"', fl(SIN_LOTE) === '4,5');
  chequear('cuenta como filtro puesto', contarFiltros({ ...CRITERIOS_VACIOS, loteId: 'l1' }) === 1);

  const op = opcionesDeLote(conLotes);
  chequear('opciones ordenadas y "Sin lote" al final',
    op.map((o) => o.label).join(',') === 'Padrillos,Yeguas de cría,Sin lote', op);
  // Con nadie en un lote, la única opción sería la que trae a todos: no se
  // ofrece nada y el desplegable queda deshabilitado.
  chequear('sin ningún lote no hay opciones', opcionesDeLote(hacienda).length === 0);
}

console.log('\nBordes');
{
  chequear('lista vacía no rompe', filtrarCaballos([], CRITERIOS_VACIOS).length === 0);
  chequear('texto vacío coincide con todo',
    coincideTexto({ nombre: 'X', microchip: null }, ''));
  chequear('texto de solo espacios coincide con todo',
    coincideTexto({ nombre: 'X', microchip: null }, '   '));
}

console.log('\nFiltro de condición');
{
  const conCondicion: Caballo[] = [
    caballo({ id: 'a', nombre: 'Sana', sexo: 'HEMBRA', condiciones: [] }),
    caballo({ id: 'b', nombre: 'Sana también', sexo: 'HEMBRA', condiciones: [] }),
    caballo({ id: 'c', nombre: 'Enferma', sexo: 'HEMBRA', condiciones: ['ENFERMO'] }),
    caballo({ id: 'd', nombre: 'Lisiado', sexo: 'MACHO', condiciones: ['LESIONADO'] }),
    // Los animales cargados ANTES de la migración no traen la columna: llegan
    // con `undefined`, no con un array vacío. Cuentan como sin novedad.
    caballo({ id: 'e', nombre: 'Viejo', sexo: 'MACHO' }),
    // El caso que importa: tiene DOS. Tiene que salir por las dos búsquedas.
    caballo({
      id: 'f', nombre: 'Enferma y lesionada', sexo: 'HEMBRA',
      condiciones: ['ENFERMO', 'LESIONADO'],
    }),
  ];
  const f = (c: Partial<typeof CRITERIOS_VACIOS>) =>
    ids(filtrarCaballos(conCondicion, { ...CRITERIOS_VACIOS, ...c }));

  chequear('sin filtro entran todos', f({}) === 'a,b,c,d,e,f');
  // Filtra por PERTENENCIA, no por igualdad: la que tiene las dos tiene que
  // aparecer en las dos listas. Con una comparación por igual, el animal que
  // más importa vigilar era justo el que no salía en ninguna.
  chequear('por enfermo trae también a la que además está lesionada',
    f({ condicion: 'ENFERMO' }) === 'c,f', f({ condicion: 'ENFERMO' }));
  chequear('por lesionado trae también a la que además está enferma',
    f({ condicion: 'LESIONADO' }) === 'd,f');
  // El borde: `undefined` de una fila vieja entra igual que un array vacío.
  chequear('"sin novedad" agarra el vacío Y el undefined',
    f({ condicion: SIN_NOVEDAD }) === 'a,b,e');
  chequear('la condición cuenta como un filtro puesto',
    contarFiltros({ ...CRITERIOS_VACIOS, condicion: 'ENFERMO' }) === 1);
  chequear('"sin novedad" también cuenta como filtro puesto',
    contarFiltros({ ...CRITERIOS_VACIOS, condicion: SIN_NOVEDAD }) === 1);
  chequear('con la condición puesta, hayAlgoAplicado es true',
    hayAlgoAplicado({ ...CRITERIOS_VACIOS, condicion: 'ENFERMO' }));
}

console.log('\nFiltro de estado reproductivo');
{
  // La preñez salió de `condiciones` en la migración 016. Estos casos son los
  // que garantizan que "traeme las preñadas" siga siendo posible: era una
  // consulta real que el rediseño podía haber hecho desaparecer sin que nada
  // avisara.
  const yeguas: Caballo[] = [
    caballo({ id: 'a', nombre: 'Sin revisar', sexo: 'HEMBRA' }),
    caballo({ id: 'b', nombre: 'Preñada', sexo: 'HEMBRA', estado_reproductivo: 'PREÑADA' }),
    caballo({ id: 'c', nombre: 'Vacía', sexo: 'HEMBRA', estado_reproductivo: 'VACIA' }),
    caballo({
      id: 'd', nombre: 'En servicio', sexo: 'HEMBRA', estado_reproductivo: 'EN_SERVICIO',
    }),
    // El caso que se rompió al mudar la preñez de columna: preñada Y enferma.
    // Tiene que salir por las dos búsquedas, cada una desde su columna.
    caballo({
      id: 'e', nombre: 'Preñada y enferma', sexo: 'HEMBRA',
      estado_reproductivo: 'PREÑADA', condiciones: ['ENFERMO'],
    }),
  ];
  const f = (c: Partial<typeof CRITERIOS_VACIOS>) =>
    ids(filtrarCaballos(yeguas, { ...CRITERIOS_VACIOS, ...c }));

  chequear('por preñada trae también a la que además está enferma',
    f({ estadoReproductivo: 'PREÑADA' }) === 'b,e', f({ estadoReproductivo: 'PREÑADA' }));
  chequear('y por enferma sigue saliendo la preñada',
    f({ condicion: 'ENFERMO' }) === 'e');
  chequear('los dos filtros a la vez se cruzan',
    f({ estadoReproductivo: 'PREÑADA', condicion: 'ENFERMO' }) === 'e');
  chequear('por vacía', f({ estadoReproductivo: 'VACIA' }) === 'c');
  chequear('por en servicio', f({ estadoReproductivo: 'EN_SERVICIO' }) === 'd');
  // "Sin registro" NO es lo mismo que "vacía": una yegua que nadie revisó no
  // fue declarada vacía por nadie. Sin esta opción, "las que faltan revisar"
  // no se podía pedir de ninguna forma.
  chequear('"sin registro" trae sólo a la que nadie revisó',
    f({ estadoReproductivo: SIN_REGISTRO }) === 'a');
  chequear('y no se confunde con "vacía"',
    f({ estadoReproductivo: SIN_REGISTRO }) !== f({ estadoReproductivo: 'VACIA' }));
  chequear('cuenta como un filtro puesto',
    contarFiltros({ ...CRITERIOS_VACIOS, estadoReproductivo: 'PREÑADA' }) === 1
    && contarFiltros({ ...CRITERIOS_VACIOS, estadoReproductivo: SIN_REGISTRO }) === 1);
}

console.log('\nFiltro de calificación');
{
  const calificados: Caballo[] = [
    caballo({ id: 'a', nombre: 'Sin calificar' }),
    caballo({ id: 'b', nombre: 'Buena', calificacion: 'A' }),
    caballo({ id: 'c', nombre: 'Regular', calificacion: 'C' }),
    caballo({ id: 'd', nombre: 'Otra A', calificacion: 'A' }),
  ];
  const f = (c: Partial<typeof CRITERIOS_VACIOS>) =>
    ids(filtrarCaballos(calificados, { ...CRITERIOS_VACIOS, ...c }));

  chequear('por A trae las dos', f({ calificacion: 'A' }) === 'b,d');
  chequear('por C trae una', f({ calificacion: 'C' }) === 'c');
  // NULL no es una E: el que falta calificar no puede aparecer como el peor.
  chequear('"sin calificar" trae sólo al que no tiene',
    f({ calificacion: SIN_REGISTRO }) === 'a');
  chequear('y no sale como si fuera una E',
    f({ calificacion: 'E' }) === '');
  chequear('cuenta como un filtro puesto',
    contarFiltros({ ...CRITERIOS_VACIOS, calificacion: 'A' }) === 1);
}

console.log('\nVarias generaciones, padre, madre y fecha de nacimiento (11/12/2026)');
{
  // "Los hijos de Suspiro nacidos en el 23, 24 y 25": la consulta tipo del
  // relevamiento. Suspiro es del campo; "Bandido" es un padrillo de afuera.
  const cria: Caballo[] = [
    caballo({ id: 'suspiro', nombre: 'Suspiro', generacion: 'P-15' }),
    caballo({ id: 'h1', nombre: 'Hijo 23', generacion: 'P-23', fecha_nacimiento: '2023-10-01',
      padre_id: 'suspiro', padre: { id: 'suspiro', nombre: 'Suspiro' }, madre_nombre: 'Gitana' }),
    caballo({ id: 'h2', nombre: 'Hija 24', sexo: 'HEMBRA', generacion: 'p-24', fecha_nacimiento: '2024-11-15',
      padre_id: 'suspiro', padre: { id: 'suspiro', nombre: 'Suspiro' } }),
    caballo({ id: 'h3', nombre: 'Hijo 26', generacion: 'P-26', fecha_nacimiento: '2026-09-01',
      padre_id: 'suspiro', padre: { id: 'suspiro', nombre: 'Suspiro' } }),
    caballo({ id: 'h4', nombre: 'Otro 24', generacion: 'P-24', fecha_nacimiento: null,
      padre_nombre: 'Bandido', madre_nombre: 'gitana ' }),
    caballo({ id: 'h5', nombre: 'Otro 25', generacion: 'P-25', fecha_nacimiento: '2025-12-30',
      padre_nombre: ' bandido' }),
    // Mismo padre de afuera escrito igual que h4: la opción toma la escritura
    // más usada, como las generaciones.
    caballo({ id: 'h6', nombre: 'Otro 20', generacion: 'P-20', padre_nombre: 'Bandido' }),
  ];
  const f = (c: Partial<typeof CRITERIOS_VACIOS>) =>
    ids(filtrarCaballos(cria, { ...CRITERIOS_VACIOS, ...c }));

  chequear('varias generaciones: alcanza con UNA de ellas',
    f({ generaciones: ['P-23', 'P-24', 'P-25'] }) === 'h1,h2,h4,h5', f({ generaciones: ['P-23', 'P-24', 'P-25'] }));
  chequear('la lista vacía de generaciones no filtra', f({ generaciones: [] }) === ids(cria));
  chequear('"los hijos de Suspiro nacidos en el 23, 24 y 25"',
    f({ padre: 'id:suspiro', generaciones: ['P-23', 'P-24', 'P-25'] }) === 'h1,h2');
  chequear('el padre del campo se filtra por id', claveDeVinculo(cria[1], 'padre') === 'id:suspiro');
  chequear('el padre de afuera se filtra por nombre normalizado ("Bandido" = " bandido")',
    f({ padre: 'nombre:bandido' }) === 'h4,h5,h6');
  chequear('la madre de afuera también ("Gitana" = "gitana ")', f({ madre: 'nombre:gitana' }) === 'h1,h4');
  chequear('sin padre cargado no hay clave', claveDeVinculo(cria[0], 'padre') === null);

  const op = opcionesDeVinculo(cria, 'padre');
  chequear('opciones de padre: una por padre, el de afuera marcado',
    op.map((o) => o.label).join('|') === 'Bandido (otro campo)|Suspiro', op);
  chequear('el que no tiene hijos a la vista no se ofrece',
    opcionesDeVinculo(cria, 'madre').length === 1);

  chequear('nacidos entre dos fechas, las dos incluidas',
    f({ nacidoDesde: '2023-10-01', nacidoHasta: '2024-11-15' }) === 'h1,h2');
  chequear('sólo "desde"', f({ nacidoDesde: '2025-01-01' }) === 'h3,h5');
  chequear('sólo "hasta"', f({ nacidoHasta: '2023-12-31' }) === 'h1');
  // Sin fecha de nacimiento no se sabe si nació en el rango: afuera.
  chequear('un animal sin fecha de nacimiento NO entra en un rango',
    !f({ nacidoDesde: '2000-01-01' }).includes('h4'));

  chequear('contarFiltros: tres generaciones son UN filtro',
    contarFiltros({ ...CRITERIOS_VACIOS, generaciones: ['P-23', 'P-24', 'P-25'] }) === 1);
  chequear('contarFiltros: el rango de nacimiento es UN filtro aunque tenga dos puntas',
    contarFiltros({ ...CRITERIOS_VACIOS, nacidoDesde: '2023-01-01', nacidoHasta: '2024-01-01' }) === 1);
  chequear('contarFiltros: padre y madre suman uno cada uno',
    contarFiltros({ ...CRITERIOS_VACIOS, padre: 'id:x', madre: 'nombre:y' }) === 2);
}

console.log(fallos === 0 ? '\nTodo OK\n' : `\n${fallos} fallas\n`);
process.exit(fallos === 0 ? 0 : 1);
