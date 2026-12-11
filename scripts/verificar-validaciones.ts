// Ejercita los esquemas de src/validaciones.ts sobre datos ficticios.
// No levanta React ni toca Supabase.
//
// Correr:
//   npx esbuild scripts/verificar-validaciones.ts --bundle --platform=node \
//     --format=esm --outfile=tmp.mjs && node tmp.mjs
import {
  CATEGORIAS,
  TIPOS_POR_SEXO,
  erroresDuplicados,
  esquemaCaballo,
  esquemaCredenciales,
  esquemaDatosBienvenida,
  esquemaEmailNuevo,
  esquemaEstablecimiento,
  esquemaEvento,
  esquemaMovimiento,
  esquemaPasswordNueva,
  esquemaPerfil,
  esquemaPotrero,
  esquemaTarea,
  validar,
} from '../src/validaciones';
import {
  DIGITOS_RENSPA, formatearRenspa, inicialesDe, microchipCorto, nombreParaMostrar,
  tituloPestana,
} from '../src/formato';
import { PELAJES } from '../src/types';

let fallos = 0;
function chequear(nombre: string, condicion: boolean, extra: unknown = '') {
  if (condicion) {
    console.log(`  ok    ${nombre}`);
  } else {
    fallos++;
    console.log(`  FALLA ${nombre}`, extra);
  }
}

// Los de la genealogía se fueron con `erroresGenealogia`: los vínculos ya no
// pasan por el esquema, se resuelven contra la lista de caballos y tienen su
// propio script (verificar-genealogia.ts).
const UUID_C = '33333333-3333-4333-8333-333333333333';

/**
 * Caballo completo y válido. Con TODOS los campos obligatorios, el camino
 * feliz ya no puede tener ningún vacío: cada chequeo de abajo parte de acá y
 * rompe un solo campo por vez.
 */
const caballoBase = {
  nombre: '  Trueno  ',
  sexo: 'MACHO',
  categoria: 'TRABAJO',
  tipo: 'PADRILLO',
  calificacion: 'A',
  tipo_origen: 'NATURAL',
  fecha_nacimiento: `${new Date().getFullYear() - 2}-03-15`,
  pelaje: 'ALAZAN',
  raza: 'Criollo',
  generacion: 'P-24',
  microchip: '111222333444555',
  notas: '',
  potrero_id: UUID_C,
  // Los tres campos propios del origen (migración 020). Van en el base con
  // algo cargado para que cada chequeo pueda vaciarlos de a uno.
  centro_transferencia: 'Centro Los Álamos',
  receptora_pelaje: 'TORDILLO',
  origen_notas: 'Transferencia sin novedad.',
};

console.log('\nCaballo — camino feliz');
{
  const r = validar(esquemaCaballo, caballoBase);
  chequear('un caballo mínimo válido pasa', r.ok, r.ok ? '' : r.errores);
  if (r.ok) {
    chequear('recorta el nombre', r.datos.nombre === 'Trueno', r.datos.nombre);
    chequear('el pelaje llega completo', r.datos.pelaje === 'ALAZAN', r.datos.pelaje);
    chequear('la fecha llega completa', r.datos.fecha_nacimiento !== null);
    chequear('las observaciones SIGUEN siendo opcionales', r.datos.notas === null);
  }
}

console.log('\nCaballo — obligatorios');
{
  const r = validar(esquemaCaballo, { ...caballoBase, nombre: '   ', sexo: '', categoria: '' });
  chequear('falla', !r.ok);
  if (!r.ok) {
    chequear('devuelve LOS TRES errores de una', Object.keys(r.errores).length === 3, r.errores);
    chequear('indexa por nombre de campo', r.errores.sexo === 'El sexo es obligatorio.', r.errores);
    chequear('distingue "falta" de "inválido"', r.errores.nombre === 'El nombre es obligatorio.');
  }
}
{
  const r = validar(esquemaCaballo, { ...caballoBase, categoria: 'DRAGON' });
  chequear('una categoría inexistente se rechaza', !r.ok);
}

console.log('\nCaballo — microchip');
{
  const r = validar(esquemaCaballo, { ...caballoBase, microchip: '12345678901234' });
  chequear('14 dígitos se rechaza', !r.ok, r.ok ? '' : r.errores);
}
{
  const r = validar(esquemaCaballo, { ...caballoBase, microchip: '123-456.789 012345' });
  chequear('acepta separadores', r.ok, r.ok ? '' : r.errores);
  if (r.ok) {
    chequear('y guarda sólo los dígitos', r.datos.microchip === '123456789012345', r.datos.microchip);
  }
}
{
  // La raza NO cambia si el microchip hace falta, y ya no lo hace para
  // ninguna. Hubo dos reglas antes: primero Criollo y Mestizo estaban
  // exceptuados, después el chip pasó a ser obligatorio para todos. Desde el
  // 27/08/2026 es opcional para todos — lo que importa es que la raza no vuelva
  // a entrar en la decisión, que es de donde salía la confusión.
  for (const raza of ['Árabe', 'Criollo', '  MESTIZO ']) {
    chequear(`${raza.trim()} sin microchip pasa`,
      validar(esquemaCaballo, { ...caballoBase, raza, microchip: '' }).ok);
  }
}

