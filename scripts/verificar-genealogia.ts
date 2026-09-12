// Ejercita cómo se resuelve un vínculo genealógico escrito a mano: si el nombre
// que tipeó el usuario es un animal DE ESTE CAMPO o uno de afuera. No levanta
// la UI ni toca Supabase.
//
// Correr:
//   npx esbuild scripts/verificar-genealogia.ts --bundle --platform=node \
//     --format=esm --outfile=tmp.mjs && node tmp.mjs
import {
  VINCULOS,
  camposDeOrigenVisibles,
  candidatosPara,
  resolverVinculo,
  textoInicialDeVinculo,
  vinculoParaMostrar,
  vinculosVisibles,
} from '../src/genealogia';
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
  estado: 'ACTIVO',
  establecimiento_id: 'campo1',
  ...p,
} as Caballo);

const hacienda: Caballo[] = [
  caballo({ id: 'p1', nombre: 'Trueno', sexo: 'MACHO' }),
  caballo({ id: 'm1', nombre: 'Guapa', sexo: 'HEMBRA' }),
  caballo({ id: 'm2', nombre: 'Estrella', sexo: 'HEMBRA' }),
  // Vendido: sigue existiendo y se puede seguir apuntando a él, pero no se
  // ofrece como sugerencia.
  caballo({ id: 'p2', nombre: 'Relámpago', sexo: 'MACHO', estado: 'VENDIDO' }),
];

const comoPadre = (texto: string) =>
  resolverVinculo(texto, hacienda, 'MACHO', { elCampo: 'el padre', delSexo: 'MACHO' });
const comoMadre = (texto: string) =>
  resolverVinculo(texto, hacienda, 'HEMBRA', { elCampo: 'la madre', delSexo: 'HEMBRA' });

console.log('\nUn animal DE ESTE CAMPO queda como vínculo');
{
  const r = comoPadre('Trueno');
  chequear('el nombre exacto vincula por id', r.ok && r.vinculo.id === 'p1');
  // El id es lo mejor que puede pasar: sobrevive a que le cambien el nombre al
  // padre. Por eso NO se guarda además el nombre.
  chequear('  y NO guarda también el nombre', r.ok && r.vinculo.nombre === null);

  // Misma normalización que el buscador y el control de duplicados: si no
  // coincidieran, escribir el nombre con tilde lo guardaría como de afuera
  // aunque esté cargado en el campo.
  chequear('ignora mayúsculas, tildes y espacios de sobra',
    comoMadre('  estrélla ').ok
    && (comoMadre('  estrélla ') as { vinculo: { id: string } }).vinculo.id === 'm2');
}

console.log('\nUn animal de AFUERA queda como nombre');
{
  // El caso que motivó todo: el padrillo está en otro haras y no tiene por qué
  // estar en esta base. Antes el dato se perdía entero por no poder
  // representarlo.
  const r = comoPadre('Gran Señor');
  chequear('un nombre que no está en el campo se guarda como texto',
    r.ok && r.vinculo.nombre === 'Gran Señor');
  chequear('  y NO inventa un id', r.ok && r.vinculo.id === null);
  chequear('se guarda recortado',
    comoPadre('   Gran Señor   ').ok
    && (comoPadre('   Gran Señor   ') as { vinculo: { nombre: string } }).vinculo.nombre
       === 'Gran Señor');

  // Acá se IDENTIFICA, no se busca: es la diferencia con el buscador de la
  // hacienda, que sí matchea por comienzo de palabra.
  chequear('"Tru" NO es Trueno: es un animal que se llama Tru',
    comoPadre('Tru').ok
    && (comoPadre('Tru') as { vinculo: { nombre: string } }).vinculo.nombre === 'Tru');
}

console.log('\nEl sexo equivocado es un ERROR, no un nombre libre');
{
  // El caso que no se puede dejar pasar en silencio: quien escribió "Guapa" en
  // el campo del padre cree que la seleccionó. Guardarlo como texto libre le
  // daría la razón sin avisarle nunca de que Guapa es una yegua.
  const r = comoPadre('Guapa');
  chequear('una hembra como padre se rechaza', !r.ok);
  chequear('  y el error la nombra', !r.ok && r.error.includes('Guapa'));
  chequear('  y dice qué hacer', !r.ok && r.error.includes('nombre distinto'));

  const r2 = comoMadre('Trueno');
  chequear('un macho como madre también se rechaza', !r2.ok);
}

console.log('\nVacío no es un error: la genealogía es opcional');
{
  for (const texto of ['', '   ']) {
    const r = comoPadre(texto);
    chequear(`"${texto}" da un vínculo vacío`,
      r.ok && r.vinculo.id === null && r.vinculo.nombre === null);
  }
}

console.log('\nQué se ofrece como sugerencia');
{
  const machos = candidatosPara(hacienda, 'MACHO');
  chequear('sólo machos', machos.every((c) => c.sexo === 'MACHO'));
  // Un vendido ya no está en el campo: ofrecerlo como padre de un animal que se
  // está cargando hoy es sugerir algo que casi siempre está mal.
  chequear('y sólo los activos', machos.every((c) => c.estado === 'ACTIVO'));
  chequear('un animal NO se ofrece como padre de sí mismo',
    !candidatosPara(hacienda, 'MACHO', 'p1').some((c) => c.id === 'p1'));
}

