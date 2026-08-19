// Ejercita la lógica pura de src/periodo.ts sobre fechas fijas.
//
// Todas las funciones reciben `hoy` como parámetro justamente para esto: si
// leyeran la fecha del sistema, estos chequeos darían distinto según el día
// en que se corran y no servirían de nada.
//
// Correr:
//   npx esbuild scripts/verificar-periodo.ts --bundle --platform=node \
//     --format=esm --outfile=tmp.mjs && node tmp.mjs
import dayjs from 'dayjs';
import {
  cambiarTipoDePeriodo,
  enRango,
  esPeriodoDeHoy,
  etiquetaCortaDePeriodo,
  etiquetaDePeriodo,
  lunesDeLaSemana,
  mesDePeriodo,
  periodoInicial,
  rangoDePeriodo,
  sufijoDeArchivo,
  volverAHoy,
} from '../src/periodo';
import type { EstadoPeriodo, TipoPeriodo } from '../src/periodo';

let fallos = 0;
function chequear(nombre: string, condicion: boolean, extra: unknown = '') {
  if (condicion) {
    console.log(`  ok    ${nombre}`);
  } else {
    fallos++;
    console.log(`  FALLA ${nombre}`, extra);
  }
}

// Miércoles 12 de agosto de 2026.
const HOY = dayjs('2026-08-12');
const estado = (tipo: TipoPeriodo, extra: Partial<EstadoPeriodo> = {}): EstadoPeriodo => ({
  tipo, mes: '2026-03', dia: '2026-05-07', ...extra,
});

console.log('\nLunes de la semana');
{
  const lunes = (f: string) => lunesDeLaSemana(dayjs(f)).format('YYYY-MM-DD');
  chequear('un miércoles retrocede al lunes', lunes('2026-08-12') === '2026-08-10', lunes('2026-08-12'));
  chequear('un lunes se queda donde está', lunes('2026-08-10') === '2026-08-10');
  // El borde que rompe con startOf('week') de dayjs, que arranca en domingo.
  chequear('un DOMINGO pertenece a la semana que termina, no a la que empieza',
    lunes('2026-08-16') === '2026-08-10', lunes('2026-08-16'));
  chequear('un sábado también', lunes('2026-08-15') === '2026-08-10');
  chequear('cruza de mes hacia atrás', lunes('2026-09-02') === '2026-08-31', lunes('2026-09-02'));
}

console.log('\nRangos');
{
  const hoy = rangoDePeriodo(estado('hoy'), HOY)!;
  chequear('"hoy" es un solo día', hoy.desde === '2026-08-12' && hoy.hasta === '2026-08-12', hoy);

  const sem = rangoDePeriodo(estado('semana'), HOY)!;
  chequear('la semana va de lunes a domingo',
    sem.desde === '2026-08-10' && sem.hasta === '2026-08-16', sem);

  const mes = rangoDePeriodo(estado('mes'), HOY)!;
  chequear('el mes va del 1 al último día', mes.desde === '2026-03-01' && mes.hasta === '2026-03-31', mes);

  const feb = rangoDePeriodo(estado('mes', { mes: '2026-02' }), HOY)!;
  chequear('febrero termina el 28 (2026 no es bisiesto)', feb.hasta === '2026-02-28', feb.hasta);

  const bisiesto = rangoDePeriodo(estado('mes', { mes: '2024-02' }), HOY)!;
  chequear('febrero de un año bisiesto termina el 29', bisiesto.hasta === '2024-02-29', bisiesto.hasta);

  const dia = rangoDePeriodo(estado('dia'), HOY)!;
  chequear('"día" usa la fecha elegida', dia.desde === '2026-05-07' && dia.hasta === '2026-05-07', dia);

  chequear('"todas" no tiene rango', rangoDePeriodo(estado('todas'), HOY) === null);
}

