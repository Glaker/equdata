// Ejercita el PARTO ESTIMADO (src/parto.ts): la cuenta de los 340 días, de
// dónde sale la fecha (meses del tacto o servicio cargado), la fila que se
// anota en la Agenda, cuándo deja de aplicar, la ventana de la campana y la
// agrupación de la Agenda. No levanta la UI ni toca Supabase.
//
// Correr:
//   npx esbuild scripts/verificar-parto.ts --bundle --platform=node \
//     --format=esm --outfile=tmp.mjs && node tmp.mjs
import {
  ANTICIPACION_PARTO,
  DIAS_GESTACION,
  OPCIONES_MESES_GESTACION,
  TIPO_PARTO_ESTIMADO,
  agruparPartos,
  dejaPrenada,
  estimarParto,
  fechaPartoEstimado,
  fechaServicioPorGestacion,
  filaAgendaParto,
  indexarCaballos,
  mesesDeEvento,
  mesesGestacionValidos,
  partoEnVentanaDeAviso,
  partoYaNoAplica,
  partosParaAvisar,
  servicioVigente,
  textoGestacion,
} from '../src/parto';
import { diasEntre } from '../src/agenda';
import { textoTipoTarea } from '../src/formato';
import { RESULTADO_PRENADA, RESULTADO_VACIA } from '../src/types';
import type { Caballo, Evento } from '../src/types';

let fallos = 0;
function chequear(nombre: string, condicion: boolean, extra: unknown = '') {
  if (condicion) {
    console.log(`  ok    ${nombre}`);
  } else {
    fallos++;
    console.log(`  FALLA ${nombre}`, extra);
  }
}

// Un jueves: 10/12/2026.
const HOY = '2026-12-10';

console.log('\nLa cuenta');
{
  chequear('340 días de gestación (relevamiento, Actividad N° 2)', DIAS_GESTACION === 340);
  chequear('el parto cae 340 días después del servicio',
    diasEntre('2026-10-01', fechaPartoEstimado('2026-10-01')) === 340, fechaPartoEstimado('2026-10-01'));
  chequear('servicio 01/10/2026 → parto 06/09/2027', fechaPartoEstimado('2026-10-01') === '2027-09-06');
  // 2 meses × 30,4 = 60,8 → 61 días antes del tacto.
  chequear('tacto del 01/12 con 2 meses → servicio 61 días antes',
    fechaServicioPorGestacion('2026-12-01', 2) === '2026-10-01', fechaServicioPorGestacion('2026-12-01', 2));
  chequear('la fecha con hora no corre el día',
    fechaServicioPorGestacion('2026-12-01T03:00:00Z', 2) === '2026-10-01');
  chequear('un año bisiesto en el medio no corre la cuenta',
    diasEntre('2027-06-01', fechaPartoEstimado('2027-06-01')) === 340);
}

console.log('\nMeses de gestación');
{
  chequear('se ofrecen de 1 a 11', OPCIONES_MESES_GESTACION.length === 11
    && OPCIONES_MESES_GESTACION[0].label === '1 mes' && OPCIONES_MESES_GESTACION[10].value === '11');
  chequear('"3" (del desplegable) vale 3', mesesGestacionValidos('3') === 3);
  chequear('0 no es un mes de gestación', mesesGestacionValidos(0) === null);
  chequear('12 no: a los 11 la yegua está pariendo', mesesGestacionValidos(12) === null);
  chequear('vacío no es 0', mesesGestacionValidos('') === null);
  chequear('basura no es un número', mesesGestacionValidos('dos') === null);
  chequear('leídos del jsonb del evento', mesesDeEvento({ meses_gestacion: 4 }) === 4);
  chequear('un jsonb sin la clave no rompe', mesesDeEvento({ batch_id: 'x' }) === null);
  chequear('un jsonb null no rompe', mesesDeEvento(null) === null);
  chequear('texto en singular y plural',
    textoGestacion(1) === '1 mes de gestación' && textoGestacion(5) === '5 meses de gestación');
}

console.log('\nQué evento deja preñada (la regla de efectoEnEstadoReproductivo)');
{
  chequear('TACTO "Preñada" en una hembra', dejaPrenada('TACTO', 'HEMBRA', RESULTADO_PRENADA));
  chequear('PREÑEZ "Preñada" en una hembra', dejaPrenada('PREÑEZ', 'HEMBRA', RESULTADO_PRENADA));
  chequear('TACTO "Vacía" no', !dejaPrenada('TACTO', 'HEMBRA', RESULTADO_VACIA));
  chequear('TACTO sin resultado no', !dejaPrenada('TACTO', 'HEMBRA', null));
  chequear('un macho nunca', !dejaPrenada('TACTO', 'MACHO', RESULTADO_PRENADA));
  chequear('una ecografía no', !dejaPrenada('ECOGRAFIA', 'HEMBRA', RESULTADO_PRENADA));
}