console.log('\nQué vínculos se piden según el origen');
{
  const claves = (origen: Parameters<typeof vinculosVisibles>[0]) =>
    vinculosVisibles(origen).map((v) => v.clave).join(',');

  // Padre y madre van para cualquier origen, incluso SIN origen elegido: todo
  // animal tiene padre y madre, y esconderlos hasta contestar una pregunta que
  // ahora es opcional volvería obligatorio al tipo de origen por atrás.
  chequear('sin origen elegido igual se piden padre y madre',
    claves('') === 'padre,madre' && claves(null) === 'padre,madre');
  chequear('NATURAL pide padre y madre', claves('NATURAL') === 'padre,madre');
  // EMBRIÓN pide padre, madre Y la receptora (corrección de Gero, 12/09/2026,
  // que revierte lo que había hecho la migración 020). La receptora no
  // reemplaza a los padres: es quien lo gestó, no de quién es hijo, y en un
  // haras los padres de un embrión son justamente el dato de más valor.
  chequear('EMBRION pide padre, madre y la receptora',
    claves('EMBRION') === 'padre,madre,receptora');
  // Un clon no pide ningún vínculo: lo suyo es el centro de clonación.
  chequear('CLON no pide ningún vínculo', claves('CLON') === '');

  chequear('la lista completa son tres', VINCULOS.length === 3);
  // El DADOR ya no se pide en ningún origen. Si alguien lo vuelve a agregar
  // "para completar", rompe acá y tiene que leer por qué salió: no se cargaba
  // nunca, y lo que hacía falta registrar era la receptora y el centro.
  chequear('el dador no se pide en ningún origen',
    (['', null, 'NATURAL', 'EMBRION', 'CLON'] as const)
      .every((o) => !claves(o).includes('dador')));
}

console.log('\nQué campos propios del origen se piden');
{
  const claves = (origen: Parameters<typeof camposDeOrigenVisibles>[0]) =>
    camposDeOrigenVisibles(origen).map((c) => c.clave).join(',');

  // Un animal natural no tiene centro ni receptora: la sección entera no
  // existe, y por eso la lista viene vacía en vez de traer campos deshabilitados.
  chequear('sin origen elegido no se pide ninguno',
    claves('') === '' && claves(null) === '');
  chequear('NATURAL tampoco', claves('NATURAL') === '');
  chequear('EMBRION pide centro, pelaje de la receptora y observaciones',
    claves('EMBRION') === 'centro_transferencia,receptora_pelaje,origen_notas');
  // El clon no tiene receptora, así que tampoco su pelaje.
  chequear('CLON pide centro y observaciones',
    claves('CLON') === 'centro_transferencia,origen_notas');

  // El rótulo del centro cambia según el origen: es la MISMA columna diciendo
  // dos cosas distintas, y el tipo de origen ya dice cuál de las dos.
  const rotulo = (origen: Parameters<typeof camposDeOrigenVisibles>[0]) =>
    camposDeOrigenVisibles(origen)
      .find((c) => c.clave === 'centro_transferencia')?.rotulo;
  chequear('en un embrión el centro es embrionario',
    rotulo('EMBRION') === 'Centro embrionario');
  chequear('y en un clon es de clonación',
    rotulo('CLON') === 'Centro de clonación');
}

console.log('\nCómo se muestra lo ya guardado');
{
  const delCampo = vinculoParaMostrar({ id: 'p1', nombre: null }, hacienda);
  chequear('un vínculo real muestra el nombre actual del animal',
    delCampo?.texto === 'Trueno' && delCampo.deAfuera === false);
  // El nombre se resuelve contra la lista y NO se guarda copiado: si al padre
  // le corrigen el nombre, la ficha del hijo lo dice bien sola.
  const renombrado = vinculoParaMostrar(
    { id: 'p1', nombre: null },
    [caballo({ id: 'p1', nombre: 'Trueno II', sexo: 'MACHO' })],
  );
  chequear('  y sigue al animal si le cambian el nombre',
    renombrado?.texto === 'Trueno II');

  const afuera = vinculoParaMostrar({ id: null, nombre: 'Gran Señor' }, hacienda);
  chequear('uno de afuera se marca como tal',
    afuera?.texto === 'Gran Señor' && afuera.deAfuera === true);
  chequear('  y no ofrece un id para abrir', afuera?.id === null);

  chequear('sin nada cargado no se muestra nada',
    vinculoParaMostrar({ id: null, nombre: null }, hacienda) === null);

  // Un id que ya no resuelve significa que el animal se borró de verdad. Se
  // dice, en vez de dejar la fila vacía: el vínculo existió, y eso es distinto
  // de no haber cargado nada.
  chequear('un id que ya no existe lo dice',
    vinculoParaMostrar({ id: 'fantasma', nombre: null }, hacienda)?.texto
      === 'Animal eliminado');

  chequear('el texto inicial del formulario sale de lo mismo',
    textoInicialDeVinculo({ id: 'm1', nombre: null }, hacienda) === 'Guapa'
    && textoInicialDeVinculo({ id: null, nombre: 'Gran Señor' }, hacienda) === 'Gran Señor'
    && textoInicialDeVinculo({ id: null, nombre: null }, hacienda) === '');
}

console.log(fallos === 0 ? '\nTodo OK\n' : `\n${fallos} fallas\n`);
process.exit(fallos === 0 ? 0 : 1);
