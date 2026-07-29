import { Group, Stack, Text, UnstyledButton } from '@mantine/core';
import {
  DESTINOS,
  NAV_ACENTO,
  NAV_COLOR_ACTIVO,
  NAV_COLOR_INACTIVO,
  NAV_FONDO_ACTIVO,
} from '../navegacion';
import type { Vista, VistaKey } from '../navegacion';

interface Props {
  vista: VistaKey;
  onNavegar: (v: Vista) => void;
}

/**
 * Navegación principal de mobile: barra fija abajo, siempre visible.
 * Reemplaza al Burger + navbar colapsable (mala tasa de descubrimiento en
 * usuarios que no crecieron con esa convención).
 */
function BottomNav({ vista, onNavegar }: Props) {
  return (
    <Group h="100%" gap={0} wrap="nowrap" align="stretch">
      {DESTINOS.map(([clave, v]) => {
        const activo = vista === clave;
        return (
          <UnstyledButton
            key={clave}
            onClick={() => onNavegar(clave)}
            aria-label={v.label}
            aria-current={activo ? 'page' : undefined}
            style={{
              flex: 1,
              minHeight: 56,
              padding: '6px 2px',
              color: activo ? NAV_COLOR_ACTIVO : NAV_COLOR_INACTIVO,
              backgroundColor: activo ? NAV_FONDO_ACTIVO : undefined,
              borderTop: `3px solid ${activo ? NAV_ACENTO : 'transparent'}`,
            }}
          >
            <Stack gap={2} align="center" justify="center" h="100%">
              <v.icono size={24} stroke={activo ? 2 : 1.6} />
              <Text
                size="xs"
                fw={activo ? 700 : 500}
                ta="center"
                style={{ color: 'inherit', lineHeight: 1.1 }}
              >
                {v.labelCorto}
              </Text>
            </Stack>
          </UnstyledButton>
        );
      })}
    </Group>
  );
}

export default BottomNav;