console.log('\nCaballo — el TIPO depende del sexo (la categoría ya no)');
{
  // Los cuatro tipos del dominio repartidos entre los dos sexos, sin faltantes
  // ni superposición.
  const todos = [...TIPOS_POR_SEXO.MACHO, ...TIPOS_POR_SEXO.HEMBRA];
  chequear('la tabla cubre los 4 tipos sin repetir',
    todos.length === 4 && new Set(todos).size === 4, todos);

  for (const t of TIPOS_POR_SEXO.MACHO) {
    chequear(`MACHO + ${t} pasa`,
      validar(esquemaCaballo, { ...caballoBase, sexo: 'MACHO', tipo: t }).ok);
    const r = validar(esquemaCaballo, { ...caballoBase, sexo: 'HEMBRA', tipo: t });
    chequear(`HEMBRA + ${t} se rechaza`, !r.ok);
    if (!r.ok) chequear(`  y el error va al campo tipo`, 'tipo' in r.errores);
  }
  for (const t of TIPOS_POR_SEXO.HEMBRA) {
    chequear(`HEMBRA + ${t} pasa`,
      validar(esquemaCaballo, { ...caballoBase, sexo: 'HEMBRA', tipo: t }).ok);
    chequear(`MACHO + ${t} se rechaza`,
      !validar(esquemaCaballo, { ...caballoBase, sexo: 'MACHO', tipo: t }).ok);
  }

  // La categoría dejó de depender del sexo en la migración 016: una yegua
  // también entra en training y también descansa. Sin este chequeo, alguien
  // podría volver a atarlas sin que nada avise.
  for (const cat of CATEGORIAS) {
    chequear(`${cat} vale para MACHO y para HEMBRA`,
      validar(esquemaCaballo, {
        ...caballoBase, sexo: 'MACHO', tipo: 'PADRILLO', categoria: cat,
      }).ok
      && validar(esquemaCaballo, {
        ...caballoBase, sexo: 'HEMBRA', tipo: 'MANADA', categoria: cat,
      }).ok);
  }
}

console.log('\nCaballo — la calificación es OPCIONAL');
{
  // La segunda excepción a "todos los campos del alta son obligatorios",
  // después de las observaciones: a un potrillo al pie nadie le puede poner
  // todavía una A.
  const r = validar(esquemaCaballo, { ...caballoBase, calificacion: '' });
  chequear('sin calificación pasa', r.ok, r.ok ? '' : r.errores);
  // Vacío tiene que llegar a la base como NULL y no como "": la diferencia
  // entre "sin calificar" y una cadena vacía tiene que sobrevivir al guardado.
  if (r.ok) chequear('  y el vacío se guarda como NULL', r.datos.calificacion === null);

  chequear('una calificación inventada se rechaza',
    !validar(esquemaCaballo, { ...caballoBase, calificacion: 'Z' }).ok);
  for (const c of ['A', 'B', 'C', 'D', 'E']) {
    chequear(`${c} pasa`, validar(esquemaCaballo, { ...caballoBase, calificacion: c }).ok);
  }
}

console.log('\nCaballo — fechas');
{
  const anioActual = new Date().getFullYear();
  const enAnio = (a: number) => `${a}-03-15`;

  chequear('nacimiento del año pasado pasa',
    validar(esquemaCaballo, { ...caballoBase, fecha_nacimiento: enAnio(anioActual - 1) }).ok);
  chequear('nacimiento de hace 20 años pasa (borde)',
    validar(esquemaCaballo, { ...caballoBase, fecha_nacimiento: enAnio(anioActual - 20) }).ok);
  chequear('nacimiento de hace 21 años se rechaza',
    !validar(esquemaCaballo, { ...caballoBase, fecha_nacimiento: enAnio(anioActual - 21) }).ok);
  chequear('nacimiento en el futuro se rechaza',
    !validar(esquemaCaballo, { ...caballoBase, fecha_nacimiento: enAnio(anioActual + 1) }).ok);
  chequear('el dedazo del año (3025) se atrapa',
    !validar(esquemaCaballo, { ...caballoBase, fecha_nacimiento: '3025-03-15' }).ok);
  chequear('formato no ISO se rechaza',
    !validar(esquemaCaballo, { ...caballoBase, fecha_nacimiento: '15/03/2020' }).ok);
}

