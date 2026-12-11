// Ejercita la lógica pura de src/anemia.ts (análisis de AIE) sobre datos
// ficticios. No levanta la UI ni toca Supabase.
//
// Correr:
//   npx esbuild scripts/verificar-anemia.ts --bundle --platform=node \
//     --format=esm --outfile=tmp.mjs && node tmp.mjs
import dayjs from 'dayjs';
import {
  PLAZO_ANEMIA_DIAS,
  RESULTADO_AIE_NEGATIVO as NEG,
  RESULTADO_AIE_POSITIVO as POS,
  avisoVigencia,
  datosAnemiaDe,
  datosExtraAnemia,
  detalleSituacionAnemia,
  situacionAnemia,
  textoDatosAnemia,
  textoSituacionAnemia,
  venceAnalisis,
} from '../src/anemia';
import { datosDeFicha, filasDeEventosFicha } from '../src/informes';
import { LABEL_EVENTO } from '../src/formato';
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

// Fecha fija: si el script dependiera de "hoy", cambiaría de resultado solo.
const HOY = dayjs('2026-12-10T15:00:00');

const ev = (
  tipo: Evento['tipo'], fecha: string, resultado: string | null = null,
  datos_extra: Evento['datos_extra'] = null,
): Evento => ({
  id: `${tipo}-${fecha}-${resultado}`,
  caballo_id: 'c1',
  establecimiento_id: 'campo1',
  tipo,
  fecha_evento: fecha,
  resultado,
  datos_extra,
} as Evento);

console.log('\nEl plazo');
chequear('es de 60 días (SENASA, movimiento de equinos)', PLAZO_ANEMIA_DIAS === 60);
chequear('vence 60 días después de la extracción', venceAnalisis('2026-10-01') === '2026-11-30');

console.log('\nEstado');
{
  chequear('sin ningún análisis → SIN_REGISTRO, no VENCIDO',
    situacionAnemia([], HOY).estado === 'SIN_REGISTRO');
  chequear('con otros eventos pero sin análisis → SIN_REGISTRO',
    situacionAnemia([ev('VACUNACION', '2026-12-01')], HOY).estado === 'SIN_REGISTRO');

  const reciente = situacionAnemia([ev('ANEMIA', '2026-11-20', NEG)], HOY);
  chequear('negativo de hace 20 días → AL_DIA', reciente.estado === 'AL_DIA', reciente);
  chequear('y dice hasta cuándo vale', reciente.vence === '2027-01-19', reciente);

  // Borde: el día 60 todavía vale ("dentro de los 60 días"), el 61 no.
  const dia60 = HOY.subtract(60, 'day').format('YYYY-MM-DD');
  const dia61 = HOY.subtract(61, 'day').format('YYYY-MM-DD');
  chequear('negativo de hace exactamente 60 días → todavía AL_DIA',
    situacionAnemia([ev('ANEMIA', dia60, NEG)], HOY).estado === 'AL_DIA');
  chequear('negativo de hace 61 días → VENCIDO',
    situacionAnemia([ev('ANEMIA', dia61, NEG)], HOY).estado === 'VENCIDO');

  const positivoViejo = situacionAnemia([ev('ANEMIA', '2024-03-01', POS)], HOY);
  chequear('un positivo NO vence: sigue POSITIVO años después',
    positivoViejo.estado === 'POSITIVO' && positivoViejo.vence === null, positivoViejo);

  chequear('manda el último: negativo nuevo después de un positivo (re-análisis) → AL_DIA',
    situacionAnemia([
      ev('ANEMIA', '2026-06-01', POS), ev('ANEMIA', '2026-12-01', NEG),
    ], HOY).estado === 'AL_DIA');
  chequear('manda el último: positivo después de un negativo → POSITIVO',
    situacionAnemia([
      ev('ANEMIA', '2026-12-01', POS), ev('ANEMIA', '2026-11-01', NEG),
    ], HOY).estado === 'POSITIVO');
  chequear('el orden en que vienen no importa',
    situacionAnemia([
      ev('ANEMIA', '2026-11-01', NEG), ev('ANEMIA', '2026-12-01', POS),
    ], HOY).estado === 'POSITIVO');
  chequear('dos el mismo día y uno positivo → manda el POSITIVO',
    situacionAnemia([
      ev('ANEMIA', '2026-12-01', NEG), ev('ANEMIA', '2026-12-01', POS),
    ], HOY).estado === 'POSITIVO'
    && situacionAnemia([
      ev('ANEMIA', '2026-12-01', POS), ev('ANEMIA', '2026-12-01', NEG),
    ], HOY).estado === 'POSITIVO');

  chequear('un análisis sin resultado no dice nada (no pisa al negativo anterior)',
    situacionAnemia([
      ev('ANEMIA', '2026-12-05', null), ev('ANEMIA', '2026-11-20', NEG),
    ], HOY).ultima === '2026-11-20');
  chequear('un resultado escrito a mano ("positivo") no cuenta',
    situacionAnemia([ev('ANEMIA', '2026-12-01', 'positivo')], HOY).estado === 'SIN_REGISTRO');
  chequear('el resultado de otro evento ("Positivo" en un OTRO) no cuenta',
    situacionAnemia([ev('OTRO', '2026-12-01', POS)], HOY).estado === 'SIN_REGISTRO');
}

