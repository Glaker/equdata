/**
 * Verifica el contraste WCAG de la paleta (`src/theme.ts`). Adaptado de
 * RodeoControl (`scripts/check-contraste-tonos.ts`).
 *
 *   npx esbuild scripts/verificar-contraste.ts --bundle --platform=node --format=esm --outfile=tmp.mjs && node tmp.mjs
 *
 * Dos partes:
 *  1. Los pares que se midieron al elegir la paleta B (26/11/2026): blanco sobre
 *     el 6 de cada escala propia, el 6 sobre su propio 0 (badges `light`),
 *     `dimmed` sobre blanco / lienzo / `petroleo.0` y `suela.6` como texto.
 *  2. Las variantes de TODOS los colores tal como las emite la app (theme +
 *     `resolverVariables`), siguiendo cada `var(--…)` hasta el hex: así se
 *     verifica el resultado y no la intención.
 *
 * Todo contra 4,5:1 (texto común, WCAG AA). La app no tiene modo oscuro, así
 * que sólo se mide el claro.
 */
import { DEFAULT_THEME, defaultCssVariablesResolver, mergeMantineTheme } from '@mantine/core';
import { DIMMED, LIENZO, PLACEHOLDER, resolverVariables, theme } from '../src/theme';

const MINIMO = 4.5;
const BLANCO = '#ffffff';

const canalLineal = (c: number) => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const luminancia = (hex: string) => {
  const h = hex.replace('#', '');
  return 0.2126 * canalLineal(parseInt(h.slice(0, 2), 16))
    + 0.7152 * canalLineal(parseInt(h.slice(2, 4), 16))
    + 0.0722 * canalLineal(parseInt(h.slice(4, 6), 16));
};
const contraste = (a: string, b: string) => {
  const la = luminancia(a); const lb = luminancia(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};

let fallas = 0;
const medir = (que: string, a: string, b: string, minimo = MINIMO, mostrar = true) => {
  const r = contraste(a, b);
  const ok = r >= minimo;
  if (!ok) fallas++;
  if (!ok || mostrar) console.log(`${ok ? 'ok   ' : 'FALLA'} ${que.padEnd(46)} ${r.toFixed(2)}:1`);
};

const temaCompleto = mergeMantineTheme(DEFAULT_THEME, theme);
const c = temaCompleto.colors;

console.log('── pares de la paleta ──');
for (const nombre of ['petroleo', 'verde', 'red', 'orange', 'blue', 'grape'] as const) {
  medir(`${nombre} · blanco sobre el 6`, BLANCO, c[nombre][6]);
  medir(`${nombre} · el 6 sobre su 0`, c[nombre][6], c[nombre][0]);
}
medir('suela · el 6 sobre blanco', c.suela[6], BLANCO);
medir('dimmed sobre blanco', DIMMED, BLANCO);
medir('dimmed sobre el lienzo', DIMMED, LIENZO);
medir('dimmed sobre petroleo.0', DIMMED, c.petroleo[0]);
medir('placeholder sobre blanco', PLACEHOLDER, BLANCO);
// El filo es decorativo: va contra el piso de gráficos (3:1), no el de texto.
medir('suela.4 (filo) sobre petroleo.8 (header)', c.suela[4], c.petroleo[8], 3);

/* ── Lo que de verdad emite la app ────────────────────────────────────────── */
const base = defaultCssVariablesResolver(temaCompleto);
const propio = resolverVariables(temaCompleto);
const vars: Record<string, string> = {
  ...base.variables, ...propio.variables, ...base.light, ...propio.light,
};

type Rgba = { hex: string; a: number };
const aHex = (r: number, g: number, b: number) =>
  '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
function resolver(valor: string, profundidad = 0): Rgba {
  if (profundidad > 10) throw new Error(`referencia circular: ${valor}`);
  const ref = valor.match(/^var\((--[\w-]+)\)$/);
  if (ref) {
    const siguiente = vars[ref[1]];
    if (!siguiente) throw new Error(`variable sin definir: ${ref[1]}`);
    return resolver(siguiente, profundidad + 1);
  }
  const rgba = valor.match(/^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/);
  if (rgba) return { hex: aHex(+rgba[1], +rgba[2], +rgba[3]), a: +rgba[4] };
  if (/^#[0-9a-f]{6}$/i.test(valor)) return { hex: valor.toLowerCase(), a: 1 };
  throw new Error(`valor que el check no sabe leer: ${valor}`);
}
/** El color tal como se ve sobre `fondo` (compone la transparencia de los `light`). */
function sobre(col: Rgba, fondo: string): string {
  if (col.a >= 1) return col.hex;
  const f = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return aHex(...([0, 1, 2].map((i) => f(col.hex, i) * col.a + f(fondo, i) * (1 - col.a)) as [number, number, number]));
}
const v = (nombre: string) => resolver(`var(${nombre})`);

/* Colores que la app no usa con texto: no se les exige nada. `suela` es el
   filo (decorativo) y su texto va escrito a mano en el 6, medido arriba;
   `dorado` es la estrella y el cultivo, siempre `light`. */
const SIN_TEXTO = new Set(['dark', 'suela', 'dorado', 'green', 'lime']);
const todo = process.argv.includes('--todo');
console.log('\n── variantes tal como las emite la app (las que pasan, con --todo) ──');
for (const color of Object.keys(c)) {
  if (SIN_TEXTO.has(color)) continue;
  const pre = `--mantine-color-${color}`;
  const fondoLight = sobre(v(`${pre}-light`), BLANCO);
  medir(`${color} · filled: blanco sobre el relleno`, BLANCO, v(`${pre}-filled`).hex, MINIMO, todo);
  medir(`${color} · light: texto sobre su fondo`, v(`${pre}-light-color`).hex, fondoLight, MINIMO, todo);
  medir(`${color} · outline sobre blanco`, v(`${pre}-outline`).hex, BLANCO, MINIMO, todo);
  medir(`${color} · text sobre el lienzo`, v(`${pre}-text`).hex, LIENZO, MINIMO, todo);
}
medir('--mantine-color-dimmed sobre blanco', v('--mantine-color-dimmed').hex, BLANCO);
medir('--mantine-color-placeholder sobre blanco', v('--mantine-color-placeholder').hex, BLANCO);
medir('--mantine-color-error sobre blanco', v('--mantine-color-error').hex, BLANCO);

if (fallas > 0) { console.error(`\n${fallas} par(es) por debajo del mínimo`); process.exit(1); }
console.log('\ntodo ok');