console.log('\nEnRango');
{
  const sem = rangoDePeriodo(estado('semana'), HOY);
  chequear('el lunes entra (borde inicial)', enRango('2026-08-10', sem));
  chequear('el domingo entra (borde final)', enRango('2026-08-16', sem));
  chequear('el domingo anterior queda afuera', !enRango('2026-08-09', sem));
  chequear('el lunes siguiente queda afuera', !enRango('2026-08-17', sem));
  chequear('sin rango entra cualquier fecha', enRango('1999-01-01', null));
}

console.log('\nEtiquetas');
{
  chequear('"hoy" dice la fecha concreta',
    etiquetaDePeriodo(estado('hoy'), HOY) === 'Hoy (12/08/2026)',
    etiquetaDePeriodo(estado('hoy'), HOY));
  chequear('la semana dice los dos extremos',
    etiquetaDePeriodo(estado('semana'), HOY) === 'Semana del 10/08/2026 al 16/08/2026',
    etiquetaDePeriodo(estado('semana'), HOY));
  chequear('el mes va en castellano',
    etiquetaDePeriodo(estado('mes'), HOY) === 'Marzo 2026',
    etiquetaDePeriodo(estado('mes'), HOY));
  chequear('el día va en formato de acá',
    etiquetaDePeriodo(estado('dia'), HOY) === '07/05/2026');
  chequear('"todas" se nombra sin fechas',
    etiquetaDePeriodo(estado('todas'), HOY) === 'Todo el historial');
}

console.log('\nMes del período (para el gráfico)');
{
  chequear('"hoy" cae en el mes de hoy', mesDePeriodo(estado('hoy'), HOY) === '2026-08');
  chequear('el mes elegido manda', mesDePeriodo(estado('mes'), HOY) === '2026-03');
  chequear('el día elegido manda', mesDePeriodo(estado('dia'), HOY) === '2026-05');
  // Una semana a caballo entre dos meses: manda el final.
  const cruza = estado('semana');
  chequear('una semana normal cae en su mes', mesDePeriodo(cruza, HOY) === '2026-08');
  chequear('"todas" cae en el mes actual', mesDePeriodo(estado('todas'), HOY) === '2026-08');
}

console.log('\nNombre de archivo');
{
  const sufijos = (['todas', 'hoy', 'semana', 'mes', 'dia'] as TipoPeriodo[])
    .map((t) => sufijoDeArchivo(estado(t), HOY));
  chequear('ninguno lleva espacios ni tildes',
    sufijos.every((s) => !/[\sÀ-ſ]/.test(s)), sufijos);
  chequear('el de mes usa el mes elegido', sufijoDeArchivo(estado('mes'), HOY) === '2026-03');
  chequear('el de semana identifica cuál', sufijoDeArchivo(estado('semana'), HOY) === 'semana-2026-08-10');
  chequear('no hay dos iguales entre tipos distintos',
    new Set(sufijos).size === sufijos.length, sufijos);
}

console.log('\nEstado inicial');
{
  const ini = periodoInicial('mes', HOY);
  chequear('arranca con el tipo pedido', ini.tipo === 'mes');
  chequear('el mes arranca en el actual', ini.mes === '2026-08', ini.mes);
  chequear('el día arranca en hoy', ini.dia === '2026-08-12', ini.dia);
}

console.log('\nSemana anclada (la que necesita la navegación con flechas)');
{
  // Sin ancla la semana sigue siendo la de HOY: es lo que ven Agenda y Caja,
  // que nunca la escriben. Si esto cambiara, esas dos vistas cambiarían de
  // significado sin que nadie las haya tocado.
  chequear('sin ancla, la semana es la de hoy',
    rangoDePeriodo(estado('semana'), HOY)!.desde === '2026-08-10');

  const anclada = rangoDePeriodo(estado('semana', { semana: '2026-05-07' }), HOY)!;
  chequear('con ancla manda el ancla',
    anclada.desde === '2026-05-04' && anclada.hasta === '2026-05-10', anclada);

  // El ancla puede caer cualquier día: el domingo es el borde que rompía con
  // startOf('week') y tiene que seguir cayendo en la semana que TERMINA.
  const domingo = rangoDePeriodo(estado('semana', { semana: '2026-08-16' }), HOY)!;
  chequear('un ancla en domingo pertenece a la semana que termina',
    domingo.desde === '2026-08-10' && domingo.hasta === '2026-08-16', domingo);
}

