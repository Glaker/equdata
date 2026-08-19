import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ActionIcon,
  Badge,
  Button,
  Checkbox,
  MantineProvider,
  createTheme,
} from '@mantine/core'
import type { DefaultMantineColor, MantineColorsTuple } from '@mantine/core'
import { DatesProvider } from '@mantine/dates'
import { Notifications } from '@mantine/notifications'
// El locale de dayjs se carga acá y una sola vez: es lo que hace que el
// calendario diga "agosto" y no "August". Sin este import, el `locale: 'es'`
// de abajo no tiene de dónde sacar los nombres y dayjs cae al inglés.
import 'dayjs/locale/es'
import '@fontsource/public-sans/400.css'
import '@fontsource/public-sans/500.css'
import '@fontsource/public-sans/600.css'
import '@fontsource/public-sans/700.css'
import '@mantine/core/styles.css'
import '@mantine/notifications/styles.css'
import '@mantine/dates/styles.css'
import '@mantine/charts/styles.css'
import './index.css'
import App from './App.tsx'
import LimiteDeError from './components/LimiteDeError'

// Extiende la paleta sin perder los colores default de Mantine (red, gray, etc.)
type ExtendedCustomColors = 'marino' | 'verde' | 'dorado' | DefaultMantineColor;

declare module '@mantine/core' {
  export interface MantineThemeColorsOverride {
    colors: Record<ExtendedCustomColors, MantineColorsTuple>;
  }
}

const MARINO: MantineColorsTuple = [
  '#f0f4f7', '#d9e3ea', '#b5c7d5', '#8aa8be',
  '#628aa7', '#456f8c', '#2C3E50',
  '#1f2e3b', '#141f27', '#090f13',
];

const VERDE: MantineColorsTuple = [
  '#e6f7f6', '#b3e8e4', '#7dd5cf', '#47c0b8',
  '#1da99f', '#158e85', '#0F766E',
  '#0a5a54', '#073e3b', '#042423',
];

const DORADO: MantineColorsTuple = [
  '#fdfae9', '#f8f0be', '#f0e082', '#e7ce4a',
  '#D4AF37', '#b89528', '#9c7d1e',
  '#7d6216', '#5f480f', '#412f08',
];

// Piso tipográfico accesible: nada que comunique información real por debajo
// de 14px. La escala de Mantine se corre hacia arriba (xs pasa a ser 14px).
const theme = createTheme({
  primaryColor: 'marino',
  primaryShade: { light: 6, dark: 7 },
  autoContrast: true,
  colors: { marino: MARINO, verde: VERDE, dorado: DORADO },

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
    Checkbox: Checkbox.extend({ defaultProps: { size: 'md' } }),
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MantineProvider theme={theme}>
      {/*
        Adentro del provider y no afuera: la pantalla de error usa componentes
        de Mantine, así que necesita el theme para dibujarse. Si algún día se
        rompiera el provider mismo, ahí sí quedaría la pantalla en blanco — pero
        eso es un error de arranque, no de una vista.

        `Notifications` va ADENTRO del límite y no como hermano: un límite de
        error sólo atrapa lo que cuelga de él, así que un error dibujando un
        toast —que sale de cualquier acción de cualquier vista— desmontaba la
        raíz entera y dejaba la pantalla en blanco, justo el final que este
        componente existe para evitar.
      */}
      {/*
        La semana del calendario arranca en LUNES, igual que `lunesDeLaSemana()`
        de periodo.ts. No es preferencia: con la grilla arrancando en domingo,
        la semana que el filtro pinta como seleccionada queda partida en dos
        renglones y deja de leerse como una semana.
      */}
      <DatesProvider settings={{ locale: 'es', firstDayOfWeek: 1, weekendDays: [0, 6] }}>
        <LimiteDeError>
          <Notifications />
          <App />
        </LimiteDeError>
      </DatesProvider>
    </MantineProvider>
  </StrictMode>,
)
