// Ejercita la lógica pura de src/series.ts sobre datos ficticios.
// No levanta la UI ni dibuja ningún gráfico: lo que se prueba acá son los
// bordes que rompen un gráfico sin que se note a simple vista.
//
// Correr:
//   npx esbuild scripts/verificar-series.ts --bundle --platform=node \
//     --format=esm --outfile=tmp.mjs && node tmp.mjs
import {
  clavesDeMeses,
  etiquetaDeMes,
  serieMensual,
  serieVacia,
} from '../src/series';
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

const mov = (fecha: string, tipo: 'INGRESO' | 'EGRESO', monto: number): MovimientoCaja =>
  ({ id: fecha + tipo + monto, establecimiento_id: 'c1', fecha, tipo, categoria: 'X', monto }) as MovimientoCaja;

console.log('\nEtiquetas');
chequear('mes corto', etiquetaDeMes('2026-03') === 'Mar', etiquetaDeMes('2026-03'));
chequear('enero', etiquetaDeMes('2026-01') === 'Ene');
chequear('diciembre', etiquetaDeMes('2026-12') === 'Dic');
chequear('con año cuando hace falta', etiquetaDeMes('2025-12', true) === 'Dic 25');

console.log('\nClaves de meses');
{
  const seis = clavesDeMeses('2026-06', 6);
  chequear('devuelve la cantidad pedida', seis.length === 6, seis.length);
  chequear('termina en el mes pedido', seis[seis.length - 1] === '2026-06', seis);
  chequear('viene en orden cronológico', seis[0] === '2026-01', seis);

  // El borde clásico: un rango que arranca el año anterior.
  const cruza = clavesDeMeses('2026-02', 4);
  chequear('cruza de año hacia atrás',
    cruza.join(',') === '2025-11,2025-12,2026-01,2026-02', cruza);

  chequear('enero solo no se pasa a mes 0',
    clavesDeMeses('2026-01', 1).join() === '2026-01');
  chequear('doce meses desde enero llegan a febrero del año anterior',
    clavesDeMeses('2026-01', 12)[0] === '2025-02', clavesDeMeses('2026-01', 12)[0]);
}

console.log('\nSerie mensual');
{
  const movimientos = [
    mov('2026-04-05', 'INGRESO', 100000),
    mov('2026-04-20', 'EGRESO', 30000),
    mov('2026-06-01', 'EGRESO', 50000),
    // Fuera del rango: no tiene que contarse.
    mov('2025-09-01', 'INGRESO', 999999),
  ];
  const serie = serieMensual(movimientos, '2026-06', 6);

  chequear('una entrada por mes del rango', serie.length === 6, serie.length);
  chequear('los meses van en orden', serie[0].clave === '2026-01' && serie[5].clave === '2026-06');

  const abril = serie.find((p) => p.clave === '2026-04')!;
  chequear('suma los ingresos del mes', abril.ingresos === 100000, abril.ingresos);
  chequear('suma los egresos del mes', abril.egresos === 30000, abril.egresos);
  chequear('balance = ingresos - egresos', abril.balance === 70000, abril.balance);

  // El borde que rompe la lectura del gráfico.
  const mayo = serie.find((p) => p.clave === '2026-05')!;
  chequear('un mes SIN movimientos aparece igual, en cero',
    mayo.ingresos === 0 && mayo.egresos === 0 && mayo.balance === 0, mayo);

  const junio = serie.find((p) => p.clave === '2026-06')!;
  chequear('un mes con sólo egresos da balance negativo', junio.balance === -50000, junio.balance);

  chequear('lo de fuera del rango no se cuela',
    serie.every((p) => p.ingresos !== 999999));
  chequear('el total del rango no incluye lo de afuera',
    serie.reduce((a, p) => a + p.ingresos, 0) === 100000);
}

console.log('\nEtiquetas del eje');
{
  const dentroDelAnio = serieMensual([], '2026-06', 3);
  chequear('sin cruzar de año, la etiqueta va sin año',
    dentroDelAnio.every((p) => !/\d/.test(p.mes)), dentroDelAnio.map((p) => p.mes));

  const cruzando = serieMensual([], '2026-02', 4);
  chequear('cruzando de año, la etiqueta lleva el año',
    cruzando.every((p) => /\d/.test(p.mes)), cruzando.map((p) => p.mes));
  chequear('no quedan dos etiquetas iguales',
    new Set(cruzando.map((p) => p.mes)).size === cruzando.length, cruzando.map((p) => p.mes));
}

console.log('\nVacío');
{
  chequear('campo sin movimientos: la serie existe pero está vacía',
    serieVacia(serieMensual([], '2026-06', 6)));
  chequear('con un solo movimiento ya no está vacía',
    !serieVacia(serieMensual([mov('2026-06-01', 'EGRESO', 1)], '2026-06', 6)));
  chequear('movimientos todos fuera del rango cuentan como vacío',
    serieVacia(serieMensual([mov('2020-01-01', 'INGRESO', 5)], '2026-06', 6)));
  chequear('la serie vacía igual trae los 6 meses (no se dibuja un gráfico hueco)',
    serieMensual([], '2026-06', 6).length === 6);
}

console.log(fallos === 0 ? '\nTodo OK\n' : `\n${fallos} fallas\n`);
process.exit(fallos === 0 ? 0 : 1);
