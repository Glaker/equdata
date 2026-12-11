// Ejercita la lógica pura de src/informes.ts sobre datos ficticios.
// No levanta la UI, no toca Supabase y no genera ningún PDF: lo que se
// verifica acá son los NÚMEROS y los TEXTOS, que es lo que puede estar mal
// sin que se note mirando la hoja.
//
// Correr:
//   npx esbuild scripts/verificar-informes.ts --bundle --platform=node \
//     --format=esm --outfile=tmp.mjs && node tmp.mjs
import {
  COLUMNAS_ACTIVIDAD,
  descripcionActividad,
  descripcionCaja,
  fechaCorta,
  filasDeActividad,
  filasDeCaja,
  montoConSigno,
  nombreDeArchivo,
  totalDeActividad,
  totalesDeCaja,
  descripcionArchivados,
  descripcionHacienda,
} from '../src/informes';
import { CRITERIOS_VACIOS } from '../src/busqueda';
import type { ActividadItem } from '../src/hooks/useActividad';
import type { MovimientoCaja } from '../src/types';

let fallos = 0;
function chequear(nombre: string, condicion: boolean, extra: unknown = '') {
  if (condicion) {
    console.log(`  ok    ${nombre}`);
  } else {
    fallos++;
    console.log(`  FALLA ${nombre}`, extra);
  }
}

const mov = (p: Partial<MovimientoCaja> & { id: string }): MovimientoCaja => ({
  establecimiento_id: 'campo1',
  fecha: '2026-03-10',
  tipo: 'EGRESO',
  categoria: 'Alimento',
  monto: 1000,
  ...p,
} as MovimientoCaja);

const caja: MovimientoCaja[] = [
  mov({ id: 'a', fecha: '2026-03-03', tipo: 'EGRESO', categoria: 'Alimento', detalle: 'Balanceado', monto: 185000 }),
  mov({ id: 'b', fecha: '2026-03-07', tipo: 'EGRESO', categoria: 'VACUNACION', monto: 45000, caballo_nombre_en_momento: 'Tormenta' }),
  mov({ id: 'c', fecha: '2026-03-12', tipo: 'INGRESO', categoria: 'VENTA', monto: 2000000, caballo_nombre_en_momento: 'Relámpago' }),
];

// El nombre del mes se verifica en verificar-periodo.ts: los dos informes
// reciben el período ya escrito por `etiquetaDePeriodo()`.
console.log('\nPeríodo');
chequear('fecha al formato de acá', fechaCorta('2026-03-07') === '07/03/2026');
// La hora de carga se verifica en verificar-actividad.ts, junto con la regla
// de cuándo se muestra: ya no viaja pegada a la fecha del evento.

console.log('\nMontos');
chequear('entrada con signo +', montoConSigno(1500, true) === '+$1.500', montoConSigno(1500, true));
chequear('salida con signo -', montoConSigno(1500, false) === '-$1.500');
chequear('un negativo guardado no duplica el signo',
  montoConSigno(-1500, false) === '-$1.500', montoConSigno(-1500, false));

console.log('\nTotales de caja');
{
  const t = totalesDeCaja(caja);
  chequear('suma los ingresos', t.ingresos === 2000000, t.ingresos);
  chequear('suma los egresos', t.egresos === 230000, t.egresos);
  chequear('balance = ingresos - egresos', t.balance === 1770000, t.balance);

  const vacio = totalesDeCaja([]);
  chequear('sin movimientos da todo en cero',
    vacio.ingresos === 0 && vacio.egresos === 0 && vacio.balance === 0);

  const soloEgresos = totalesDeCaja(caja.filter((m) => m.tipo === 'EGRESO'));
  chequear('los totales son de lo FILTRADO, no del mes entero',
    soloEgresos.ingresos === 0 && soloEgresos.balance === -230000, soloEgresos);
}

console.log('\nFilas de caja');
{
  const filas = filasDeCaja(caja);
  chequear('una fila por movimiento', filas.length === 3);
  chequear('seis columnas', filas[0].length === 6, filas[0].length);
  chequear('la fecha va formateada', filas[0][0] === '03/03/2026', filas[0][0]);
  chequear('el tipo en castellano', filas[0][1] === 'Egreso');
  chequear('el egreso lleva signo menos', filas[0][5] === '-$185.000', filas[0][5]);
  chequear('el ingreso lleva signo más', filas[2][5] === '+$2.000.000', filas[2][5]);
  chequear('sin detalle va vacío, no "null"', filas[1][3] === '', JSON.stringify(filas[1][3]));
  chequear('sin animal va vacío, no "null"', filas[0][4] === '', JSON.stringify(filas[0][4]));
  chequear('usa el nombre congelado del animal', filas[1][4] === 'Tormenta');
}

