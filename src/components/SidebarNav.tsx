import { NavLink, Stack, Text } from '@mantine/core';
import {
  DESTINOS,
  NAV_ACENTO,
  NAV_COLOR_ACTIVO,
  NAV_COLOR_INACTIVO,
  NAV_FONDO_ACTIVO,
  SECCIONES,
} from '../navegacion';
import type { Vista, VistaKey } from '../navegacion';

interface Props {
  vista: VistaKey;
  onNavegar: (v: Vista) => void;
}

/** Navegación principal de desktop: siempre visible, nunca colapsable. */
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
                  styles={{
                    root: {
                      minHeight: 52,
                      color: activo ? NAV_COLOR_ACTIVO : NAV_COLOR_INACTIVO,
                      backgroundColor: activo ? NAV_FONDO_ACTIVO : undefined,
                      borderRadius: 8,
                      borderLeft: `3px solid ${activo ? NAV_ACENTO : 'transparent'}`,
                    },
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
