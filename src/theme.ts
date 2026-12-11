import {
  ActionIcon,
  Badge,
  Button,
  Checkbox,
  Input,
  createTheme,
} from '@mantine/core'
import type { CSSVariablesResolver, DefaultMantineColor, MantineColorsTuple } from '@mantine/core'

// Extiende la paleta sin perder los colores default de Mantine (gray, teal, etc.).
// `red`, `orange`, `blue` y `grape` se REEMPLAZAN por nombre más abajo.
type ExtendedCustomColors =
  | 'petroleo' | 'suela' | 'verde' | 'dorado' | 'ambar' | DefaultMantineColor;

declare module '@mantine/core' {
  export interface MantineThemeColorsOverride {
    colors: Record<ExtendedCustomColors, MantineColorsTuple>;
  }
}

/*
 * Paleta B (Gero, 26/11/2026): el petróleo del logo como marca y la suela como
 * acento. Todas las escalas llevan en el ÍNDICE 6 el tono que usan `filled`,
 * `light` y `outline` (`primaryShade` queda en 6), medido contra blanco. Los
 * pares los verifica `scripts/verificar-contraste.ts`.
 *
 * OJO al escribir un tono a mano: estas escalas son más oscuras que las de
 * Mantine desde el 7. Lo que antes era `red.9` para que pasara ahora es el 6.
 */

// Marca. El 7 es el color del logo (#22515a).
const PETROLEO: MantineColorsTuple = [
  '#eef5f6', '#d5e6e9', '#abcdd3', '#7fb1b9', '#56939d',
  '#357782', '#255f69', '#22515a', '#1a3f46', '#112b30',
]; // 6: 7,2:1 con texto blanco · 6 sobre su .0: 6,5:1

// Acento: el filo, las separadoras y el hover de las planillas. Reemplaza al
// dorado en ese papel.
const SUELA: MantineColorsTuple = [
  '#fbf5ee', '#f3e4d2', '#e6c9a5', '#d8ab78', '#c08a4a',
  '#a8733a', '#8c5d2e', '#714a25', '#57391c', '#3d2814',
]; // 4 = el filo (decorativo: 3,8:1 sobre petroleo.8, piso de gráficos 3:1)
   // 6: 5,6:1, el tono para TEXTO color suela

// Verde de campo, SÓLO semántico: al día, activo, ingreso, potrero, "hecha".
const VERDE: MantineColorsTuple = [
  '#edf7f0', '#d4ecda', '#a9d8b5', '#7cc28f', '#52a96a',
  '#3a8f53', '#2b7a43', '#226338', '#1a4d2b', '#12361e',
]; // 6: 5,3:1

// Dorado: se queda SÓLO para la estrella de favoritos, el cultivo del potrero
// y las familias de eventos que ya lo usan. Los oscuros van al ámbar y no al
// oliva.
const DORADO: MantineColorsTuple = [
  '#fdf8e8', '#f8ecc2', '#f0db8e', '#e5c75c', '#D4AF37',
  '#b8922a', '#94701a', '#75561a', '#5a4116', '#3f2e10',
];

// Estado. Copiadas de RodeoControl, ya medidas allá.
const ROJO: MantineColorsTuple = ['#f9f2f2','#f1e0e0','#e3c0c0','#d7a3a3','#cb8989','#b75b5b','#a32d2d','#8c2727','#752020','#5f1a1a']; // 7,1:1
const NARANJA: MantineColorsTuple = ['#fbf3f0','#f5e2da','#eac5b6','#e0a994','#d89276','#c86741','#b93c0b','#9f3409','#852b08','#6b2306']; // 5,7:1
const AZUL: MantineColorsTuple = ['#f1f6fa','#dce8f2','#bad1e6','#99bbda','#7ea8d0','#4b86bd','#1864ab','#155693','#11487b','#0e3a63']; // 6,1:1
// Ningún `yellow` de Mantine llega a 4,5:1 sobre blanco: los tonos con texto
// de un aviso amarillo salen de acá (ver TONOS_VARIANTE).
const AMBAR: MantineColorsTuple = ['#fbf5e6','#f5e6c4','#ecd193','#e2bb62','#d9a83a','#b07b0a','#8a5a00','#744b00','#5e3d00','#4a3000']; // 5,9:1
// Propia: lote y reproducción.
const UVA: MantineColorsTuple = ['#f7f1f9','#ecdcf1','#d8b8e2','#c293d2','#ab70c0','#9150a8','#7a3a91','#66307a','#522763','#3e1d4b']; // 7,4:1