console.log('\nCaballo — qué es obligatorio y qué no');
{
  const sinEl = (campo: string) =>
    validar(esquemaCaballo, { ...caballoBase, [campo]: '' });

  // Lo obligatorio quedó en lo que IDENTIFICA y CLASIFICA al animal. Todo lo
  // demás se completa después: un animal que entra al campo un sábado a la
  // tarde tiene que poder quedar cargado aunque falte el pelaje o nadie tenga
  // el lector de chips a mano.
  for (const campo of ['nombre', 'sexo', 'categoria', 'tipo', 'generacion']) {
    const r = sinEl(campo);
    chequear(`${campo} vacío se rechaza`, !r.ok, r.ok ? 'PASÓ' : '');
    if (!r.ok) {
      chequear(`  y el error se cuelga de ${campo}`, campo in r.errores, r.errores);
    }
  }

  // Los que dejaron de ser obligatorios el 27/08/2026.
  for (const campo of ['microchip', 'pelaje', 'raza', 'tipo_origen',
                       'fecha_nacimiento', 'notas',
                       'centro_transferencia', 'receptora_pelaje', 'origen_notas']) {
    const r = sinEl(campo);
    chequear(`${campo} vacío PASA`, r.ok, r.ok ? '' : r.errores);
    // El vacío tiene que llegar a la base como NULL y no como "": "no se
    // cargó el pelaje" y "el pelaje es la cadena vacía" son cosas distintas, y
    // en el microchip además hace que dos animales sin chip no se lean como el
    // mismo al buscar duplicados.
    if (r.ok) {
      chequear(`  y se guarda como NULL`,
        (r.datos as Record<string, unknown>)[campo] === null,
        (r.datos as Record<string, unknown>)[campo]);
    }
  }

  // Se puede cargar un animal con SÓLO lo obligatorio. Es el caso del alta
  // apurada, y el que justifica todo el cambio.
  const minimo = validar(esquemaCaballo, {
    ...caballoBase,
    microchip: '', pelaje: '', raza: '', tipo_origen: '', notas: '',
    fecha_nacimiento: '', potrero_id: null,
    centro_transferencia: '', receptora_pelaje: '', origen_notas: '',
  });
  chequear('un animal con SÓLO lo obligatorio pasa', minimo.ok,
    minimo.ok ? '' : minimo.errores);
}

console.log('\nCaballo — opcional NO es "sin reglas"');
{
  // Lo que se carga se sigue validando igual. Aflojar la obligatoriedad no
  // puede aflojar el formato: un microchip de 8 dígitos no sirve para
  // identificar a nadie, y un número adentro del pelaje sigue siendo un dedazo.
  const r = validar(esquemaCaballo, { ...caballoBase, microchip: '12345' });
  chequear('un microchip corto se rechaza', !r.ok);
  if (!r.ok) chequear('  y el error se cuelga de microchip', 'microchip' in r.errores);

  chequear('un microchip de 15 dígitos pasa',
    validar(esquemaCaballo, { ...caballoBase, microchip: '111222333444555' }).ok);
  // Se guarda normalizado: el mismo chip con y sin puntuación es el mismo chip,
  // y de eso depende que el control de duplicados sirva para algo.
  const conPuntos = validar(esquemaCaballo, { ...caballoBase, microchip: '111.222.333.444-555' });
  chequear('se guarda sin puntos ni guiones',
    conPuntos.ok && conPuntos.datos.microchip === '111222333444555',
    conPuntos.ok ? conPuntos.datos.microchip : conPuntos.errores);

  // El pelaje es una lista CERRADA desde la migración 020: opcional es "podés
  // no elegir", no "podés mandar cualquier cosa". Escrito a mano, "Alazan",
  // "alazán" y "Al." eran tres pelajes distintos para la base y ninguno se
  // podía contar ni filtrar.
  chequear('un pelaje que no está en la nomenclatura se rechaza',
    !validar(esquemaCaballo, { ...caballoBase, pelaje: 'Alazán' }).ok);
  chequear('  y uno inventado también',
    !validar(esquemaCaballo, { ...caballoBase, pelaje: 'MARCIANO' }).ok);
  for (const pelaje of PELAJES) {
    chequear(`  ${pelaje} pasa`,
      validar(esquemaCaballo, { ...caballoBase, pelaje }).ok);
  }
  // El de la RECEPTORA usa la MISMA nomenclatura: son la misma clase de dato y
  // tienen que poder compararse.
  chequear('el pelaje de la receptora sale de la misma lista',
    validar(esquemaCaballo, { ...caballoBase, receptora_pelaje: 'TORDILLO' }).ok
    && !validar(esquemaCaballo, { ...caballoBase, receptora_pelaje: 'Tordillo' }).ok);
  // El CENTRO sí admite números: "Haras El 25" es un nombre de establecimiento
  // legítimo, a diferencia de un pelaje con un dígito adentro.
  chequear('el centro puede tener números',
    validar(esquemaCaballo, { ...caballoBase, centro_transferencia: 'Haras El 25' }).ok);
  chequear('una raza con números también',
    !validar(esquemaCaballo, { ...caballoBase, raza: 'Criollo 2' }).ok);
  chequear('un origen inventado se rechaza',
    !validar(esquemaCaballo, { ...caballoBase, tipo_origen: 'MARCIANO' }).ok);

  // La ventana de 20 años sigue firme para lo que SÍ se carga: un año fuera de
  // rango es un dedazo, no un animal.
  chequear('una fecha con formato roto se rechaza',
    !validar(esquemaCaballo, { ...caballoBase, fecha_nacimiento: '15/03/2024' }).ok);
  chequear('un año absurdo se rechaza aunque la fecha sea opcional',
    !validar(esquemaCaballo, { ...caballoBase, fecha_nacimiento: '1804-03-15' }).ok);
  // Y el caso que la obligatoriedad dejaba SIN salida: un animal comprado de
  // más de 20 años. Antes no se podía cargar de ninguna manera —la fecha era
  // obligatoria y su año real caía fuera de la ventana—, así que la única
  // opción era inventar una. Ahora se carga sin fecha, que es la verdad.
  const anioViejo = new Date().getFullYear() - 25;
  chequear(`un animal de 25 años NO se puede cargar con su fecha real`,
    !validar(esquemaCaballo, {
      ...caballoBase, fecha_nacimiento: `${anioViejo}-03-15`,
    }).ok);
  chequear('  pero SÍ se puede cargar sin fecha',
    validar(esquemaCaballo, { ...caballoBase, fecha_nacimiento: '' }).ok);
}

