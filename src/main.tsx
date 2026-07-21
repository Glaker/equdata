import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MantineProvider, createTheme } from '@mantine/core'
import type { DefaultMantineColor, MantineColorsTuple } from '@mantine/core'
import { Notifications } from '@mantine/notifications'
import '@mantine/core/styles.css'
import '@mantine/notifications/styles.css'
import '@mantine/dates/styles.css'
import '@mantine/charts/styles.css'
import './index.css'
import App from './App.tsx'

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

const theme = createTheme({
  primaryColor: 'marino',
  primaryShade: { light: 6, dark: 7 },
  autoContrast: true,
  colors: { marino: MARINO, verde: VERDE, dorado: DORADO },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MantineProvider theme={theme}>
      <Notifications />
      <App />
    </MantineProvider>
  </StrictMode>,
)
