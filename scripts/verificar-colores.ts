// Valida que los colores del gráfico de categorías se distingan entre sí,
// también para un ojo daltónico. No levanta la UI ni toca Supabase.
//
// El CLAUDE.md dice que al agregar una categoría hay que "volver a correr el
// validador de daltonismo". Esto ES ese validador: antes era una instrucción
// sin comando, y una instrucción que no se puede ejecutar no se cumple.
//
// Correr:
//   npx esbuild scripts/verificar-colores.ts --bundle --platform=node \
//     --format=esm --outfile=tmp.mjs && node tmp.mjs
import { COLOR_CATEGORIA } from '../src/types';
import { LABEL_CATEGORIA } from '../src/formato';
import type { CategoriaCaballo } from '../src/types';

let fallos = 0;

/** Separación mínima aceptada, en ΔE (CIE76) sobre el color simulado. */
const DELTA_MINIMO = 8;

type RGB = [number, number, number];

const hexARgb = (hex: string): RGB => [
  parseInt(hex.slice(1, 3), 16) / 255,
  parseInt(hex.slice(3, 5), 16) / 255,
  parseInt(hex.slice(5, 7), 16) / 255,
];

// sRGB viene con gamma aplicada; mezclar canales sin desandarla da resultados
// que no corresponden a ninguna luz real.
const aLineal = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/**
 * Matrices de Machado, Oliveira y Fernandes (2009), severidad 1.0 — el caso
 * completo, que es el que hay que soportar. Se aplican sobre RGB LINEAL.
 */
const SIMULACIONES: Record<string, number[][]> = {
  protan: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteran: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.011820, 0.042940, 0.968881],
  ],
  tritan: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.303900],
  ],
  // La visión tricromática entra como una simulación más: si dos colores no se
  // distinguen para un ojo normal, el problema no es el daltonismo.
  normal: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
};

const aplicar = (m: number[][], [r, g, b]: RGB): RGB => [
  m[0][0] * r + m[0][1] * g + m[0][2] * b,
  m[1][0] * r + m[1][1] * g + m[1][2] * b,
  m[2][0] * r + m[2][1] * g + m[2][2] * b,
];

/** Lab de D65, que es donde ΔE significa "diferencia percibida". */
const aLab = ([r, g, b]: RGB): [number, number, number] => {
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const y = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 1.0;
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
};

const deltaE = (a: [number, number, number], b: [number, number, number]) =>
  Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const labSimulado = (hex: string, sim: string) =>
  aLab(aplicar(SIMULACIONES[sim], hexARgb(hex).map(aLineal) as RGB));

const categorias = Object.keys(COLOR_CATEGORIA) as CategoriaCaballo[];

console.log(`\n${categorias.length} categorías, ΔE mínimo exigido: ${DELTA_MINIMO}\n`);

for (const sim of Object.keys(SIMULACIONES)) {
  let peor = { par: '', delta: Infinity };

  for (let i = 0; i < categorias.length; i++) {
    for (let j = i + 1; j < categorias.length; j++) {
      const a = categorias[i];
      const b = categorias[j];
      const d = deltaE(labSimulado(COLOR_CATEGORIA[a], sim), labSimulado(COLOR_CATEGORIA[b], sim));
      if (d < peor.delta) {
        peor = { par: `${LABEL_CATEGORIA[a]} / ${LABEL_CATEGORIA[b]}`, delta: d };
      }
    }
  }

  const ok = peor.delta >= DELTA_MINIMO;
  if (!ok) fallos++;
  console.log(
    `  ${ok ? 'ok   ' : 'FALLA'} ${sim.padEnd(9)} peor par: ${peor.par} (ΔE ${peor.delta.toFixed(1)})`,
  );
}

// Un color repetido pasaría el chequeo de arriba con ΔE 0 y se leería como
// "dos categorías que son la misma cosa".
const distintos = new Set(Object.values(COLOR_CATEGORIA)).size;
if (distintos !== categorias.length) {
  fallos++;
  console.log(`  FALLA hay colores repetidos (${distintos} colores para ${categorias.length} categorías)`);
} else {
  console.log(`  ok    sin colores repetidos`);
}

console.log(fallos === 0 ? '\nTodo OK\n' : `\n${fallos} fallas\n`);
process.exit(fallos === 0 ? 0 : 1);