console.log('\nCaballo — la genealogía es OPCIONAL, el potrero no');
{
  // La regla se dio vuelta el 27/08/2026. Antes padre y madre eran siempre
  // obligatorios, con la consecuencia —anotada como aceptada— de que en un
  // campo sin animales no se podía dar de alta el primero. El caso apareció de
  // verdad y ahí quedó claro que la regla no protegía la genealogía: impedía
  // que existiera.
  // EL chequeo de esta sección: es el caso que estaba bloqueado y por el que
  // se cambió la regla. Si alguien vuelve a exigir la genealogía, rompe acá.
  const primero = validar(esquemaCaballo, { ...caballoBase, potrero_id: null });
  chequear('un campo recién creado SÍ puede cargar el primer animal',
    primero.ok, primero.ok ? '' : primero.errores);

  // El potrero también dejó de ser obligatorio (27/08/2026): si el campo
  // todavía no tiene ninguno cargado, el alta no puede quedar trabada por eso.
  chequear('el potrero tampoco es obligatorio',
    validar(esquemaCaballo, { ...caballoBase, potrero_id: null }).ok);

  // Cada tipo de origen pasa sin ninguna genealogía cargada: ninguno de los
  // tres puede quedar bloqueado por un vínculo vacío. Los vínculos NO están en
  // el esquema —se resuelven contra la lista de caballos, en genealogia.ts—,
  // así que acá lo que se verifica es que su ausencia no rompa nada.
  for (const origen of ['NATURAL', 'EMBRION', 'CLON']) {
    chequear(`un ${origen} sin genealogía pasa`,
      validar(esquemaCaballo, { ...caballoBase, tipo_origen: origen }).ok);
  }
}

console.log('\nCaballo — la raza es SÓLO texto (y el pelaje, una lista)');
{
  // "Criollo 2" es siempre un dedazo: la raza se describe con palabras. El
  // pelaje ya no es texto libre desde la 020, así que un número ahí adentro
  // no se rechaza por tener números sino por no ser uno de los once.
  for (const [campo, valor] of [['raza', 'Criollo 2'], ['pelaje', 'Alazán 3'], ['pelaje', '123']]) {
    const r = validar(esquemaCaballo, { ...caballoBase, [campo]: valor });
    chequear(`${campo} = "${valor}" se rechaza`, !r.ok, r.ok ? 'PASÓ' : '');
    if (!r.ok) chequear(`  y el error se cuelga de ${campo}`, campo in r.errores, r.errores);
  }
  // La generación queda AFUERA de la regla: "P-24" es un código con número.
  chequear('la generación SÍ puede tener números',
    validar(esquemaCaballo, { ...caballoBase, generacion: 'P-24' }).ok);
}

console.log('\nTitulo de la pestana del navegador');
{
  chequear('lleva la marca y el campo',
    tituloPestana('Haras El Nandu') === 'CabalData | Haras El Nandu',
    tituloPestana('Haras El Nandu'));

  // La marca va PRIMERO: la pestana se corta por la derecha cuando hay muchas
  // abiertas, y lo que sobrevive al recorte tiene que identificar a la app.
  chequear('la marca va primero', tituloPestana('haras1').startsWith('CabalData'));

  // Sin campo NO queda un separador colgando: eso se lee como un error.
  chequear('sin campo va solo la marca', tituloPestana('') === 'CabalData');
  chequear('null va solo la marca', tituloPestana(null) === 'CabalData');
  chequear('undefined va solo la marca', tituloPestana(undefined) === 'CabalData');
  chequear('solo espacios va solo la marca', tituloPestana('   ') === 'CabalData');
  chequear('recorta los espacios de sobra',
    tituloPestana('  haras2  ') === 'CabalData | haras2');
}

console.log('\nDuplicados en el mismo campo');
{
  const existentes = [
    { id: 'c1', nombre: 'Relámpago', microchip: '111222333444555', estado: 'ACTIVO' as const },
    { id: 'c2', nombre: 'Vendido', microchip: '999888777666555', estado: 'VENDIDO' as const },
    { id: 'c3', nombre: 'Sin chip', microchip: null, estado: 'ACTIVO' as const },
  ];

  chequear('nombre libre pasa',
    Object.keys(erroresDuplicados({ nombre: 'Trueno', microchip: null }, existentes)).length === 0);
  chequear('nombre repetido de un ACTIVO se rechaza',
    erroresDuplicados({ nombre: 'Relámpago', microchip: null }, existentes).nombre !== undefined);
  chequear('la comparación ignora tildes y mayúsculas',
    erroresDuplicados({ nombre: '  RELAMPAGO ', microchip: null }, existentes).nombre !== undefined);
  chequear('nombre de un animal DADO DE BAJA se puede reusar',
    erroresDuplicados({ nombre: 'Vendido', microchip: null }, existentes).nombre === undefined);
  chequear('editando el propio animal no choca consigo mismo',
    erroresDuplicados({ nombre: 'Relámpago', microchip: null }, existentes, 'c1').nombre === undefined);

  chequear('microchip repetido se rechaza',
    erroresDuplicados({ nombre: 'X', microchip: '111222333444555' }, existentes).microchip !== undefined);
  chequear('el microchip SÍ choca contra un animal dado de baja',
    erroresDuplicados({ nombre: 'X', microchip: '999888777666555' }, existentes).microchip !== undefined);
  chequear('compara microchips por dígitos, ignorando puntuación',
    erroresDuplicados({ nombre: 'X', microchip: '111222333444555' },
      [{ id: 'z', nombre: 'Y', microchip: '111.222.333-444 555', estado: 'ACTIVO' }]).microchip !== undefined);
  chequear('sin microchip no inventa choque',
    erroresDuplicados({ nombre: 'X', microchip: null }, existentes).microchip === undefined);
}

