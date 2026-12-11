// Ejercita las reglas nuevas de la migración 016: qué evento mueve al animal de
// ETAPA, qué evento cambia el ESTADO REPRODUCTIVO de la yegua, y el reparto de
// tipos por sexo. No levanta la UI ni toca Supabase.
//
// Correr:
//   npx esbuild scripts/verificar-categoria.ts --bundle --platform=node \
//     --format=esm --outfile=tmp.mjs && node tmp.mjs
import {
  CALIFICACIONES,
  CATEGORIAS_ADULTO,
  CATEGORIAS_CRIA,
  RESULTADO_PRENADA,
  RESULTADO_VACIA,
  efectoEnCategoria,
  efectoEnEstadoReproductivo,
  esCategoriaDeCria,
  estadoReproductivoTrasCambioDeSexo,
} from '../src/types';
import { CATEGORIAS, TIPOS, TIPOS_POR_SEXO } from '../src/validaciones';
import {
  LABEL_CALIFICACION, LABEL_CATEGORIA, LABEL_ESTADO_REPRODUCTIVO, LABEL_TIPO,
  textoCategoria, textoTipo,
} from '../src/formato';
import type { CategoriaCaballo, TipoEvento } from '../src/types';

let fallos = 0;
function chequear(nombre: string, condicion: boolean, extra: unknown = '') {
  if (condicion) {
    console.log(`  ok    ${nombre}`);
  } else {
    fallos++;
    console.log(`  FALLA ${nombre}`, extra);
  }
}

const NO_CAMBIA = 'NO_CAMBIA';

const categoriaTras = (
  tipo: TipoEvento,
  categoriaActual: CategoriaCaballo | null,
): string => {
  const e = efectoEnCategoria(tipo, { categoriaActual });
  return e.cambia ? e.categoria : NO_CAMBIA;
};

const reproTras = (
  tipo: TipoEvento,
  ctx: Parameters<typeof efectoEnEstadoReproductivo>[1],
): string => {
  const e = efectoEnEstadoReproductivo(tipo, ctx);
  return e.cambia ? e.estado : NO_CAMBIA;
};

console.log('\nLa cría se mueve de etapa por EVENTO, no por edad');
{
  chequear('DESTETE lleva de AL_PIE a DESTETE',
    categoriaTras('DESTETE', 'AL_PIE') === 'DESTETE');
  chequear('INICIO_RECRIA lleva de DESTETE a RECRIA',
    categoriaTras('INICIO_RECRIA', 'DESTETE') === 'RECRIA');
  chequear('DOMA lleva de RECRIA a EN_DOMA',
    categoriaTras('DOMA', 'RECRIA') === 'EN_DOMA');
  // Decisión de Gero: por ahora cae en NUEVO; más adelante el evento va a
  // preguntar a qué categoría de adulto pasa.
  chequear('FIN_DOMA lleva de EN_DOMA a NUEVO',
    categoriaTras('FIN_DOMA', 'EN_DOMA') === 'NUEVO');

  // Un animal cargado antes de la 016 llega con la categoría en NULL. El
  // evento tiene que poder acomodarlo igual, no quedarse esperando un valor
  // previo que nunca va a existir.
  chequear('un destete sobre una categoría NULL igual la escribe',
    categoriaTras('DESTETE', null) === 'DESTETE');
}

console.log('\nLo que NO mueve de etapa');
{
  chequear('una vacunación no cambia la etapa',
    categoriaTras('VACUNACION', 'AL_PIE') === NO_CAMBIA);
  chequear('un parto no cambia la etapa de la madre',
    categoriaTras('PARTO', 'TRABAJO') === NO_CAMBIA);
  // Mismo criterio que efectoEnCondicion y efectoEnPotrero: sin esto, cargar
  // dos destetes seguidos avisaba de un cambio que no pasó y escribía en la
  // base al pedo.
  chequear('un segundo destete sobre un destete no es un cambio',
    categoriaTras('DESTETE', 'DESTETE') === NO_CAMBIA);
  chequear('una doma sobre un animal ya EN_DOMA no es un cambio',
    categoriaTras('DOMA', 'EN_DOMA') === NO_CAMBIA);
  // Las de adulto se cambian A MANO, y en lote: atarlas a un evento obligaría
  // a inventar un evento por cada una que nadie querría cargar cada vez que un
  // caballo entra en descanso.
  chequear('ningún evento lleva a TRABAJO',
    (['DESTETE', 'INICIO_RECRIA', 'DOMA', 'FIN_DOMA', 'OTRO'] as TipoEvento[])
      .every((t) => categoriaTras(t, 'DESCANSO') !== 'TRABAJO'));
  // Vale para TODAS las de adulto, no sólo para las que había en la 016:
  // REPRODUCCION y PASEO se sumaron después y entran por la misma puerta (a
  // mano), así que el chequeo se hace contra la lista y no contra una copia.
  chequear('ningún evento lleva a una categoría de adulto salvo NUEVO',
    (['DESTETE', 'INICIO_RECRIA', 'DOMA', 'FIN_DOMA', 'OTRO'] as TipoEvento[])
      .every((t) => CATEGORIAS_ADULTO
        .filter((c) => c !== 'NUEVO')
        .every((c) => categoriaTras(t, 'TRABAJO') !== c)));
}