/** El lienzo gris de `AppShell.Main`. No se pisa `gray.0`, que se usa como tinte. */
export const LIENZO = '#f2f5f5';

/**
 * El `dimmed` de Mantine es `gray.6` (#868e96): 3,3:1 sobre blanco. Éste da
 * 6,1:1 sobre blanco y 5,5:1 sobre `petroleo.0`. Es un gris propio y no
 * `gray.7` para que las dos jerarquías de texto se sigan distinguiendo.
 */
export const DIMMED = '#5c636a';

/**
 * El texto de ejemplo de los campos vacíos. El de Mantine (#adb5bd) daba
 * 2,1:1 sobre blanco, y en los filtros ese texto ES el dato: "Todas" dice qué
 * está elegido. Éste da 4,7:1, y queda a propósito MÁS CLARO que `dimmed`: un
 * texto de ejemplo tan oscuro como un valor cargado se lee como que ya hay
 * algo escrito (el mismo problema de los "••••" del login).
 */
export const PLACEHOLDER = '#6c757d';

/**
 * De qué tono sale cada variante, para los colores de Mantine que se usan por
 * nombre y cuyo tono 6 no llega a AA. Es un `primaryShade` por color, que
 * Mantine no trae (patrón de RodeoControl). Claves: `filled` (fondo relleno con
 * texto blanco), `hover`, `light` (texto de `light` / `subtle`), `outline` y
 * `text` (`c="x"`).
 */
type Tono = `${string}.${number}`;
export interface TonosVariante { filled?: Tono; hover?: Tono; light?: Tono; outline?: Tono; text?: Tono }
export const TONOS_VARIANTE: Record<string, TonosVariante> = {
  gray: { filled: 'gray.7', hover: 'gray.8', light: 'gray.7', outline: 'gray.7', text: 'gray.7' },
  yellow: { filled: 'ambar.6', hover: 'ambar.7', light: 'ambar.6', outline: 'ambar.6', text: 'ambar.6' },
  dorado: { light: 'dorado.7', text: 'dorado.7' },
  /* Sólo la calificación A. `teal.9` (5,0:1) es el único tono de Mantine que pasa. */
  teal: { filled: 'teal.9', hover: 'teal.9', light: 'teal.9', outline: 'teal.9', text: 'teal.9' },
  pink: { filled: 'pink.8', hover: 'pink.9', light: 'pink.8', outline: 'pink.8', text: 'pink.8' },
  indigo: { filled: 'indigo.7', hover: 'indigo.8', light: 'indigo.8', outline: 'indigo.7', text: 'indigo.7' },
  violet: { light: 'violet.7' },
  /* `cyan.9` es el último de la escala: el hover queda igual que el reposo. */
  cyan: { filled: 'cyan.9', hover: 'cyan.9', light: 'cyan.9', outline: 'cyan.9', text: 'cyan.9' },
  lime: { filled: 'verde.7', hover: 'verde.8', light: 'verde.7', outline: 'verde.7', text: 'verde.7' },
};

const SUFIJO: Record<keyof TonosVariante, string> = {
  filled: 'filled', hover: 'filled-hover', light: 'light-color', outline: 'outline', text: 'text',
};
const variablesDeTonos = (tabla: Record<string, TonosVariante>) => {
  const vars: Record<string, string> = {};
  for (const [nombre, tonos] of Object.entries(tabla)) {
    for (const [clave, tono] of Object.entries(tonos) as [keyof TonosVariante, Tono][]) {
      const [paleta, indice] = tono.split('.');
      vars[`--mantine-color-${nombre}-${SUFIJO[clave]}`] = `var(--mantine-color-${paleta}-${indice})`;
    }
  }
  return vars;
};