console.log('\nCambio de granularidad');
{
  // Lo que hace usable navegar: cambiar de mes a semana no puede devolverte a
  // hoy, o revisar un mes viejo día por día sería imposible.
  const aSemana = cambiarTipoDePeriodo(estado('mes'), 'semana', HOY);
  chequear('de "Marzo 2026" a semana se queda en marzo',
    rangoDePeriodo(aSemana, HOY)!.desde === '2026-02-23', rangoDePeriodo(aSemana, HOY));
  chequear('de mes a día cae en el primero del mes',
    cambiarTipoDePeriodo(estado('mes'), 'dia', HOY).dia === '2026-03-01');
  chequear('de día a mes cae en el mes de ese día',
    cambiarTipoDePeriodo(estado('dia'), 'mes', HOY).mes === '2026-05');
  // "Todas" no tiene dónde estaba parado nadie: se arranca en hoy.
  chequear('de "todas" a mes arranca en el mes actual',
    cambiarTipoDePeriodo(estado('todas'), 'mes', HOY).mes === '2026-08');
}

console.log('\nVolver a hoy');
{
  const vuelto = volverAHoy(estado('mes'), HOY);
  chequear('conserva la granularidad', vuelto.tipo === 'mes');
  chequear('cae en el mes actual', vuelto.mes === '2026-08', vuelto.mes);
  // El ancla tiene que quedar limpia: si sobreviviera, "Hoy" desde una semana
  // vieja seguiría mostrando la semana vieja.
  const semanaVuelta = volverAHoy(estado('semana', { semana: '2026-05-07' }), HOY);
  chequear('"Hoy" desde una semana vieja vuelve a la semana actual',
    rangoDePeriodo(semanaVuelta, HOY)!.desde === '2026-08-10',
    rangoDePeriodo(semanaVuelta, HOY));
}

console.log('\n¿El período contiene hoy?');
{
  chequear('el mes actual sí', esPeriodoDeHoy(estado('mes', { mes: '2026-08' }), HOY));
  chequear('un mes viejo no', !esPeriodoDeHoy(estado('mes'), HOY));
  chequear('la semana de hoy sí', esPeriodoDeHoy(estado('semana'), HOY));
  chequear('una semana vieja no',
    !esPeriodoDeHoy(estado('semana', { semana: '2026-05-07' }), HOY));
  chequear('"hoy" siempre sí', esPeriodoDeHoy(estado('hoy'), HOY));
  chequear('"todas" incluye hoy', esPeriodoDeHoy(estado('todas'), HOY));
}

console.log('\nEtiqueta corta (celular)');
{
  chequear('la semana se dice con los dos extremos y sin año',
    etiquetaCortaDePeriodo(estado('semana'), HOY) === '10/08 al 16/08',
    etiquetaCortaDePeriodo(estado('semana'), HOY));
  chequear('entra en una pantalla angosta',
    etiquetaCortaDePeriodo(estado('semana'), HOY).length <= 16);
  chequear('el mes no se toca',
    etiquetaCortaDePeriodo(estado('mes'), HOY) === 'Marzo 2026');
  chequear('el día no se toca',
    etiquetaCortaDePeriodo(estado('dia'), HOY) === '07/05/2026');
}

console.log(fallos === 0 ? '\nTodo OK\n' : `\n${fallos} fallas\n`);
process.exit(fallos === 0 ? 0 : 1);