console.log('\nEstado reproductivo de la yegua');
{
  const yegua = { sexo: 'HEMBRA' as const, estadoActual: null };

  chequear('SERVICIO la deja EN_SERVICIO',
    reproTras('SERVICIO', yegua) === 'EN_SERVICIO');
  chequear('un tacto preñada la deja PREÑADA',
    reproTras('TACTO', { ...yegua, resultado: RESULTADO_PRENADA }) === 'PREÑADA');
  chequear('un tacto vacía la deja VACIA',
    reproTras('TACTO', { ...yegua, resultado: RESULTADO_VACIA }) === 'VACIA');
  chequear('PREÑEZ funciona igual que TACTO',
    reproTras('PREÑEZ', { ...yegua, resultado: RESULTADO_PRENADA }) === 'PREÑADA');
  // Más de lo que hacía cuando la preñez vivía en el array: allá el parto sólo
  // la SACABA y la yegua quedaba sin decir nada. Después de parir sí se sabe
  // cómo viene.
  chequear('PARTO la deja VACIA',
    reproTras('PARTO', { sexo: 'HEMBRA', estadoActual: 'PREÑADA' }) === 'VACIA');

  // Un tacto del que nadie anotó el resultado no autoriza a afirmar ni que
  // está preñada ni que está vacía.
  chequear('un tacto SIN resultado no afirma nada',
    reproTras('TACTO', yegua) === NO_CAMBIA);
  chequear('un resultado que no es ninguno de los dos no afirma nada',
    reproTras('TACTO', { ...yegua, resultado: 'positivo' }) === NO_CAMBIA);

  chequear('un tacto preñada sobre una que ya está preñada no es un cambio',
    reproTras('TACTO', { sexo: 'HEMBRA', estadoActual: 'PREÑADA', resultado: RESULTADO_PRENADA })
    === NO_CAMBIA);
  chequear('una vacunación no toca el estado reproductivo',
    reproTras('VACUNACION', { sexo: 'HEMBRA', estadoActual: 'PREÑADA' }) === NO_CAMBIA);
}

console.log('\nEl estado reproductivo es SÓLO de hembras');
{
  // El guard va en la función pura y no sólo en el formulario: es el único
  // lugar que lo garantiza para cualquier camino futuro (una carga masiva, una
  // RPC). Mismo criterio que el trigger de potrero_desde y que el CHECK de dos
  // columnas en la base.
  const macho = { sexo: 'MACHO' as const, estadoActual: null };
  chequear('un macho no queda EN_SERVICIO', reproTras('SERVICIO', macho) === NO_CAMBIA);
  chequear('un macho no queda PREÑADA',
    reproTras('TACTO', { ...macho, resultado: RESULTADO_PRENADA }) === NO_CAMBIA);
  chequear('un macho no queda VACIA', reproTras('PARTO', macho) === NO_CAMBIA);
}

console.log('\nCorregir el SEXO y el estado reproductivo');
{
  // El caso que rompía la edición: el CHECK de la base cruza las dos columnas,
  // así que un UPDATE que cambia el sexo sin limpiar el estado reproductivo es
  // RECHAZADO por Postgres y el usuario ve "violates check constraint".
  chequear('pasar a MACHO borra el estado reproductivo',
    estadoReproductivoTrasCambioDeSexo('MACHO', 'PREÑADA') === null);
  chequear('y también si estaba vacía o en servicio',
    estadoReproductivoTrasCambioDeSexo('MACHO', 'VACIA') === null
    && estadoReproductivoTrasCambioDeSexo('MACHO', 'EN_SERVICIO') === null);

  // Seguir siendo hembra no toca nada: corregir el pelaje de una yegua preñada
  // no puede dejarla sin preñez.
  chequear('sigue siendo HEMBRA: el estado se conserva',
    estadoReproductivoTrasCambioDeSexo('HEMBRA', 'PREÑADA') === 'PREÑADA');

  // Al revés no se inventa nada: una recién corregida a hembra queda en null,
  // que es "todavía no se sabe" y NO "vacía".
  chequear('pasar a HEMBRA no inventa un estado',
    estadoReproductivoTrasCambioDeSexo('HEMBRA', null) === null
    && estadoReproductivoTrasCambioDeSexo('HEMBRA', undefined) === null);
  chequear('un macho sin estado sigue sin estado',
    estadoReproductivoTrasCambioDeSexo('MACHO', null) === null);
}

