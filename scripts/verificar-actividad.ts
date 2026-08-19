// Ejercita la lógica pura de src/actividad.ts: cómo se agrupa por día el
// Registro de actividad y cómo se dice cuándo se cargó cada cosa.
//
// Correr:
//   npx esbuild scripts/verificar-actividad.ts --bundle --platform=node \
//     --format=esm --outfile=tmp.mjs && node tmp.mjs
import {
  agruparPorDia,
  cargaCompacta,
  coincideActividad,
  etiquetaDeDia,
  textoDeCarga,
} from '../src/actividad';
import type { ActividadItem } from '../src/hooks/useActividad';

let fallos = 0;
function chequear(nombre: string, condicion: boolean, extra: unknown = '') {
  if (condicion) {
    console.log(`  ok    ${nombre}`);
  } else {
    fallos++;
    console.log(`  FALLA ${nombre}`, extra);
  }
}

// Miércoles 19 de agosto de 2026.
const HOY = '2026-08-19';

const item = (p: Partial<ActividadItem> & { id: string }): ActividadItem => ({
  fecha: HOY,
  registradoEn: `${HOY}T15:00:00.000Z`,
  categoria: 'EVENTO',
  etiqueta: 'Vacunación',
  titulo: 'Vacunación — Trueno',
  ...p,
});

console.log('\nEtiqueta del día');
{
  chequear('hoy se llama "Hoy"', etiquetaDeDia(HOY, HOY) === 'Hoy');
  chequear('ayer se llama "Ayer"', etiquetaDeDia('2026-08-18', HOY) === 'Ayer');
  // Una fecha se tipea a mano y puede quedar adelantada: se dice, no se
  // esconde entre los días normales.
  chequear('mañana se llama "Mañana"', etiquetaDeDia('2026-08-20', HOY) === 'Mañana');
  chequear('el resto lleva día de la semana y fecha',
    etiquetaDeDia('2026-08-17', HOY) === 'Lunes 17/08/2026',
    etiquetaDeDia('2026-08-17', HOY));
  chequear('un domingo se nombra domingo',
    etiquetaDeDia('2026-08-16', HOY) === 'Domingo 16/08/2026',
    etiquetaDeDia('2026-08-16', HOY));
  chequear('cruza de mes hacia atrás',
    etiquetaDeDia('2026-07-31', HOY) === 'Viernes 31/07/2026',
    etiquetaDeDia('2026-07-31', HOY));
  // El borde de "ayer" tiene que valer también cuando cambia el mes: el 1 a la
  // mañana, lo del 31 sigue siendo ayer.
  chequear('"ayer" cruza el fin de mes', etiquetaDeDia('2026-07-31', '2026-08-01') === 'Ayer');
  chequear('"ayer" cruza el fin de año', etiquetaDeDia('2025-12-31', '2026-01-01') === 'Ayer');
  // Con medianoche UTC en vez de mediodía, cualquier corrimiento de huso
  // devolvía el día anterior y el nombre no coincidía con la fecha de al lado.
  chequear('el día de la semana coincide con la fecha en un 1° de mes',
    etiquetaDeDia('2026-03-01', HOY) === 'Domingo 01/03/2026',
    etiquetaDeDia('2026-03-01', HOY));
}

console.log('\nAgrupado por día');
{
  const items = [
    item({ id: 'a', fecha: '2026-08-19' }),
    item({ id: 'b', fecha: '2026-08-19' }),
    item({ id: 'c', fecha: '2026-08-17' }),
    item({ id: 'd', fecha: '2026-08-18' }),
  ];
  const grupos = agruparPorDia(items, HOY);

  chequear('un grupo por día distinto', grupos.length === 3, grupos.map((g) => g.fecha));
  chequear('del más reciente al más viejo',
    grupos.map((g) => g.fecha).join() === '2026-08-19,2026-08-18,2026-08-17',
    grupos.map((g) => g.fecha));
  chequear('el día de hoy encabeza como "Hoy"', grupos[0].etiqueta === 'Hoy');
  chequear('las dos de hoy caen juntas', grupos[0].items.length === 2);
  chequear('conserva el orden de adentro',
    grupos[0].items.map((i) => i.id).join() === 'a,b',
    grupos[0].items.map((i) => i.id));
  chequear('no se pierde ni se duplica ninguna',
    grupos.reduce((n, g) => n + g.items.length, 0) === items.length);
  chequear('una lista vacía da cero grupos', agruparPorDia([], HOY).length === 0);
}

