// Ejercita la regla que decide qué evento deja al animal enfermo o lesionado —
// y cuál se lo saca. No levanta la UI ni toca Supabase.
//
// La PREÑEZ ya no se verifica acá: salió de las condiciones en la migración 016
// y vive en `estado_reproductivo`. Sus casos están en verificar-categoria.ts.
//
// Correr:
//   npx esbuild scripts/verificar-condicion.ts --bundle --platform=node \
//     --format=esm --outfile=tmp.mjs && node tmp.mjs
import {
  ORDEN_CONDICIONES,
  efectoEnCondicion,
  mismasCondiciones,
  ordenarCondiciones,
} from '../src/types';
import { badgesDeEstado, sinNovedad } from '../src/formato';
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

const sano = { condicionesActuales: [] };
const enfermo = { condicionesActuales: ['ENFERMO'] as CondicionCaballo[] };
const lesionado = { condicionesActuales: ['LESIONADO'] as CondicionCaballo[] };
// El caso que motivó que esto sea un conjunto: las dos a la vez.
const enfermoYLesionado = {
  condicionesActuales: ['ENFERMO', 'LESIONADO'] as CondicionCaballo[],
};

console.log('\nEnfermedad y lesión');
chequear('ENFERMEDAD deja ENFERMO', resultadoDe('ENFERMEDAD', sano) === 'ENFERMO');
chequear('LESION deja LESIONADO', resultadoDe('LESION', sano) === 'LESIONADO');
// Acumulan: es toda la razón por la que esto es un array y no un valor único.
chequear('una lesión sobre un enfermo NO le borra la enfermedad',
  resultadoDe('LESION', enfermo) === 'ENFERMO,LESIONADO');
chequear('una enfermedad sobre un lesionado NO le borra la lesión',
  resultadoDe('ENFERMEDAD', lesionado) === 'ENFERMO,LESIONADO');

console.log('\nAlta médica');
chequear('ALTA_MEDICA cura al enfermo',
  resultadoDe('ALTA_MEDICA', enfermo) === 'SIN_NOVEDAD');
chequear('ALTA_MEDICA saca las DOS condiciones sanitarias',
  resultadoDe('ALTA_MEDICA', enfermoYLesionado) === 'SIN_NOVEDAD');
chequear('un alta sobre un animal sano no es un cambio',
  resultadoDe('ALTA_MEDICA', sano) === NO_CAMBIA);

console.log('\nLo que NO cambia nada');
// TRATAMIENTO no cura A PROPÓSITO: registra que se lo está atendiendo, y el
// animal sigue enfermo hasta que haya un alta. Es la diferencia entre "lo
// estoy atendiendo" y "ya está".
chequear('TRATAMIENTO no cura', resultadoDe('TRATAMIENTO', enfermo) === NO_CAMBIA);
chequear('un herrado no opina de la salud',
  resultadoDe('HERRADO', enfermo) === NO_CAMBIA);
// Los eventos reproductivos dejaron de tocar las condiciones en la 016. Sin
// este chequeo, alguien podría volver a colgar la preñez del array sin que
// nada avise.
chequear('PARTO ya no toca las condiciones',
  resultadoDe('PARTO', enfermo) === NO_CAMBIA);
chequear('TACTO ya no toca las condiciones',
  resultadoDe('TACTO', enfermo) === NO_CAMBIA);
chequear('SERVICIO no toca las condiciones',
  resultadoDe('SERVICIO', enfermo) === NO_CAMBIA);
// Sin este chequeo, registrar dos enfermedades seguidas avisaba "ahora figura
// como enfermo" de algo que ya era así, y escribía en la base al pedo.
chequear('una segunda enfermedad sobre un enfermo no es un cambio',
  resultadoDe('ENFERMEDAD', enfermo) === NO_CAMBIA);

