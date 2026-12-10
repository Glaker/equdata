import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MantineProvider } from '@mantine/core'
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
import BarraScroll from './components/BarraScroll'
import { resolverVariables, theme } from './theme'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MantineProvider theme={theme} cssVariablesResolver={resolverVariables}>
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
          {/* Acá y no en App: la barra de la página vale también en el login,
              que no tiene AppShell. */}
          <BarraScroll />
        </LimiteDeError>
      </DatesProvider>
    </MantineProvider>
  </StrictMode>,
)