console.log('\nEvento');
{
  const base = {
    tipo: 'VACUNACION', fecha_evento: '2026-08-10',
    descripcion: '', resultado: '', costo: '', detalle_baja: '',
    laboratorio: '', certificado: '', veterinario: '',
  };
  const r = validar(esquemaEvento, base);
  chequear('evento sin costo pasa', r.ok, r.ok ? '' : r.errores);
  if (r.ok) chequear('costo vacío va como null', r.datos.costo === null);

  const cero = validar(esquemaEvento, { ...base, costo: '0' });
  chequear('costo 0 va como null (no dispara caja por $0)',
    cero.ok && cero.datos.costo === null);

  const neg = validar(esquemaEvento, { ...base, costo: '-5' });
  chequear('costo negativo se rechaza', !neg.ok);

  const conCosto = validar(esquemaEvento, { ...base, costo: '1500' });
  chequear('costo válido queda como número', conCosto.ok && conCosto.datos.costo === 1500);

  chequear('tipo vacío se rechaza', !validar(esquemaEvento, { ...base, tipo: '' }).ok);

  // Meses de gestación (parto estimado, src/parto.ts): opcionales, 1 a 11.
  const tacto = { ...base, tipo: 'TACTO', resultado: 'Preñada' };
  const sinMeses = validar(esquemaEvento, tacto);
  chequear('un tacto sin meses pasa, con null', sinMeses.ok && sinMeses.datos.meses_gestacion === null);
  const sinClave = validar(esquemaEvento, base);
  chequear('sin la clave (Masivos viejo) también es null', sinClave.ok && sinClave.datos.meses_gestacion === null);
  const conMeses = validar(esquemaEvento, { ...tacto, meses_gestacion: '3' });
  chequear('los meses del desplegable quedan como número', conMeses.ok && conMeses.datos.meses_gestacion === 3);
  chequear('12 meses se rechaza: una yegua no pasa de 11',
    !validar(esquemaEvento, { ...tacto, meses_gestacion: '12' }).ok);
  chequear('0 meses se rechaza', !validar(esquemaEvento, { ...tacto, meses_gestacion: '0' }).ok);

  // Movimiento de potrero (11/12/2026): sin destino no hay movimiento.
  const mov = { ...base, tipo: 'MOVIMIENTO' };
  const sinDestino = validar(esquemaEvento, mov);
  chequear('un movimiento sin destino se rechaza, en el campo del destino',
    !sinDestino.ok && !!sinDestino.errores.potrero_destino, sinDestino);
  const conDestino = validar(esquemaEvento, { ...mov, potrero_destino: '7d0a5f9e-1b2c-4d3e-8f40-123456789abc' });
  chequear('con destino pasa', conDestino.ok && conDestino.datos.potrero_destino === '7d0a5f9e-1b2c-4d3e-8f40-123456789abc');
  chequear('otro evento no pide destino, y va null',
    r.ok && r.datos.potrero_destino === null);
  // El domador es opcional en la doma.
  const doma = validar(esquemaEvento, { ...base, tipo: 'DOMA', domador: '  Juan Pérez ' });
  chequear('el domador queda recortado', doma.ok && doma.datos.domador === 'Juan Pérez');
  chequear('doma sin domador pasa, con null',
    (() => { const x = validar(esquemaEvento, { ...base, tipo: 'DOMA' }); return x.ok && x.datos.domador === null; })());

  // Análisis de ANEMIA: el resultado es obligatorio y es uno de dos textos.
  const aie = { ...base, tipo: 'ANEMIA' };
  const sinResultado = validar(esquemaEvento, aie);
  chequear('anemia sin resultado se rechaza, en el campo resultado',
    !sinResultado.ok && !!sinResultado.errores.resultado);
  const libre = validar(esquemaEvento, { ...aie, resultado: 'negativo' });
  chequear('anemia con resultado escrito a mano ("negativo") se rechaza', !libre.ok);
  const aieNeg = validar(esquemaEvento, {
    ...aie, resultado: 'Negativo', laboratorio: '  Lab. Pampa ', certificado: '', veterinario: '',
  });
  chequear('anemia Negativo pasa, con los datos del papel recortados y los vacíos en null',
    aieNeg.ok && aieNeg.datos.laboratorio === 'Lab. Pampa' && aieNeg.datos.certificado === null, aieNeg);
  chequear('anemia Positivo pasa', validar(esquemaEvento, { ...aie, resultado: 'Positivo' }).ok);
  chequear('otro evento sin resultado sigue pasando (la regla es sólo de la anemia)',
    validar(esquemaEvento, { ...base, tipo: 'TACTO' }).ok);
}

