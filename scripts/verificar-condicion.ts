// Ejercita la regla que decide qué evento deja al animal enfermo, lesionado o
// preñado — y cuál se lo saca. No levanta la UI ni toca Supabase.
//
// Correr:
//   npx esbuild scripts/verificar-condicion.ts --bundle --platform=node \
//     --format=esm --outfile=tmp.mjs && node tmp.mjs
import {
  ORDEN_CONDICIONES,
  RESULTADO_PRENADA,
  RESULTADO_VACIA,
  efectoEnCondicion,
  mismasCondiciones,
  ordenarCondiciones,
} from '../src/types';
import type { CondicionCaballo, TipoEvento } from '../src/types';

let fallos = 0;
function chequear(nombre: string, condicion: boolean, extra: unknown = '') {
  if (condicion) {
    console.log(`  ok    ${nombre}`);
  } else {
    fallos++;
    console.log(`  FALLA ${nombre}`, extra);
  }
}

/**
 * Atajo: qué conjunto queda después del evento, como texto ordenado, o
 * "NO_CAMBIA". Comparar strings hace legible la falla cuando algo se rompe.
 */
const NO_CAMBIA = 'NO_CAMBIA';
const resultadoDe = (
  tipo: TipoEvento,
  ctx: Parameters<typeof efectoEnCondicion>[1],
): string => {
  const e = efectoEnCondicion(tipo, ctx);
  return e.cambia ? (e.condiciones.join(',') || 'SIN_NOVEDAD') : NO_CAMBIA;
};

const yeguaSana = { sexo: 'HEMBRA' as const, condicionesActuales: [] };
const yeguaPrenada = {
  sexo: 'HEMBRA' as const, condicionesActuales: ['PREÑADA'] as CondicionCaballo[],
};
const yeguaEnferma = {
  sexo: 'HEMBRA' as const, condicionesActuales: ['ENFERMO'] as CondicionCaballo[],
};
// El caso que motivó todo esto: preñada Y enferma al mismo tiempo.
const yeguaPrenadaYEnferma = {
  sexo: 'HEMBRA' as const,
  condicionesActuales: ['ENFERMO', 'PREÑADA'] as CondicionCaballo[],
};
const padrillo = { sexo: 'MACHO' as const, condicionesActuales: [] };

console.log('\nEnfermedad y lesión');
chequear('ENFERMEDAD deja ENFERMO',
  resultadoDe('ENFERMEDAD', yeguaSana) === 'ENFERMO');
chequear('LESION deja LESIONADO',
  resultadoDe('LESION', yeguaSana) === 'LESIONADO');
// Un macho se enferma igual que una hembra: el sexo sólo condiciona la preñez.
chequear('un macho también se enferma',
  resultadoDe('ENFERMEDAD', padrillo) === 'ENFERMO');

console.log('\nAlta médica');
chequear('cura una enfermedad',
  resultadoDe('ALTA_MEDICA', yeguaEnferma) === 'SIN_NOVEDAD');
chequear('cura una lesión',
  resultadoDe('ALTA_MEDICA', { sexo: 'MACHO', condicionesActuales: ['LESIONADO'] }) === 'SIN_NOVEDAD');
// El borde que importa: dar de alta una lesión NO es decir que la yegua dejó
// de estar preñada. Sin este caso, un alta médica le borraba la preñez.
chequear('sobre una yegua preñada no hace nada',
  resultadoDe('ALTA_MEDICA', yeguaPrenada) === NO_CAMBIA);
chequear('sobre un animal sin novedad no hace nada',
  resultadoDe('ALTA_MEDICA', yeguaSana) === NO_CAMBIA);

console.log('\nTratamiento — registra, NO cura');
// Decisión explícita de Gero: el tratamiento lleva el historial de lo que se
// le está haciendo, y el animal sigue enfermo hasta que haya un alta médica.
chequear('un tratamiento no cura a un animal enfermo',
  resultadoDe('TRATAMIENTO', yeguaEnferma) === NO_CAMBIA);
chequear('un tratamiento no toca una preñez',
  resultadoDe('TRATAMIENTO', yeguaPrenada) === NO_CAMBIA);

console.log('\nTacto y preñez');
chequear('tacto positivo deja PREÑADA',
  resultadoDe('TACTO', { ...yeguaSana, resultado: RESULTADO_PRENADA }) === 'PREÑADA');
chequear('preñez positiva deja PREÑADA',
  resultadoDe('PREÑEZ', { ...yeguaSana, resultado: RESULTADO_PRENADA }) === 'PREÑADA');
chequear('tacto vacío le saca la preñez',
  resultadoDe('TACTO', { ...yeguaPrenada, resultado: RESULTADO_VACIA }) === 'SIN_NOVEDAD');
// Sin resultado cargado no se afirma ninguna de las dos cosas: un tacto del
// que nadie anotó el resultado no autoriza a marcar ni a desmarcar.
chequear('tacto sin resultado no cambia nada',
  resultadoDe('TACTO', yeguaSana) === NO_CAMBIA);
chequear('tacto con texto libre viejo no cambia nada',
  resultadoDe('TACTO', { ...yeguaSana, resultado: 'positivo' }) === NO_CAMBIA);
// "Vacía" sólo tiene efecto sobre una preñez: no cura una enfermedad.
chequear('tacto vacío no cura una enfermedad',
  resultadoDe('TACTO', { ...yeguaEnferma, resultado: RESULTADO_VACIA }) === NO_CAMBIA);