console.log('\nOrden y normalización del conjunto');
{
  chequear('siempre sale en orden de urgencia',
    ordenarCondiciones(['LESIONADO', 'ENFERMO']).join(',') === 'ENFERMO,LESIONADO');
  chequear('saca repetidos',
    ordenarCondiciones(['ENFERMO', 'ENFERMO']).join(',') === 'ENFERMO');
  chequear('null y undefined dan lista vacía',
    ordenarCondiciones(null).length === 0 && ordenarCondiciones(undefined).length === 0);
  chequear('el orden canónico cubre las dos condiciones',
    ORDEN_CONDICIONES.length === 2 && new Set(ORDEN_CONDICIONES).size === 2);
  chequear('lo más urgente va primero',
    ORDEN_CONDICIONES.indexOf('ENFERMO') < ORDEN_CONDICIONES.indexOf('LESIONADO'));

  chequear('mismasCondiciones compara conjuntos ordenados',
    mismasCondiciones(['ENFERMO', 'LESIONADO'], ['ENFERMO', 'LESIONADO'])
    && !mismasCondiciones(['ENFERMO'], ['ENFERMO', 'LESIONADO'])
    && !mismasCondiciones(['ENFERMO'], ['LESIONADO']));
}

console.log('\nSin novedad: lo que las listas muestran en gris en vez de "Activo"');
{
  chequear('activo, sin condiciones ni estado reproductivo',
    sinNovedad({ estado: 'ACTIVO', condiciones: [], estado_reproductivo: null }));
  chequear('las condiciones viejas sin cargar (undefined) también',
    sinNovedad({ estado: 'ACTIVO' }));
  chequear('enfermo NO es sin novedad',
    !sinNovedad({ estado: 'ACTIVO', condiciones: ['ENFERMO'] }));
  chequear('vacía NO es sin novedad: es un dato cargado',
    !sinNovedad({ estado: 'ACTIVO', condiciones: [], estado_reproductivo: 'VACIA' }));
  chequear('un vendido nunca es "sin novedad": dice Vendido',
    !sinNovedad({ estado: 'VENDIDO', condiciones: [] }));
}

console.log('\nBadges: condiciones y estado reproductivo se muestran juntos');
{
  const textos = (c: Parameters<typeof badgesDeEstado>[0]) =>
    badgesDeEstado(c).map((b) => b.texto).join(',');

  chequear('sin nada que decir, muestra el estado',
    textos({ estado: 'ACTIVO', condiciones: [] }) === 'Activo');
  chequear('con condiciones, "Activo" desaparece',
    textos({ estado: 'ACTIVO', condiciones: ['ENFERMO'] }) === 'Enfermo');
  // La preñez vive en otra columna desde la 016, pero en pantalla tiene que
  // seguir viéndose: esta función es donde las dos se vuelven a juntar.
  chequear('el estado reproductivo se muestra aunque no haya condiciones',
    textos({ estado: 'ACTIVO', condiciones: [], estado_reproductivo: 'PREÑADA' })
    === 'Preñada');
  // El caso de la 014, ahora repartido en dos columnas: tiene que seguir
  // leyéndose igual que antes.
  chequear('enferma y preñada muestra las dos, lo sanitario primero',
    textos({ estado: 'ACTIVO', condiciones: ['ENFERMO'], estado_reproductivo: 'PREÑADA' })
    === 'Enfermo,Preñada');
  // null es "todavía no se sabe": inventarle un "Vacía" a una yegua que nadie
  // revisó es afirmar algo que nadie afirmó.
  chequear('sin estado reproductivo no se inventa ninguno',
    textos({ estado: 'ACTIVO', condiciones: [], estado_reproductivo: null }) === 'Activo');
  // El ciclo de vida le gana a todo: de un animal que no está más, lo primero
  // que hay que saber es que no está más.
  chequear('un vendido dice "Vendido" aunque tenga condiciones viejas encima',
    textos({ estado: 'VENDIDO', condiciones: ['ENFERMO'], estado_reproductivo: 'PREÑADA' })
    === 'Vendido');
  chequear('nunca devuelve vacío',
    badgesDeEstado({ estado: 'ACTIVO', condiciones: null }).length > 0);
}

console.log(fallos === 0 ? '\nTodo OK\n' : `\n${fallos} fallas\n`);
process.exit(fallos === 0 ? 0 : 1);