console.log('\nTarea de agenda');
{
  const base = {
    titulo: 'Vacunar', fecha_programada: '2026-09-01', tipo: '',
    descripcion: '', caballo_id: null, dias_anticipacion: '3',
  };
  chequear('tarea válida pasa', validar(esquemaTarea, base).ok);
  chequear('título vacío se rechaza', !validar(esquemaTarea, { ...base, titulo: '' }).ok);
  chequear('anticipación negativa se rechaza',
    !validar(esquemaTarea, { ...base, dias_anticipacion: '-1' }).ok);
  chequear('anticipación decimal se rechaza',
    !validar(esquemaTarea, { ...base, dias_anticipacion: '2.5' }).ok);
  const ok = validar(esquemaTarea, { ...base, dias_anticipacion: '7' });
  chequear('anticipación llega como número', ok.ok && ok.datos.dias_anticipacion === 7);
}

console.log('\nMovimiento de caja');
{
  const base = { tipo: 'INGRESO', fecha: '2026-08-10', categoria: 'Venta', detalle: '', monto: '5000' };
  chequear('movimiento válido pasa', validar(esquemaMovimiento, base).ok);
  chequear('monto 0 se rechaza', !validar(esquemaMovimiento, { ...base, monto: '0' }).ok);
  chequear('monto negativo se rechaza', !validar(esquemaMovimiento, { ...base, monto: '-3' }).ok);
  chequear('monto vacío se rechaza', !validar(esquemaMovimiento, { ...base, monto: '' }).ok);
  chequear('categoría vacía se rechaza', !validar(esquemaMovimiento, { ...base, categoria: '  ' }).ok);
  chequear('tipo inventado se rechaza', !validar(esquemaMovimiento, { ...base, tipo: 'REGALO' }).ok);
}

console.log('\nPotrero');
{
  const base = { nombre: 'Potrero Norte', hectareas: '', color: 'verde' };

  chequear('potrero con nombre solo pasa', validar(esquemaPotrero, base).ok);
  chequear('nombre vacío se rechaza', !validar(esquemaPotrero, { ...base, nombre: '  ' }).ok);

  // Sin hectáreas es un potrero válido: exigirlas obligaría a inventar el
  // número. Las que vienen del mapa llegan calculadas.
  const sinMedir = validar(esquemaPotrero, base);
  chequear('hectáreas vacías pasan y van como null',
    sinMedir.ok && sinMedir.datos.hectareas === null);

  const conDecimal = validar(esquemaPotrero, { ...base, hectareas: '12.4' });
  chequear('hectáreas con decimal pasan como número',
    conDecimal.ok && conDecimal.datos.hectareas === 12.4);

  chequear('hectáreas en 0 se rechazan (un potrero de 0 ha no existe)',
    !validar(esquemaPotrero, { ...base, hectareas: '0' }).ok);
  chequear('hectáreas negativas se rechazan',
    !validar(esquemaPotrero, { ...base, hectareas: '-5' }).ok);
  // Dedazo clásico: tipear 1000 y que salgan 10.000. El tope es más grande que
  // cualquier campo del país, así que no bloquea nada legítimo.
  chequear('un dedazo enorme de hectáreas se rechaza',
    !validar(esquemaPotrero, { ...base, hectareas: '999999' }).ok);
  chequear('hectáreas no numéricas se rechazan',
    !validar(esquemaPotrero, { ...base, hectareas: 'muchas' }).ok);

  const sinColor = validar(esquemaPotrero, { ...base, color: '' });
  chequear('sin color pasa y va como null (el mapa le da uno por defecto)',
    sinColor.ok && sinColor.datos.color === null);
}

console.log('\nEstablecimiento');
{
  chequear('nombre obligatorio', !validar(esquemaEstablecimiento, { nombre: '', renspa: '' }).ok);
  const r = validar(esquemaEstablecimiento, { nombre: 'Haras El Ombú', renspa: '' });
  chequear('RENSPA vacío pasa y va como null', r.ok && r.datos.renspa === null);
  chequear('RENSPA con cualquier formato pasa (decisión pendiente)',
    validar(esquemaEstablecimiento, { nombre: 'X', renspa: '11.222.3.33333/44' }).ok);
}