console.log('\nTextos');
{
  const alDia = situacionAnemia([ev('ANEMIA', '2026-11-20', NEG)], HOY);
  chequear('al día dice hasta cuándo vale',
    detalleSituacionAnemia(alDia) === 'Vale hasta el 19/01/2027', detalleSituacionAnemia(alDia));
  const vencido = situacionAnemia([ev('ANEMIA', '2026-09-01', NEG)], HOY);
  chequear('vencido dice cuándo venció',
    detalleSituacionAnemia(vencido) === 'Venció el 31/10/2026', detalleSituacionAnemia(vencido));
  const positivo = situacionAnemia([ev('ANEMIA', '2026-09-01', POS)], HOY);
  chequear('positivo dice de cuándo es el análisis',
    detalleSituacionAnemia(positivo) === 'Análisis del 01/09/2026');
  chequear('sin registro no tiene detalle',
    detalleSituacionAnemia(situacionAnemia([], HOY)) === null);
  chequear('texto del PDF: estado + detalle',
    textoSituacionAnemia(alDia) === 'Al día (vale hasta el 19/01/2027)', textoSituacionAnemia(alDia));
  chequear('texto del PDF sin registro',
    textoSituacionAnemia(situacionAnemia([], HOY)) === 'Sin registro');

  chequear('aviso del formulario: extracción reciente → queda al día hasta…',
    avisoVigencia('2026-12-01', HOY) === 'Queda al día hasta el 30/01/2027.', avisoVigencia('2026-12-01', HOY));
  chequear('aviso del formulario: papel viejo cargado tarde → ya está vencido',
    avisoVigencia('2026-08-01', HOY)?.startsWith('Con esta fecha ya está vencido') === true,
    avisoVigencia('2026-08-01', HOY));
}

console.log('\nDatos del certificado (datos_extra)');
{
  const d = datosAnemiaDe({ laboratorio: ' Lab. Pampa ', certificado: 'A-1234', veterinario: '', batch_id: 'x' });
  chequear('lee lo que es texto y recorta', d.laboratorio === 'Lab. Pampa' && d.certificado === 'A-1234');
  chequear('vacío queda en null', d.veterinario === null);
  chequear('basura del jsonb no rompe', datosAnemiaDe({ laboratorio: 42 }).laboratorio === null
    && datosAnemiaDe(null).certificado === null && datosAnemiaDe('texto').laboratorio === null);
  chequear('texto del historial',
    textoDatosAnemia(d) === 'Laboratorio Lab. Pampa · Certificado Nº A-1234', textoDatosAnemia(d));
  chequear('sin datos no hay texto', textoDatosAnemia(datosAnemiaDe({})) === null);
  chequear('sin datos se guarda null y no {}',
    datosExtraAnemia({ laboratorio: null, certificado: null, veterinario: null }) === null);
}

console.log('\nPDF de la ficha');
{
  const filas = filasDeEventosFicha([
    ev('ANEMIA', '2026-12-01', NEG, { laboratorio: 'Lab. Pampa', certificado: '77' }),
  ]);
  chequear('el tipo va con su etiqueta, no el enum crudo', filas[0][1] === LABEL_EVENTO.ANEMIA, filas[0]);
  chequear('los datos del certificado van en la descripción',
    filas[0][2] === 'Laboratorio Lab. Pampa · Certificado Nº 77', filas[0]);
  chequear('el resultado va en su columna', filas[0][3] === NEG);

  const caballo = { sexo: 'MACHO', estado: 'ACTIVO', condiciones: [] } as unknown as Caballo;
  const conAnemia = datosDeFicha(caballo, { edad: null, altaEnSistema: '—', anemia: 'Positivo' });
  chequear('la ficha en PDF lleva la fila de anemia',
    conAnemia.some(([r, v]) => r === 'Anemia (AIE)' && v === 'Positivo'));
  const sin = datosDeFicha(caballo, { edad: null, altaEnSistema: '—' });
  chequear('sin el dato, la fila no aparece (no se inventa)', !sin.some(([r]) => r === 'Anemia (AIE)'));
}

console.log(fallos === 0 ? '\nTodo OK.' : `\n${fallos} chequeo(s) fallaron.`);
if (fallos > 0) process.exit(1);