console.log('\nActividad');
{
  const items: ActividadItem[] = [
    { id: '1', fecha: '2026-03-07', registradoEn: '2026-03-07T14:05:00.000Z', categoria: 'EVENTO', titulo: 'VACUNACION — Tormenta', detalle: 'Influenza', caballoNombre: 'Tormenta', monto: 45000, tipoCaja: 'EGRESO' },
    { id: '2', fecha: '2026-03-12', registradoEn: '2026-03-12T23:50:00.000Z', categoria: 'EVENTO', titulo: 'VENTA — Relámpago', caballoNombre: 'Relámpago', monto: 2000000, tipoCaja: 'INGRESO' },
    { id: '3', fecha: '2026-03-20', registradoEn: '2026-03-20T09:00:00.000Z', categoria: 'ALTA', titulo: 'Alta de Luna', caballoNombre: 'Luna' },
    { id: '4', fecha: '2026-03-25', registradoEn: '2026-03-25T01:30:00.000Z', categoria: 'CAJA', titulo: 'Egreso: Insumos', monto: 30000, tipoCaja: 'EGRESO' },
  ];

  const filas = filasDeActividad(items);
  chequear('una fila por ítem', filas.length === 4);
  chequear('seis columnas', filas[0].length === 6, filas[0].length);
  // Fecha del evento y hora de carga en columnas SEPARADAS: juntas se leían
  // como si el evento hubiera sido a esa hora.
  chequear('la fecha del evento va sola', filas[0][0] === '07/03/2026', filas[0][0]);
  chequear('cargado el mismo día, sólo la hora', filas[0][1] === '11:05', filas[0][1]);
  // Cargado a las 20:50 de acá: el timestamp UTC ya es del día siguiente, pero
  // el evento es del 12 y la carga también.
  chequear('la hora de carga es la de Argentina', filas[1][1] === '20:50', filas[1][1]);
  chequear('junta título y detalle',
    filas[0][3] === 'VACUNACION — Tormenta — Influenza', filas[0][3]);
  chequear('sin detalle deja sólo el título', filas[1][3] === 'VENTA — Relámpago');
  chequear('el costo de un evento sale como salida', filas[0][5] === '-$45.000', filas[0][5]);
  chequear('la venta sale como entrada', filas[1][5] === '+$2.000.000', filas[1][5]);
  chequear('lo que no tiene monto queda vacío', filas[2][5] === '', JSON.stringify(filas[2][5]));
  chequear('la categoría se muestra en castellano', filas[2][2] === 'Alta');
  // La columna del monto es la última y el pie del PDF la rellena a mano: si
  // se agrega una columna sin tocar `foot`, el total cae debajo de otra cosa.
  chequear('el monto es la última columna',
    COLUMNAS_ACTIVIDAD[COLUMNAS_ACTIVIDAD.length - 1] === 'Monto');

  const total = totalDeActividad(items);
  chequear('el total es firmado: 2.000.000 - 45.000 - 30.000',
    total === 1925000, total);
  chequear('lo que no tiene monto no suma',
    totalDeActividad([items[2]]) === 0);
  chequear('lista vacía da cero', totalDeActividad([]) === 0);
}

console.log('\nDescripción del filtrado');
{
  // La etiqueta del período ya viene armada por etiquetaDePeriodo(): puede
  // ser un mes, una semana con sus dos extremos o un día suelto.
  const sinFiltro = descripcionCaja('Marzo 2026', 'TODOS');
  chequear('el período va en el título', sinFiltro.titulo === 'Caja — Marzo 2026', sinFiltro.titulo);
  chequear('SIN filtros la lista queda vacía', sinFiltro.filtros.length === 0, sinFiltro.filtros);

  const porDia = descripcionCaja('12/08/2026', 'TODOS');
  chequear('un período de un día también entra en el título',
    porDia.titulo === 'Caja — 12/08/2026', porDia.titulo);

  const conFiltro = descripcionCaja('Marzo 2026', 'EGRESO');
  chequear('con filtro lo declara', conFiltro.filtros.join() === 'Sólo egresos', conFiltro.filtros);

  // La búsqueda tiene que quedar declarada en el papel: si no, el que recibe
  // el informe lee un total que no es el total.
  const conBusqueda = descripcionCaja('Marzo 2026', 'TODOS', 'alimento');
  chequear('la búsqueda se declara como filtro',
    conBusqueda.filtros.join() === 'Búsqueda: "alimento"', conBusqueda.filtros);
  chequear('una búsqueda en blanco no se declara',
    descripcionCaja('Marzo 2026', 'TODOS', '   ').filtros.length === 0);
  chequear('filtro de tipo y búsqueda conviven',
    descripcionCaja('Marzo 2026', 'EGRESO', 'alimento').filtros.length === 2);

  const act = descripcionActividad('Marzo 2026', 'TODOS', null);
  chequear('actividad sin filtros no declara nada', act.filtros.length === 0);
  chequear('sin animal no hay destacado', act.destacado === undefined);
  // El período entra tal cual: desde que el registro se navega por día y por
  // semana, el título no puede dar por sentado que lo exportado es un mes.
  chequear('el título dice el período que se está mirando',
    descripcionActividad('Semana del 10/08/2026 al 16/08/2026', 'TODOS', null).titulo
      === 'Registro de actividad — Semana del 10/08/2026 al 16/08/2026');

  chequear('la búsqueda del registro también se declara',
    descripcionActividad('Marzo 2026', 'TODOS', null, 'vacuna').filtros.join()
      === 'Búsqueda: "vacuna"',
    descripcionActividad('Marzo 2026', 'TODOS', null, 'vacuna').filtros);
  chequear('una búsqueda en blanco no se declara',
    descripcionActividad('Marzo 2026', 'TODOS', null, '  ').filtros.length === 0);

  const actAnimal = descripcionActividad('Marzo 2026', 'EVENTO', 'Trueno');
  chequear('el animal va destacado, no entre los filtros',
    actAnimal.destacado === 'Trueno' && !actAnimal.filtros.join().includes('Trueno'),
    actAnimal);
  chequear('la categoría sí va entre los filtros',
    actAnimal.filtros.join() === 'Tipo: Evento', actAnimal.filtros);
}