console.log('\nRENSPA — los puntos y la barra se ponen solos');
{
  // Se arma SIEMPRE desde los dígitos: escrito a mano, pegado con formato o
  // pegado con espacios tiene que dar exactamente el mismo texto.
  chequear('el completo queda con sus cuatro separadores',
    formatearRenspa('0111800132700') === '01.118.0.01327/00',
    formatearRenspa('0111800132700'));
  chequear('  y pegarlo ya formateado no lo duplica',
    formatearRenspa('01.118.0.01327/00') === '01.118.0.01327/00',
    formatearRenspa('01.118.0.01327/00'));
  chequear('  ni con basura en el medio',
    formatearRenspa(' 01-118 0 01327 / 00 ') === '01.118.0.01327/00',
    formatearRenspa(' 01-118 0 01327 / 00 '));

  // A medida que se tipea: el separador aparece con el PRIMER dígito del grupo
  // siguiente, no apenas se completa el anterior. Dejando "01." pegado, el
  // backspace borraría el punto y el campo se lo volvería a poner en el acto.
  const parciales: [string, string][] = [
    ['', ''],
    ['0', '0'],
    ['01', '01'],
    ['011', '01.1'],
    ['011180', '01.118.0'],
    ['0111800', '01.118.0.0'],
    ['011180013', '01.118.0.013'],
    ['01118001327', '01.118.0.01327'],
    ['011180013270', '01.118.0.01327/0'],
  ];
  for (const [digitos, esperado] of parciales) {
    chequear(`"${digitos}" → "${esperado}"`,
      formatearRenspa(digitos) === esperado, formatearRenspa(digitos));
  }

  // Borrar es simétrico: sacándole el último carácter a lo que se ve y
  // volviendo a formatear NUNCA se vuelve al mismo texto, o el backspace
  // quedaría trabado contra un separador que el campo repone solo.
  let texto = formatearRenspa('0111800132700');
  let trabado = false;
  while (texto !== '') {
    const siguiente = formatearRenspa(texto.slice(0, -1));
    if (siguiente === texto) { trabado = true; break; }
    texto = siguiente;
  }
  chequear('el backspace nunca queda trabado en un separador', !trabado);

  // Trece dígitos y no más: dejar escribir de más sólo posterga el error hasta
  // que alguien compare contra el papel de SENASA.
  chequear('corta en los trece dígitos',
    formatearRenspa('0111800132700999') === '01.118.0.01327/00',
    formatearRenspa('0111800132700999'));
  chequear('DIGITOS_RENSPA son trece', DIGITOS_RENSPA === 13);
}

console.log('\nCredenciales');
{
  chequear('email válido pasa',
    validar(esquemaCredenciales, { email: 'a@b.com', password: '123456' }).ok);
  chequear('email sin arroba se rechaza',
    !validar(esquemaCredenciales, { email: 'ab.com', password: '123456' }).ok);
  chequear('email vacío da "obligatorio", no "inválido"', (() => {
    const r = validar(esquemaCredenciales, { email: '', password: '123456' });
    return !r.ok && r.errores.email === 'El email es obligatorio.';
  })());
  chequear('contraseña de 5 se rechaza (mínimo de Supabase)',
    !validar(esquemaCredenciales, { email: 'a@b.com', password: '12345' }).ok);
}

console.log('\nMi cuenta — datos personales');
{
  const tel = (numero: string, pais: 'AR' | 'UY' = 'AR') => ({ pais, numero });
  const base = { nombre: 'Tomás', apellido: 'Terruli', telefono: tel('11 5555-5555') };

  chequear('perfil completo pasa', validar(esquemaPerfil, base).ok);
  chequear('nombre obligatorio', !validar(esquemaPerfil, { ...base, nombre: '  ' }).ok);
  chequear('apellido vacío pasa y va como null', (() => {
    const r = validar(esquemaPerfil, { ...base, apellido: '' });
    return r.ok && r.datos.apellido === null;
  })());
  chequear('teléfono vacío se rechaza también en Mi cuenta (obligatorio desde el 05/12/2026)', (() => {
    const r = validar(esquemaPerfil, { ...base, telefono: tel('') });
    return !r.ok && r.errores.telefono === 'El teléfono es obligatorio.';
  })());
  chequear('el teléfono se guarda en formato internacional, como celular', (() => {
    const r = validar(esquemaPerfil, base);
    return r.ok && r.datos.telefono === '+54 9 11 5555 5555';
  })());
  chequear('con 0 y 15 da el MISMO número guardado', (() => {
    const r = validar(esquemaPerfil, { ...base, telefono: tel('011 15 5555 5555') });
    return r.ok && r.datos.telefono === '+54 9 11 5555 5555';
  })());
  chequear('otro país: con su prefijo', (() => {
    const r = validar(esquemaPerfil, { ...base, telefono: tel('99 123 456', 'UY') });
    return r.ok && r.datos.telefono === '+598 99 123 456';
  })());
  chequear('número incompleto se rechaza con el motivo, no con "obligatorio"', (() => {
    const r = validar(esquemaPerfil, { ...base, telefono: tel('1234567') });
    return !r.ok && r.errores.telefono?.startsWith('Revisá el teléfono');
  })());
  chequear('un texto suelto (formato viejo) se rechaza: llega un par país + número',
    !validar(esquemaPerfil, { ...base, telefono: '11 5555-5555' }).ok);
  chequear('el nombre se recorta', (() => {
    const r = validar(esquemaPerfil, { ...base, nombre: '  Tomás  ' });
    return r.ok && r.datos.nombre === 'Tomás';
  })());
}

