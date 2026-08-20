// Ejercita los esquemas de src/validaciones.ts sobre datos ficticios.
// No levanta React ni toca Supabase.
//
// Correr:
//   npx esbuild scripts/verificar-validaciones.ts --bundle --platform=node \
//     --format=esm --outfile=tmp.mjs && node tmp.mjs
import {
  CATEGORIAS_POR_SEXO,
  erroresDuplicados,
  erroresGenealogia,
  esquemaCaballo,
  esquemaCredenciales,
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
import { inicialesDe, microchipCorto, nombreParaMostrar, tituloPestana } from '../src/formato';

let fallos = 0;
function chequear(nombre: string, condicion: boolean, extra: unknown = '') {
  if (condicion) {
    console.log(`  ok    ${nombre}`);
  } else {
    fallos++;
    console.log(`  FALLA ${nombre}`, extra);
  }
}

const UUID_A = '11111111-1111-4111-8111-111111111111';
const UUID_B = '22222222-2222-4222-8222-222222222222';
const UUID_C = '33333333-3333-4333-8333-333333333333';

/**
 * Caballo completo y válido. Con TODOS los campos obligatorios, el camino
 * feliz ya no puede tener ningún vacío: cada chequeo de abajo parte de acá y
 * rompe un solo campo por vez.
 */
const caballoBase = {
  nombre: '  Trueno  ',
  sexo: 'MACHO',
  categoria: 'PADRILLO',
  tipo_origen: 'NATURAL',
  fecha_nacimiento: `${new Date().getFullYear() - 2}-03-15`,
  pelaje: 'Alazán',
  raza: 'Criollo',
  generacion: 'P-24',
  microchip: '111222333444555',
  notas: '',
  padre_id: UUID_A,
  madre_id: UUID_B,
  receptora_id: null,
  dador_id: null,
  potrero_id: UUID_C,
};

console.log('\nCaballo — camino feliz');
{
  const r = validar(esquemaCaballo, caballoBase);
  chequear('un caballo mínimo válido pasa', r.ok, r.ok ? '' : r.errores);
  if (r.ok) {
    chequear('recorta el nombre', r.datos.nombre === 'Trueno', r.datos.nombre);
    chequear('el pelaje llega completo', r.datos.pelaje === 'Alazán', r.datos.pelaje);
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
  const r = validar(esquemaCaballo, { ...caballoBase, raza: 'Árabe', microchip: '' });
  chequear('raza de sangre sin microchip se rechaza', !r.ok);
  if (!r.ok) {
    chequear('el error se cuelga del campo microchip', 'microchip' in r.errores, r.errores);
  }
}
{
  // La vieja excepción de Criollo y Mestizo YA NO EXISTE: se decidió que
  // todos los campos son obligatorios, y el microchip no es la excepción.
  const r = validar(esquemaCaballo, { ...caballoBase, raza: 'Criollo', microchip: '' });
  chequear('Criollo sin microchip AHORA se rechaza', !r.ok, r.ok ? '' : r.errores);
}
{
  const r = validar(esquemaCaballo, { ...caballoBase, raza: '  MESTIZO ', microchip: '' });
  chequear('Mestizo sin microchip también', !r.ok);
}

console.log('\nCaballo — categoría según sexo');
{
  // Las seis categorías del dominio tienen que estar repartidas entre los dos
  // sexos, sin faltantes ni superposición.
  const todas = [...CATEGORIAS_POR_SEXO.MACHO, ...CATEGORIAS_POR_SEXO.HEMBRA];
  chequear('la tabla cubre las 6 categorías sin repetir',
    todas.length === 6 && new Set(todas).size === 6, todas);

  for (const cat of CATEGORIAS_POR_SEXO.MACHO) {
    chequear(`MACHO + ${cat} pasa`,
      validar(esquemaCaballo, { ...caballoBase, sexo: 'MACHO', categoria: cat }).ok);
    const r = validar(esquemaCaballo, { ...caballoBase, sexo: 'HEMBRA', categoria: cat });
    chequear(`HEMBRA + ${cat} se rechaza`, !r.ok);
    if (!r.ok) chequear(`  y el error va al campo categoria`, 'categoria' in r.errores);
  }
  for (const cat of CATEGORIAS_POR_SEXO.HEMBRA) {
    chequear(`HEMBRA + ${cat} pasa`,
      validar(esquemaCaballo, { ...caballoBase, sexo: 'HEMBRA', categoria: cat }).ok);
    chequear(`MACHO + ${cat} se rechaza`,
      !validar(esquemaCaballo, { ...caballoBase, sexo: 'MACHO', categoria: cat }).ok);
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

console.log('\nCaballo — TODOS los campos obligatorios');
{
  // Cada campo, roto de a uno, partiendo del caballo completo.
  const sinEl = (campo: string) =>
    validar(esquemaCaballo, { ...caballoBase, [campo]: '' });

  for (const campo of ['nombre', 'sexo', 'categoria', 'tipo_origen',
                       'fecha_nacimiento', 'pelaje', 'raza', 'generacion', 'microchip']) {
    const r = sinEl(campo);
    chequear(`${campo} vacío se rechaza`, !r.ok, r.ok ? 'PASÓ' : '');
    if (!r.ok) {
      chequear(`  y el error se cuelga de ${campo}`, campo in r.errores, r.errores);
    }
  }

  // La única excepción declarada: las observaciones son notas libres.
  chequear('las observaciones NO son obligatorias',
    validar(esquemaCaballo, { ...caballoBase, notas: '' }).ok);
}

console.log('\nCaballo — genealogía y potrero SIEMPRE obligatorios');
{
  const sinEl = (campo: string) => validar(esquemaCaballo, { ...caballoBase, [campo]: null });

  for (const campo of ['padre_id', 'madre_id', 'potrero_id']) {
    const r = sinEl(campo);
    chequear(`${campo} vacío se rechaza`, !r.ok, r.ok ? 'PASÓ' : '');
    if (!r.ok) chequear(`  y el error se cuelga de ${campo}`, campo in r.errores, r.errores);
  }

  // No hay excepción por campo vacío: si el establecimiento todavía no tiene
  // machos ni hembras cargados, el primer animal NO se puede dar de alta.
  // Es la consecuencia aceptada de que la genealogía sea obligatoria siempre.
  const sinNada = validar(esquemaCaballo, {
    ...caballoBase, padre_id: null, madre_id: null, potrero_id: null,
  });
  chequear('un campo recién creado NO puede cargar el primer animal', !sinNada.ok);
  if (!sinNada.ok) {
    chequear('  y dice los tres que faltan',
      ['padre_id', 'madre_id', 'potrero_id'].every((c) => c in sinNada.errores), sinNada.errores);
  }

  // Un CLON no muestra padre ni madre en el formulario: pedírselos sería
  // exigir un dato que ni siquiera está en pantalla.
  const clon = validar(esquemaCaballo, {
    ...caballoBase, tipo_origen: 'CLON', padre_id: null, madre_id: null, dador_id: UUID_A,
  });
  chequear('un CLON no necesita padre ni madre', clon.ok, clon.ok ? '' : clon.errores);
  chequear('un CLON sí necesita dador',
    !validar(esquemaCaballo, {
      ...caballoBase, tipo_origen: 'CLON', padre_id: null, madre_id: null,
    }).ok);

  const embrion = validar(esquemaCaballo, { ...caballoBase, tipo_origen: 'EMBRION' });
  chequear('un EMBRIÓN pide además receptora y dador', !embrion.ok);
  if (!embrion.ok) {
    chequear('  pide la receptora', 'receptora_id' in embrion.errores);
    chequear('  pide el dador', 'dador_id' in embrion.errores);
  }
  chequear('un EMBRIÓN con todo pasa',
    validar(esquemaCaballo, {
      ...caballoBase, tipo_origen: 'EMBRION', receptora_id: UUID_A, dador_id: UUID_B,
    }).ok);
}

console.log('\nCaballo — pelaje y raza son SÓLO texto');
{
  // "Alazán 3" o "Criollo 2" son siempre un dedazo: describen con palabras.
  for (const [campo, valor] of [['pelaje', 'Alazán 3'], ['raza', 'Criollo 2'], ['pelaje', '123']]) {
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

console.log('\nGenealogía (fuera de Zod: necesita la lista de caballos)');
{
  const caballos = [
    { id: 'm1', sexo: 'MACHO' as const },
    { id: 'h1', sexo: 'HEMBRA' as const },
  ];
  chequear('padre macho + madre hembra pasa',
    Object.keys(erroresGenealogia({ padre_id: 'm1', madre_id: 'h1' }, caballos)).length === 0);
  chequear('padre hembra se rechaza',
    erroresGenealogia({ padre_id: 'h1', madre_id: null }, caballos).padre_id !== undefined);
  chequear('madre macho se rechaza',
    erroresGenealogia({ padre_id: null, madre_id: 'm1' }, caballos).madre_id !== undefined);
  chequear('sin genealogía no inventa errores',
    Object.keys(erroresGenealogia({ padre_id: null, madre_id: null }, caballos)).length === 0);
}

console.log('\nEvento');
{
  const base = {
    tipo: 'VACUNACION', fecha_evento: '2026-08-10',
    descripcion: '', resultado: '', costo: '', detalle_baja: '',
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
  const base = { nombre: 'Tomás', apellido: 'Terruli', telefono: '+54 9 11 5555-5555' };

  chequear('perfil completo pasa', validar(esquemaPerfil, base).ok);
  chequear('nombre obligatorio', !validar(esquemaPerfil, { ...base, nombre: '  ' }).ok);
  chequear('apellido vacío pasa y va como null', (() => {
    const r = validar(esquemaPerfil, { ...base, apellido: '' });
    return r.ok && r.datos.apellido === null;
  })());
  chequear('teléfono vacío pasa y va como null', (() => {
    const r = validar(esquemaPerfil, { ...base, telefono: '' });
    return r.ok && r.datos.telefono === null;
  })());
  chequear('el teléfono se guarda tal cual se tipeó (no sólo dígitos)', (() => {
    const r = validar(esquemaPerfil, base);
    return r.ok && r.datos.telefono === '+54 9 11 5555-5555';
  })());
  chequear('teléfono con espacios y guiones pasa',
    validar(esquemaPerfil, { ...base, telefono: '011 15 5555 5555' }).ok);
  chequear('teléfono de 7 dígitos se rechaza',
    !validar(esquemaPerfil, { ...base, telefono: '1234567' }).ok);
  chequear('teléfono de 16 dígitos se rechaza',
    !validar(esquemaPerfil, { ...base, telefono: '1234567890123456' }).ok);
  chequear('el nombre se recorta', (() => {
    const r = validar(esquemaPerfil, { ...base, nombre: '  Tomás  ' });
    return r.ok && r.datos.nombre === 'Tomás';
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