console.log('\nArchivados');
{
  const vacio = {
    texto: '', categoria: null, sexo: null, generaciones: [] as string[],
    nacidoDesde: null, nacidoHasta: null, condicion: null,
    estadoReproductivo: null, calificacion: null, soloFavoritos: false, estado: null,
  };
  const sinFiltros = descripcionArchivados(vacio, null);
  // A diferencia de la hacienda, el archivo se declara SIEMPRE: una planilla de
  // vendidos leída como la hacienda cuenta animales que ya no están.
  chequear('el archivo sin filtros igual dice que es el archivo',
    sinFiltros.filtros.length === 1 && sinFiltros.filtros[0].includes('dados de baja'),
    sinFiltros.filtros);
  chequear('el título no dice "Hacienda activa"',
    !sinFiltros.titulo.includes('Hacienda activa'), sinFiltros.titulo);
  const conMotivo = descripcionArchivados({ ...vacio, estado: 'VENDIDO', texto: 'tru' }, null);
  chequear('el motivo de baja se declara',
    conMotivo.filtros.some((f) => f.startsWith('Motivo de baja:')), conMotivo.filtros);
  chequear('y los filtros de la hacienda también',
    conMotivo.filtros.some((f) => f.startsWith('Búsqueda:')), conMotivo.filtros);
}

console.log('\nNombre del archivo');
chequear('lleva el período', nombreDeArchivo('caja', '2026-03') === 'caja-2026-03.pdf');
chequear('sin espacios ni tildes',
  !/[\sÀ-ſ]/.test(nombreDeArchivo('actividad', '2026-03')));

console.log('\nExcel de la hacienda: el lote se declara como filtro');
{
  const d = descripcionHacienda(CRITERIOS_VACIOS, 'Las Casuarinas', 'Yeguas de cría');
  chequear('potrero y lote, con nombre', d.filtros.includes('Potrero: Las Casuarinas')
    && d.filtros.includes('Lote: Yeguas de cría'), d.filtros);
  chequear('sin lote elegido no se declara',
    !descripcionHacienda(CRITERIOS_VACIOS, null).filtros.some((f) => f.startsWith('Lote')));
  chequear('el archivo también lo declara',
    descripcionArchivados({ ...CRITERIOS_VACIOS }, null, 'Padrillos').filtros.includes('Lote: Padrillos'));
}

console.log('\nExcel de la hacienda: generaciones, padre, madre y nacimiento');
{
  const d = descripcionHacienda(
    { ...CRITERIOS_VACIOS, generaciones: ['P-23', 'P-24', 'P-25'], nacidoDesde: '2023-07-01', nacidoHasta: '2026-03-31' },
    null, null,
    { padre: 'Suspiro', madre: 'Gitana (otro campo)' },
  );
  chequear('varias generaciones, en plural y todas', d.filtros.includes('Generaciones: P-23, P-24, P-25'), d.filtros);
  chequear('una sola, en singular',
    descripcionHacienda({ ...CRITERIOS_VACIOS, generaciones: ['P-24'] }, null).filtros.includes('Generación: P-24'));
  chequear('padre y madre con su nombre', d.filtros.includes('Padre: Suspiro')
    && d.filtros.includes('Madre: Gitana (otro campo)'), d.filtros);
  chequear('el rango de nacimiento con palabras y en dd/mm/aaaa',
    d.filtros.includes('Nacidos entre el 01/07/2023 y el 31/03/2026'), d.filtros);
  chequear('sólo "desde"',
    descripcionHacienda({ ...CRITERIOS_VACIOS, nacidoDesde: '2024-01-01' }, null).filtros.includes('Nacidos desde el 01/01/2024'));
  chequear('el archivo pasa la genealogía',
    descripcionArchivados({ ...CRITERIOS_VACIOS }, null, null, { padre: 'Suspiro' }).filtros.includes('Padre: Suspiro'));
}

console.log(fallos === 0 ? '\nTodo OK\n' : `\n${fallos} fallas\n`);
process.exit(fallos === 0 ? 0 : 1);