console.log('\nEl servicio que cuenta');
{
  const ev = (tipo: Evento['tipo'], fecha_evento: string) => ({ tipo, fecha_evento });
  chequear('el último servicio antes del tacto',
    servicioVigente([ev('SERVICIO', '2026-09-01'), ev('SERVICIO', '2026-10-05')], '2026-12-01') === '2026-10-05');
  chequear('un servicio POSTERIOR al tacto no cuenta',
    servicioVigente([ev('SERVICIO', '2026-12-05')], '2026-12-01') === null);
  chequear('un servicio anterior al último parto es de la cría que ya nació',
    servicioVigente([ev('SERVICIO', '2025-10-01'), ev('PARTO', '2026-09-01')], '2026-12-01') === null);
  chequear('uno de más de 340 días no puede ser de esta preñez',
    servicioVigente([ev('SERVICIO', '2025-11-01')], '2026-12-01') === null);
  chequear('sin servicios, null', servicioVigente([ev('VACUNACION', '2026-10-01')], '2026-12-01') === null);
}

console.log('\nDe dónde sale la fecha');
{
  const porMeses = estimarParto({ fechaEvento: '2026-12-01', mesesGestacion: '2' });
  chequear('con meses: desde el tacto', porMeses?.desde === 'meses' && porMeses.fecha === '2027-09-06', porMeses);
  const porServicio = estimarParto({ fechaEvento: '2026-12-01', fechaServicio: '2026-10-05' });
  chequear('sin meses: desde el servicio cargado',
    porServicio?.desde === 'servicio' && porServicio.fecha === fechaPartoEstimado('2026-10-05'), porServicio);
  // Los meses que eligió el veterinario mandan: el último servicio puede no
  // ser el que prendió (decisión documentada en parto.ts).
  const ambos = estimarParto({ fechaEvento: '2026-12-01', mesesGestacion: 2, fechaServicio: '2026-10-25' });
  chequear('con los dos, mandan los meses del tacto', ambos?.desde === 'meses' && ambos.servicio === '2026-10-01', ambos);
  chequear('sin meses ni servicio, no hay fecha', estimarParto({ fechaEvento: '2026-12-01' }) === null);
}

console.log('\nLa fila de la Agenda');
{
  const fila = filaAgendaParto({
    campoId: 'c1', caballoId: 'y1', nombre: 'Guapa', fechaEvento: '2026-12-01', mesesGestacion: 2,
  });
  chequear('se arma', fila !== null);
  chequear('título "Parto: <yegua>"', fila?.titulo === 'Parto: Guapa');
  chequear('tipo PARTO_ESTIMADO (como RodeoControl)', fila?.tipo === TIPO_PARTO_ESTIMADO);
  chequear('fecha del parto estimado', fila?.fecha_programada === '2027-09-06');
  chequear('avisa una semana antes', fila?.dias_anticipacion === ANTICIPACION_PARTO && ANTICIPACION_PARTO === 7);
  chequear('va pendiente y atada a la yegua', fila?.completado === false && fila.caballo_id === 'y1');
  chequear('la descripción dice que es estimada y de dónde sale',
    !!fila?.descripcion.includes('estimada') && fila.descripcion.includes('2 meses de gestación'), fila?.descripcion);
  const porServicio = filaAgendaParto({
    campoId: 'c1', caballoId: 'y1', nombre: 'Guapa', fechaEvento: '2026-12-01', fechaServicio: '2026-10-05',
  });
  chequear('desde el servicio, la descripción lo nombra',
    !!porServicio?.descripcion.includes('servicio del 05/10/2026'), porServicio?.descripcion);
  chequear('sin de dónde sacar la fecha, no hay fila',
    filaAgendaParto({ campoId: 'c1', caballoId: 'y1', nombre: 'Guapa', fechaEvento: '2026-12-01' }) === null);
  chequear('en pantalla el tipo se lee "Parto estimado"', textoTipoTarea(TIPO_PARTO_ESTIMADO) === 'Parto estimado');
}