// El disparate que hay que hacer imposible: un padrillo preñado.
chequear('un macho nunca queda preñado',
  resultadoDe('TACTO', { ...padrillo, resultado: RESULTADO_PRENADA }) === NO_CAMBIA);

console.log('\nParto');
chequear('el parto saca la preñez',
  resultadoDe('PARTO', yeguaPrenada) === 'SIN_NOVEDAD');
// Parir no cura: si la yegua estaba enferma, sigue enferma.
chequear('el parto no cura una enfermedad',
  resultadoDe('PARTO', yeguaEnferma) === NO_CAMBIA);
chequear('un parto sobre una yegua sin marca no inventa nada',
  resultadoDe('PARTO', yeguaSana) === NO_CAMBIA);

console.log('\nEventos que no opinan');
for (const tipo of ['VACUNACION', 'DESPARASITACION', 'ECOGRAFIA', 'DESTETE',
  'DOMA', 'HERRADO', 'DENTADO', 'OTRO', 'BAJA', 'VENTA'] as TipoEvento[]) {
  chequear(`${tipo} no toca la condición`,
    resultadoDe(tipo, yeguaPrenada) === NO_CAMBIA);
}

console.log('\nLAS CONDICIONES CONVIVEN — el motivo de esta versión');
{
  // Éste es EL caso. En el modelo anterior (una sola condición) enfermar a una
  // yegua preñada le borraba la preñez, en silencio.
  chequear('enfermar a una preñada NO le saca la preñez',
    resultadoDe('ENFERMEDAD', yeguaPrenada) === 'ENFERMO,PREÑADA',
    resultadoDe('ENFERMEDAD', yeguaPrenada));
  chequear('lesionar a una preñada NO le saca la preñez',
    resultadoDe('LESION', yeguaPrenada) === 'LESIONADO,PREÑADA');
  chequear('quedar preñada no cura una enfermedad',
    resultadoDe('TACTO', { ...yeguaEnferma, resultado: RESULTADO_PRENADA })
      === 'ENFERMO,PREÑADA');
  chequear('enferma y lesionada a la vez',
    resultadoDe('LESION', yeguaEnferma) === 'ENFERMO,LESIONADO');

  // Sobre una que ya tiene las dos: cada evento saca SÓLO lo suyo.
  chequear('el alta médica de una preñada+enferma la deja sólo preñada',
    resultadoDe('ALTA_MEDICA', yeguaPrenadaYEnferma) === 'PREÑADA');
  chequear('el parto de una preñada+enferma la deja sólo enferma',
    resultadoDe('PARTO', yeguaPrenadaYEnferma) === 'ENFERMO');
  chequear('un tacto vacío sobre una preñada+enferma la deja sólo enferma',
    resultadoDe('TACTO', { ...yeguaPrenadaYEnferma, resultado: RESULTADO_VACIA })
      === 'ENFERMO');
}

console.log('\nNo se avisa de un cambio que no cambió nada');
{
  // Sin esto, registrar dos enfermedades seguidas avisaba "ahora figura como
  // enfermo" de algo que ya era así, y escribía en la base al pedo.
  chequear('volver a marcar una enfermedad ya puesta no es un cambio',
    resultadoDe('ENFERMEDAD', yeguaEnferma) === NO_CAMBIA);
  chequear('un alta médica sobre una sana no es un cambio',
    resultadoDe('ALTA_MEDICA', yeguaSana) === NO_CAMBIA);
  chequear('un tacto preñada sobre una que ya está preñada no es un cambio',
    resultadoDe('TACTO', { ...yeguaPrenada, resultado: RESULTADO_PRENADA }) === NO_CAMBIA);
}

console.log('\nOrden y normalización del conjunto');
{
  // El orden lo fija ORDEN_CONDICIONES, no el orden de carga: si dependiera de
  // eso, el mismo animal se leería distinto según en qué orden se enfermó.
  chequear('siempre sale en orden de urgencia',
    ordenarCondiciones(['PREÑADA', 'ENFERMO']).join(',') === 'ENFERMO,PREÑADA');
  chequear('saca repetidos',
    ordenarCondiciones(['ENFERMO', 'ENFERMO']).join(',') === 'ENFERMO');
  chequear('null y undefined dan lista vacía',
    ordenarCondiciones(null).length === 0 && ordenarCondiciones(undefined).length === 0);
  chequear('el orden canónico cubre las tres condiciones',
    ORDEN_CONDICIONES.length === 3 && new Set(ORDEN_CONDICIONES).size === 3);
  // Lo urgente primero: es lo que garantiza que cortar por el final en una
  // lista angosta nunca esconda lo que hay que atender.
  chequear('lo que requiere acción va antes que la preñez',
    ORDEN_CONDICIONES.indexOf('ENFERMO') < ORDEN_CONDICIONES.indexOf('PREÑADA')
    && ORDEN_CONDICIONES.indexOf('LESIONADO') < ORDEN_CONDICIONES.indexOf('PREÑADA'));

  chequear('mismasCondiciones compara conjuntos ordenados',
    mismasCondiciones(['ENFERMO', 'PREÑADA'], ['ENFERMO', 'PREÑADA'])
    && !mismasCondiciones(['ENFERMO'], ['ENFERMO', 'PREÑADA'])
    && !mismasCondiciones(['ENFERMO'], ['PREÑADA']));
}

console.log(fallos === 0 ? '\nTodo OK\n' : `\n${fallos} fallas\n`);
process.exit(fallos === 0 ? 0 : 1);