console.log('\nBienvenida — datos personales (los tres obligatorios)');
{
  const tel = (numero: string) => ({ pais: 'AR' as const, numero });
  const base = { nombre: 'Tomás', apellido: 'Terruli', telefono: tel('2345 12-3456') };
  chequear('completo pasa', validar(esquemaDatosBienvenida, base).ok);
  chequear('sin apellido se rechaza (en Mi cuenta pasa)', (() => {
    const r = validar(esquemaDatosBienvenida, { ...base, apellido: ' ' });
    return !r.ok && r.errores.apellido === 'Tu apellido es obligatorio.';
  })());
  chequear('sin teléfono se rechaza con "obligatorio", no con el de formato', (() => {
    const r = validar(esquemaDatosBienvenida, { ...base, telefono: tel('') });
    return !r.ok && r.errores.telefono === 'El teléfono es obligatorio.';
  })());
  chequear('teléfono incompleto: la MISMA regla que Mi cuenta',
    !validar(esquemaDatosBienvenida, { ...base, telefono: tel('1234567') }).ok
    && !validar(esquemaPerfil, { ...base, telefono: tel('1234567') }).ok);
  chequear('el teléfono se guarda en formato internacional', (() => {
    const r = validar(esquemaDatosBienvenida, base);
    return r.ok && r.datos.telefono === '+54 9 2345 12 3456';
  })());
}

console.log('\nMi cuenta — email nuevo');
{
  const esquema = esquemaEmailNuevo('viejo@ejemplo.com');
  chequear('un email distinto pasa', validar(esquema, { email: 'nuevo@ejemplo.com' }).ok);
  chequear('el email actual se rechaza', !validar(esquema, { email: 'viejo@ejemplo.com' }).ok);
  chequear('el actual con otras mayúsculas también se rechaza',
    !validar(esquema, { email: 'Viejo@Ejemplo.com' }).ok);
  chequear('email inválido se rechaza', !validar(esquema, { email: 'nuevo.ejemplo' }).ok);
}

console.log('\nMi cuenta — contraseña nueva');
{
  chequear('dos iguales pasan',
    validar(esquemaPasswordNueva, { password: '123456', repetir: '123456' }).ok);
  chequear('distintas se rechazan y el error cae en "repetir"', (() => {
    const r = validar(esquemaPasswordNueva, { password: '123456', repetir: '123457' });
    return !r.ok && r.errores.repetir === 'Las dos contraseñas tienen que ser iguales.';
  })());
  chequear('corta se rechaza',
    !validar(esquemaPasswordNueva, { password: '12345', repetir: '12345' }).ok);
  // El superRefine corre aunque el campo de adentro haya fallado: sin el guard
  // se sumaría un "no coinciden" que no ayuda a nadie.
  chequear('con la repetición vacía NO dice "no coinciden"', (() => {
    const r = validar(esquemaPasswordNueva, { password: '123456', repetir: '' });
    return !r.ok && r.errores.repetir === 'Repetí la contraseña.';
  })());
}

console.log('\nMi cuenta — cómo se muestra el usuario');
{
  const vacio = { nombre: null, apellido: null, telefono: null };

  chequear('nombre y apellido juntos',
    nombreParaMostrar({ ...vacio, nombre: 'Tomás', apellido: 'Terruli' }, 'a@b.com')
      === 'Tomás Terruli');
  chequear('sólo nombre no deja el espacio colgando',
    nombreParaMostrar({ ...vacio, nombre: 'Tomás' }, 'a@b.com') === 'Tomás');
  chequear('sin nombre cae al email',
    nombreParaMostrar(vacio, 'a@b.com') === 'a@b.com');
  chequear('sin nombre y sin email no rompe', nombreParaMostrar(vacio, null) === '');

  chequear('iniciales de nombre y apellido',
    inicialesDe({ ...vacio, nombre: 'Tomás', apellido: 'Terruli' }, 'a@b.com') === 'TT');
  chequear('iniciales sin tilde',
    inicialesDe({ ...vacio, nombre: 'Ángel' }, 'a@b.com') === 'A');
  chequear('sin nombre, la inicial sale del email',
    inicialesDe(vacio, 'pedro@ejemplo.com') === 'P');
  chequear('sin nada, un signo de pregunta y no una caja vacía',
    inicialesDe(vacio, null) === '?');
}

console.log('\nMicrochip abreviado en las listas');
{
  chequear('muestra los últimos cuatro con puntos suspensivos',
    microchipCorto('982000123456789') === '…6789');
  // El "…" es la señal de que hay más adelante: sin él, cuatro dígitos sueltos
  // se leen como el chip entero.
  chequear('el recorte se anuncia',
    microchipCorto('982000123456789')!.startsWith('…'));
  // Los chips viejos pueden venir con puntos o guiones: sin normalizar,
  // "…-789" sería un final que no existe en el número real.
  chequear('normaliza antes de cortar',
    microchipCorto('982-000.123.456.789') === '…6789');
  // Nada omitido, nada que anunciar.
  chequear('un chip corto va entero y sin puntos suspensivos',
    microchipCorto('789') === '789');
  chequear('justo cuatro dígitos no lleva puntos suspensivos',
    microchipCorto('6789') === '6789');
  chequear('sin chip devuelve null, no un texto vacío',
    microchipCorto(null) === null && microchipCorto(undefined) === null
      && microchipCorto('') === null);
  // Un chip cargado con basura no deja "…" colgando de la nada.
  chequear('sin dígitos devuelve null', microchipCorto('---') === null);
}

console.log(fallos === 0 ? '\nTodo OK\n' : `\n${fallos} fallas\n`);
process.exit(fallos === 0 ? 0 : 1);