console.log('\nCuándo deja de aplicar');
{
  const yegua = (id: string, p: Partial<Caballo>) => ({ id, estado: 'ACTIVO', estado_reproductivo: 'PREÑADA', ...p }) as Caballo;
  const porId = indexarCaballos([
    yegua('prenada', {}),
    yegua('pario', { estado_reproductivo: 'VACIA' }),
    yegua('vendida', { estado: 'VENDIDO' }),
    yegua('sinDato', { estado_reproductivo: null }),
  ]);
  const parto = (caballo_id: string) => ({ tipo: TIPO_PARTO_ESTIMADO, caballo_id });
  chequear('sigue preñada: aplica', !partoYaNoAplica(parto('prenada'), porId));
  chequear('ya parió o quedó vacía: no aplica', partoYaNoAplica(parto('pario'), porId));
  chequear('vendida: no aplica', partoYaNoAplica(parto('vendida'), porId));
  chequear('sin estado reproductivo: no aplica (nadie dice que esté preñada)', partoYaNoAplica(parto('sinDato'), porId));
  // Esconder algo por falta de datos es peor que mostrar uno de más.
  chequear('yegua que no está en la lista: el parto se queda', !partoYaNoAplica(parto('otra'), porId));
  chequear('una tarea común nunca "no aplica"',
    !partoYaNoAplica({ tipo: 'VACUNACION', caballo_id: 'pario' }, porId));
}

console.log('\nLa campana');
{
  chequear('45 días antes entra', partoEnVentanaDeAviso('2027-01-24', HOY));
  chequear('46 días antes todavía no', !partoEnVentanaDeAviso('2027-01-25', HOY));
  chequear('30 días atrasado sigue', partoEnVentanaDeAviso('2026-11-10', HOY));
  chequear('31 días atrasado ya no: es un parto sin registrar', !partoEnVentanaDeAviso('2026-11-09', HOY));

  const porId = indexarCaballos([
    { id: 'a', estado: 'ACTIVO', estado_reproductivo: 'PREÑADA' },
    { id: 'b', estado: 'ACTIVO', estado_reproductivo: 'VACIA' },
  ] as Caballo[]);
  const t = (id: string, caballo_id: string, fecha_programada: string, tipo = TIPO_PARTO_ESTIMADO, completado = false) =>
    ({ id, caballo_id, fecha_programada, tipo, completado });
  const avisar = partosParaAvisar([
    t('1', 'a', '2026-12-20'),
    t('2', 'a', '2027-06-01'),
    t('3', 'b', '2026-12-15'),
    t('4', 'a', '2026-12-12', TIPO_PARTO_ESTIMADO, true),
    t('5', 'a', '2026-12-11', 'VACUNACION'),
    t('6', 'a', '2026-12-01'),
  ], porId, HOY);
  chequear('sólo los pendientes, vigentes y en la ventana, por fecha',
    avisar.map((x) => x.id).join(',') === '6,1', avisar.map((x) => x.id));
}

console.log('\nAgrupados en la Agenda');
{
  const p = (id: string, fecha_programada: string) => ({ id, fecha_programada });
  const { grupos, sinRegistrar } = agruparPartos([
    p('mes', '2027-03-15'),
    p('estaSemana', '2026-12-12'),
    p('proxima', '2026-12-16'),
    p('atrasado', '2026-12-01'),
    p('viejo', '2026-10-01'),
    p('semana3', '2026-12-28'),
    p('otroAnio', '2028-01-10'),
  ], HOY);
  const titulos = grupos.map((g) => `${g.titulo}:${g.tareas.map((x) => x.id).join('+')}`);
  chequear('el atrasado del último mes va primero, en naranja',
    grupos[0].titulo === 'Tendrían que haber parido' && grupos[0].atrasado, titulos);
  chequear('esta semana (lunes 07/12 a domingo 13/12)',
    titulos.includes('Esta semana:estaSemana'), titulos);
  chequear('la semana que viene', titulos.includes('La semana que viene:proxima'), titulos);
  chequear('dentro de 45 días, por semana', titulos.includes('Semana del 28/12:semana3'), titulos);
  chequear('más lejos, por mes', titulos.includes('Marzo 2027:mes'), titulos);
  chequear('de otro año, con el año', titulos.includes('Enero 2028:otroAnio'), titulos);
  chequear('atrasado más de un mes: sin registrar', sinRegistrar.map((x) => x.id).join() === 'viejo');
}

console.log(fallos === 0 ? '\nTodo OK\n' : `\n${fallos} fallas\n`);
process.exit(fallos === 0 ? 0 : 1);