/**
 * Lo que el theme solo no puede expresar: `dimmed` (variable fija de Mantine)
 * y los tonos de `TONOS_VARIANTE`. Va en el `cssVariablesResolver` del
 * `MantineProvider` (main.tsx). La app no tiene modo oscuro.
 */
export const resolverVariables: CSSVariablesResolver = () => ({
  variables: {},
  light: {
    '--mantine-color-dimmed': DIMMED,
    '--mantine-color-placeholder': PLACEHOLDER,
    ...variablesDeTonos(TONOS_VARIANTE),
  },
  dark: {},
});

// Piso tipográfico accesible: nada que comunique información real por debajo
// de 14px. La escala de Mantine se corre hacia arriba (xs pasa a ser 14px).
export const theme = createTheme({
  primaryColor: 'petroleo',
  primaryShade: { light: 6, dark: 7 },
  autoContrast: true,
  colors: {
    petroleo: PETROLEO, suela: SUELA, verde: VERDE, dorado: DORADO, ambar: AMBAR,
    red: ROJO, orange: NARANJA, blue: AZUL, grape: UVA,
  },

  fontFamily: '"Public Sans", system-ui, -apple-system, sans-serif',
  fontFamilyMonospace: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  fontSizes: {
    xs: '0.875rem',  // 14px — piso absoluto
    sm: '0.9375rem', // 15px
    md: '1rem',      // 16px
    lg: '1.125rem',  // 18px
    xl: '1.25rem',   // 20px
  },
  lineHeights: {
    xs: '1.45', sm: '1.5', md: '1.55', lg: '1.55', xl: '1.55',
  },
  headings: {
    // Misma familia que el cuerpo: la jerarquía la da el peso y el tamaño.
    fontFamily: '"Public Sans", system-ui, -apple-system, sans-serif',
    fontWeight: '700',
    sizes: {
      h1: { fontSize: '2rem', lineHeight: '1.25' },
      h2: { fontSize: '1.625rem', lineHeight: '1.3' },
      h3: { fontSize: '1.375rem', lineHeight: '1.35' },
      h4: { fontSize: '1.25rem', lineHeight: '1.4' },
      h5: { fontSize: '1.125rem', lineHeight: '1.4' },
      h6: { fontSize: '1rem', lineHeight: '1.4' },
    },
  },

  components: {
    // Los badges de Mantine arrancan en ~10px: se fuerzan al piso de 14px.
    Badge: Badge.extend({
      vars: () => ({
        root: {
          '--badge-fz': '0.875rem',
          '--badge-height': '1.75rem',
          '--badge-padding-x': '0.7rem',
        },
      }),
    }),
    // Área de toque mínima 44px en cualquier ícono clickeable.
    ActionIcon: ActionIcon.extend({ defaultProps: { size: 'xl' } }),
    Button: Button.extend({ defaultProps: { size: 'md' } }),
    // Los campos (TextInput, Select, fechas…) al MISMO alto que los botones
    // (42px). En `sm` medían 36: en una fila de filtros los botones de al
    // lado sobresalían, y quedaban lejos del piso de toque. De yapa, con 16px
    // de letra el iPhone no hace zoom al tocar el campo.
    //
    // Por `vars` de `Input` —la caja que comparten todos— y NO con
    // `defaultProps: { size: 'md' }`: Mantine calcula el alto con las props
    // del componente de afuera (TextInput, Select…), así que el default de
    // Input nunca llegaba. Sólo cuando no se pidió un tamaño: el `lg` del
    // login o un `sm` explícito siguen mandando. El rótulo (InputWrapper) no
    // se toca y sigue en 15px.
    Input: Input.extend({
      vars: (_theme, props) => (props.size === undefined ? {
        wrapper: {
          '--input-height': 'var(--input-height-md)',
          '--input-fz': 'var(--mantine-font-size-md)',
        },
      } : { wrapper: {} }),
    }),
    Checkbox: Checkbox.extend({ defaultProps: { size: 'md' } }),
  },
});