console.log('\nBuscador');
{
  const vacunacion = item({
    id: 'v',
    fecha: '2026-08-17',
    etiqueta: 'Vacunación',
    titulo: 'Vacunación — Relámpago',
    detalle: 'Influenza equina',
    caballoNombre: 'Relámpago',
  });
  const busca = (texto: string) => coincideActividad(vacunacion, texto, HOY);

  chequear('sin texto pasa todo', busca(''));
  chequear('encuentra por animal', busca('relampago'));
  chequear('sin tildes y sin mayúsculas', busca('RELÁMPAGO') && busca('relam'));
  chequear('encuentra por tipo de actividad', busca('vacu'));
  chequear('encuentra por detalle', busca('influenza'));
  // Por COMIENZO de palabra, igual que en toda la app: "lampago" no trae a
  // Relámpago.
  chequear('no busca por el medio de una palabra', !busca('lampago'));
  chequear('lo que no está no aparece', !busca('doma'));

  // La fecha se busca de las dos formas en que la gente la nombra.
  chequear('encuentra por fecha escrita', busca('17/08/2026'));
  chequear('encuentra por el día suelto', busca('17'));
  chequear('encuentra por el día de la semana', busca('lunes'));
  // Y lo que se ve en pantalla se puede buscar: el encabezado dice "Ayer".
  chequear('encuentra por "ayer"',
    coincideActividad(item({ id: 'x', fecha: '2026-08-18' }), 'ayer', HOY));
  chequear('encuentra por "hoy"',
    coincideActividad(item({ id: 'y', fecha: HOY }), 'hoy', HOY));
  chequear('"ayer" no trae lo de otro día', !busca('ayer'));
}

console.log('\nCuándo se cargó (que no es cuándo pasó)');
{
  // Mismo día: alcanza con la hora, el día ya lo dice el encabezado del grupo.
  chequear('cargado el mismo día dice sólo la hora',
    textoDeCarga('2026-08-19', '2026-08-19T15:30:00.000Z') === 'Cargado 12:30',
    textoDeCarga('2026-08-19', '2026-08-19T15:30:00.000Z'));

  // La palabra tiene que estar SIEMPRE: es lo único que impide leer esa hora
  // como la hora del evento.
  chequear('nunca queda una hora suelta',
    textoDeCarga('2026-08-19', '2026-08-19T15:30:00.000Z').startsWith('Cargado'));
  // Y tiene que entrar en su columna: la versión larga se cortaba en 900px.
  chequear('entra en la columna',
    textoDeCarga('2026-08-15', '2026-08-19T15:30:00.000Z').length <= 25,
    textoDeCarga('2026-08-15', '2026-08-19T15:30:00.000Z'));

  // Otro día: sin la fecha, la hora suelta se lee como la hora del evento.
  chequear('cargado otro día dice la fecha entera',
    textoDeCarga('2026-08-15', '2026-08-19T15:30:00.000Z') === 'Cargado 19/08/2026 12:30',
    textoDeCarga('2026-08-15', '2026-08-19T15:30:00.000Z'));

  // El borde que importa: cargado a las 22:30 de acá, el timestamp UTC ya
  // pasó a la medianoche del día siguiente. Recortando el ISO a diez
  // caracteres, esto diría que se cargó otro día — y es el mismo.
  chequear('una carga de las 22:30 sigue siendo del mismo día',
    textoDeCarga('2026-03-25', '2026-03-26T01:30:00.000Z') === 'Cargado 22:30',
    textoDeCarga('2026-03-25', '2026-03-26T01:30:00.000Z'));

  chequear('la versión del PDF no repite la palabra',
    cargaCompacta('2026-08-19', '2026-08-19T15:30:00.000Z') === '12:30');
  chequear('la del PDF también lleva la fecha cuando difiere',
    cargaCompacta('2026-08-15', '2026-08-19T15:30:00.000Z') === '19/08/2026 12:30',
    cargaCompacta('2026-08-15', '2026-08-19T15:30:00.000Z'));
}

console.log(fallos === 0 ? '\nTodo OK\n' : `\n${fallos} fallas\n`);
process.exit(fallos === 0 ? 0 : 1);