console.log('\nLa etapa NO depende del sexo, el tipo SÍ');
{
  // Se evaluó reservar las categorías de adulto para los machos —el pizarrón
  // las dibuja en una rama aparte de las yeguas— y se descartó: una yegua
  // también entra en training y también descansa.
  chequear('TIPOS_POR_SEXO reparte los cuatro tipos sin superposición',
    TIPOS_POR_SEXO.MACHO.length + TIPOS_POR_SEXO.HEMBRA.length === TIPOS.length
    && TIPOS_POR_SEXO.MACHO.every((t) => !TIPOS_POR_SEXO.HEMBRA.includes(t)));
  chequear('un macho es padrillo o capado',
    TIPOS_POR_SEXO.MACHO.join(',') === 'PADRILLO,CAPADO');
  chequear('una hembra es de manada o receptora',
    TIPOS_POR_SEXO.HEMBRA.join(',') === 'MANADA,RECEPTORA');
}

console.log('\nCatálogos completos y sin agujeros');
{
  // El Record exhaustivo de TypeScript ya obliga a que estén todas, pero no a
  // que digan algo: un label vacío pasa el compilador y deja la fila en blanco.
  chequear('las diez categorías tienen etiqueta',
    CATEGORIAS.length === 10
    && CATEGORIAS.every((c) => (LABEL_CATEGORIA[c] ?? '').trim() !== ''));
  chequear('los cuatro tipos tienen etiqueta',
    TIPOS.every((t) => (LABEL_TIPO[t] ?? '').trim() !== ''));
  chequear('los tres estados reproductivos tienen etiqueta',
    (['EN_SERVICIO', 'VACIA', 'PREÑADA'] as const)
      .every((e) => (LABEL_ESTADO_REPRODUCTIVO[e] ?? '').trim() !== ''));
  chequear('las cinco calificaciones tienen etiqueta',
    CALIFICACIONES.length === 5
    && CALIFICACIONES.every((c) => (LABEL_CALIFICACION[c] ?? '').trim() !== ''));
  chequear('la calificación va de A (mejor) a E',
    CALIFICACIONES.join('') === 'ABCDE');

  chequear('cría y adulto cubren todas las categorías sin superposición',
    CATEGORIAS_CRIA.length + CATEGORIAS_ADULTO.length === CATEGORIAS.length
    && CATEGORIAS_CRIA.every((c) => !CATEGORIAS_ADULTO.includes(c)));
  chequear('esCategoriaDeCria distingue los dos grupos',
    CATEGORIAS_CRIA.every(esCategoriaDeCria)
    && CATEGORIAS_ADULTO.every((c) => !esCategoriaDeCria(c)));
  // Las cuatro de cría son exactamente los destinos de los cuatro eventos de
  // etapa, menos NUEVO, que ya es de adulto. Si mañana se agrega una etapa de
  // cría sin su evento, queda sin forma de entrar y esto lo marca.
  chequear('cada etapa de cría tiene un evento que lleva a ella',
    CATEGORIAS_CRIA.every((c) => (['DESTETE', 'INICIO_RECRIA', 'DOMA', 'FIN_DOMA'] as TipoEvento[])
      .some((t) => categoriaTras(t, null) === c) || c === 'AL_PIE'));
}

console.log('\nSin dato: se dice que falta, no un guión');
{
  chequear('sin categoría', textoCategoria(null) === 'Sin categoría');
  chequear('sin tipo (animal de antes de la 016)', textoTipo(null) === 'Sin tipo');
  chequear('con tipo, su etiqueta', textoTipo('PADRILLO') === LABEL_TIPO.PADRILLO);
}

console.log(fallos === 0 ? '\nTodo OK\n' : `\n${fallos} fallas\n`);
process.exit(fallos === 0 ? 0 : 1);
