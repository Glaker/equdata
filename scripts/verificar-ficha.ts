// Ejercita la lógica pura de src/ficha.ts sobre datos ficticios.
// No levanta la UI ni toca Supabase.
//
// Correr:
//   npx esbuild scripts/verificar-ficha.ts --bundle --platform=node \
//     --format=esm --outfile=tmp.mjs && node tmp.mjs
import dayjs from 'dayjs';
import {
  edadDe,
  estadoDePractica,
  fechaCorta,
  resumenDeFicha,
  ultimoEventoDe,
} from '../src/ficha';
import { PLAZOS_SANIDAD } from '../src/sanidad';
import type { Evento } from '../src/types';

let fallos = 0;
function chequear(nombre: string, condicion: boolean, extra: unknown = '') {
  if (condicion) {
    console.log(`  ok    ${nombre}`);
  } else {
    fallos++;
    console.log(`  FALLA ${nombre}`, extra);
  }
}

// Fecha fija: si el script dependiera de "hoy", fallaría solo dentro de un año.
const HOY = dayjs('2026-08-16');

const evento = (tipo: Evento['tipo'], fecha: string): Evento => ({
  id: `${tipo}-${fecha}`,
  caballo_id: 'c1',
  establecimiento_id: 'campo1',
  tipo,
  fecha_evento: fecha,
} as Evento);

console.log('\nEdad');
{
  chequear('años cumplidos', edadDe('2018-09-12', HOY) === '7 años', edadDe('2018-09-12', HOY));
  chequear('justo el cumpleaños', edadDe('2018-08-16', HOY) === '8 años', edadDe('2018-08-16', HOY));
  chequear('un año en singular', edadDe('2025-08-16', HOY) === '1 año', edadDe('2025-08-16', HOY));

  // Un potrillo de tres meses no tiene "0 años": en el campo se cuenta en
  // meses hasta el año.
  chequear('menos de un año va en meses',
    edadDe('2026-05-16', HOY) === '3 meses', edadDe('2026-05-16', HOY));
  chequear('un mes en singular',
    edadDe('2026-07-16', HOY) === '1 mes', edadDe('2026-07-16', HOY));
  chequear('recién nacido va en días',
    edadDe('2026-08-14', HOY) === '2 días', edadDe('2026-08-14', HOY));
  chequear('nacido hoy no rompe', edadDe('2026-08-16', HOY) === '0 días');

  // Sin fecha NO se inventa una edad.
  chequear('sin fecha devuelve null', edadDe(null, HOY) === null);
  chequear('vacío devuelve null', edadDe('', HOY) === null);
  chequear('basura devuelve null', edadDe('no es fecha', HOY) === null);
  chequear('una fecha futura devuelve null', edadDe('2027-01-01', HOY) === null);
}

console.log('\nÚltimo evento de un tipo');
{
  const eventos = [
    evento('VACUNACION', '2026-01-10'),
    evento('DESPARASITACION', '2026-08-11'),
    evento('VACUNACION', '2026-06-02'),
    evento('TRATAMIENTO', '2026-07-01'),
  ];
  chequear('agarra la MÁS reciente, no la primera de la lista',
    ultimoEventoDe(eventos, 'VACUNACION') === '2026-06-02',
    ultimoEventoDe(eventos, 'VACUNACION'));
  chequear('un tipo sin eventos devuelve null',
    ultimoEventoDe(eventos, 'PARTO') === null);
  chequear('lista vacía devuelve null', ultimoEventoDe([], 'VACUNACION') === null);
}

console.log('\nEstado de una práctica sanitaria');
{
  const alDia = estadoDePractica([evento('VACUNACION', '2026-07-01')], 'VACUNACION', HOY);
  chequear('reciente no está vencida', alDia.vencida === false, alDia);
  chequear('y cuenta los días', alDia.diasDesde === 46, alDia.diasDesde);

  // El borde exacto del plazo TODAVÍA está al día, igual que el vencimiento
  // de la suscripción: se vence al día siguiente, no el mismo día.
  const plazo = PLAZOS_SANIDAD.VACUNACION;
  const justo = HOY.subtract(plazo, 'day').format('YYYY-MM-DD');
  chequear('el día exacto del plazo sigue al día',
    estadoDePractica([evento('VACUNACION', justo)], 'VACUNACION', HOY).vencida === false);
  const pasado = HOY.subtract(plazo + 1, 'day').format('YYYY-MM-DD');
  chequear('un día después ya está vencida',
    estadoDePractica([evento('VACUNACION', pasado)], 'VACUNACION', HOY).vencida === true);

  // SIN REGISTRO NO ES VENCIDA. Es la regla de sanidad.ts: a un campo que
  // recién empieza no se le puede decir que tiene todo vencido.
  const nunca = estadoDePractica([], 'VACUNACION', HOY);
  chequear('sin registro NO es "vencida"', nunca.vencida === null, nunca);
  chequear('y no inventa una fecha', nunca.ultima === null);
  chequear('ni una cantidad de días', nunca.diasDesde === null);
}

console.log('\nResumen de la columna derecha');
{
  const eventos = [
    evento('VACUNACION', '2026-08-02'),
    evento('DESPARASITACION', '2026-08-11'),
    evento('TRATAMIENTO', '2026-07-30'),   // mes anterior
    evento('HERRADO', '2026-08-31'),       // fin del mismo mes
  ];
  const r = resumenDeFicha(eventos, '2026-08-01T10:00:00Z', ['2026-09-03', '2026-12-01'], HOY);

  chequear('cuenta sólo los del mes en curso', r.eventosDelMes === 3, r.eventosDelMes);
  chequear('incluye el último día del mes', r.eventosDelMes === 3);
  // 14 y no 15: potrero_desde trae hora (10:00Z) y el conteo es de días
  // ENTEROS cumplidos, así que el último día todavía no se completó.
  chequear('días en el potrero actual', r.diasEnPotrero === 14, r.diasEnPotrero);
  chequear('la próxima tarea es la MÁS cercana',
    r.proximaTarea === '2026-09-03', r.proximaTarea);

  // Un animal SIN potrero no lleva "0 días" en ninguno: eso sería falso y
  // quien lo lee no tendría cómo distinguirlo de un animal recién movido.
  const sinPotrero = resumenDeFicha(eventos, null, [], HOY);
  chequear('sin potrero NO inventa 0 días', sinPotrero.diasEnPotrero === null);

  // Recién movido hoy: cero días es correcto acá, y NO es lo mismo que null.
  const reciente = resumenDeFicha([], HOY.toISOString(), [], HOY);
  chequear('movido hoy son 0 días, no null', reciente.diasEnPotrero === 0, reciente.diasEnPotrero);

  const sinNada = resumenDeFicha([], null, [], HOY);
  chequear('sin eventos, cero', sinNada.eventosDelMes === 0);
  chequear('sin agenda NO inventa una próxima tarea', sinNada.proximaTarea === null);
}

console.log('\nFecha corta');
{
  chequear('formatea dd/mm/aaaa', fechaCorta('2026-08-16') === '16/08/2026');
  chequear('null va como guión', fechaCorta(null) === '—');
  chequear('basura va como guión', fechaCorta('nada') === '—');
  // Mediodía y no medianoche: con medianoche, un huso al oeste corre el día
  // para atrás y la fecha se muestra un día antes de la real.
  chequear('no se corre de día por el huso', fechaCorta('2026-01-01') === '01/01/2026');
}

console.log(fallos === 0 ? '\nTodo OK' : `\n${fallos} fallas`);
if (fallos > 0) process.exit(1);
