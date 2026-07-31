import type { CSSProperties } from 'react';
import { NavLink, Stack, Text } from '@mantine/core';
import {
  DESTINOS,
  NAV_ACENTO,
  NAV_COLOR_ACTIVO,
  NAV_COLOR_INACTIVO,
  NAV_FONDO_ACTIVO,
  NAV_FONDO_HOVER,
  SECCIONES,
} from '../navegacion';
import type { Vista, VistaKey } from '../navegacion';
import classes from './nav.module.css';

interface Props {
  vista: VistaKey;
  onNavegar: (v: Vista) => void;
}

/**
 * Navegación principal de desktop: siempre visible, nunca colapsable.
 * En mobile se reusa tal cual dentro del panel "Más" del BottomNav — no
 * duplicar esta lista en ningún otro componente.
 */
function SidebarNav({ vista, onNavegar }: Props) {
  return (
    <Stack gap="md">
      {SECCIONES.map((seccion) => (
        <Stack key={seccion} gap={4}>
          <Text
            size="xs" fw={700} px="xs"
            style={{ color: NAV_COLOR_INACTIVO, letterSpacing: '0.06em' }}
          >
            {seccion}
          </Text>
          {DESTINOS
            .filter(([, v]) => v.seccion === seccion)
            .map(([clave, v]) => {
              const activo = vista === clave;
              return (
                <NavLink
                  key={clave}
                  label={v.label}
                  leftSection={<v.icono size={22} stroke={activo ? 2 : 1.6} />}
                  active={activo}
                  onClick={() => onNavegar(clave)}
                  className={classes.item}
                  styles={{
                    root: {
                      minHeight: 52,
                      color: activo ? NAV_COLOR_ACTIVO : NAV_COLOR_INACTIVO,
                      backgroundColor: activo ? NAV_FONDO_ACTIVO : undefined,
                      borderRadius: 8,
                      borderLeft: `3px solid ${activo ? NAV_ACENTO : 'transparent'}`,
                      // Pisa explícitamente el hover de Mantine (ver
                      // nav.module.css): sin esto queda un overlay claro con
                      // texto blanco encima, ilegible. El ítem activo conserva
                      // su fondo al pasar el mouse porque el backgroundColor
                      // inline de arriba le gana al del CSS module.
                      '--nav-fondo-hover': NAV_FONDO_HOVER,
                      '--nav-acento': NAV_ACENTO,
                      // --nl-hover es la variable propia del NavLink de
                      // Mantine para el hover del ítem activo.
                      '--nl-hover': NAV_FONDO_ACTIVO,
                    } as CSSProperties,
                    section: { color: 'inherit' },
                    label: {
                      color: 'inherit',
                      fontSize: 'var(--mantine-font-size-md)',
                      fontWeight: activo ? 700 : 500,
                    },
                  }}
                />
              );
            })}
        </Stack>
      ))}
    </Stack>
  );
}

export default SidebarNav;
