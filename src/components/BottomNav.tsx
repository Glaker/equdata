import type { ReactNode } from 'react';
import { Drawer, Group, ScrollArea, Stack, Text, UnstyledButton } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconDotsCircleHorizontal, IconLock } from '@tabler/icons-react';
import {
  DESTINOS,
  NAV_ACENTO,
  NAV_COLOR_ACTIVO,
  NAV_COLOR_INACTIVO,
  NAV_FONDO_ACTIVO,
  destinoActivo,
} from '../navegacion';
import type { Vista, VistaKey } from '../navegacion';
import SidebarNav from './SidebarNav';

interface Props {
  vista: VistaKey;
  onNavegar: (v: Vista) => void;
  /** Destinos bloqueados por plan vencido. Ver el comentario en SidebarNav. */
  deshabilitadas?: Vista[];
  /** Destinos que no se dibujan (los `soloAdmin` para quien no administra). */
  ocultas?: Vista[];
  /**
   * Pie fijo del panel "Secciones" (el selector de campo), fuera de lo que
   * scrollea. Recibe con qué cerrar el panel, para cerrarlo al cambiar de campo.
   */
  pie?: (cerrarPanel: () => void) => ReactNode;
  /** Abre el contacto con soporte. Ver SidebarNav. */
  onContacto?: () => void;
}

interface ItemProps {
  activo: boolean;
  label: string;
  labelCorto: string;
  icono: (typeof DESTINOS)[number][1]['icono'];
  onClick: () => void;
  expandido?: boolean;
  bloqueado?: boolean;
}

/** Un ítem de la barra: ícono arriba + label abajo, ≥56px de toque. */
function ItemBarra({
  activo, label, labelCorto, icono: Icono, onClick, expandido, bloqueado,
}: ItemProps) {
  return (
    <UnstyledButton
      onClick={bloqueado ? undefined : onClick}
      aria-label={bloqueado ? `${label} (requiere plan activo)` : label}
      aria-disabled={bloqueado || undefined}
      aria-current={activo && expandido === undefined ? 'page' : undefined}
      aria-expanded={expandido}
      style={{
        flex: 1,
        minHeight: 56,
        padding: '6px 2px',
        // Nunca por opacidad: el bloqueo se comunica con el candado de abajo.
        // Bajar el contraste del ítem que explica el problema es lo peor que se
        // puede hacer justo acá.
        color: activo ? NAV_COLOR_ACTIVO : NAV_COLOR_INACTIVO,
        backgroundColor: activo ? NAV_FONDO_ACTIVO : undefined,
        borderTop: `3px solid ${activo ? NAV_ACENTO : 'transparent'}`,
        cursor: bloqueado ? 'not-allowed' : undefined,
      }}
    >
      <Stack gap={2} align="center" justify="center" h="100%">
        {bloqueado ? <IconLock size={24} stroke={1.6} /> : <Icono size={24} stroke={activo ? 2 : 1.6} />}
        <Text
          size="xs"
          fw={activo ? 700 : 500}
          ta="center"
          style={{ color: 'inherit', lineHeight: 1.1 }}
        >
          {labelCorto}
        </Text>
      </Stack>
    </UnstyledButton>
  );
}

/**
 * Navegación principal de mobile: barra fija abajo, siempre visible.
 * Reemplaza al Burger + navbar colapsable (mala tasa de descubrimiento en
 * usuarios que no crecieron con esa convención).
 *
 * Solo van directo a la barra los destinos con `primario: true` en
 * navegacion.ts; el resto vive en el panel "Más", que reusa el SidebarNav
 * completo de desktop (mismas secciones, mismos ítems).
 */
function BottomNav({
  vista, onNavegar, deshabilitadas = [], ocultas = [], pie, onContacto,
}: Props) {
  const [masAbierto, { toggle: toggleMas, close: cerrarMas }] = useDisclosure(false);

  return (
    <>
      <Group h="100%" gap={0} wrap="nowrap" align="stretch">
        {DESTINOS
          .filter(([clave, v]) => v.primario && !ocultas.includes(clave))
          .map(([clave, v]) => (
            <ItemBarra
              key={clave}
              activo={destinoActivo(vista) === clave}
              label={v.label}
              labelCorto={v.labelCorto}
              icono={v.icono}
              bloqueado={deshabilitadas.includes(clave)}
              onClick={() => onNavegar(clave)}
            />
          ))}

        <ItemBarra
          activo={masAbierto}
          label="Más secciones"
          labelCorto="Más"
          icono={IconDotsCircleHorizontal}
          onClick={toggleMas}
          expandido={masAbierto}
        />
      </Group>

      <Drawer
        opened={masAbierto}
        onClose={cerrarMas}
        position="right"
        size={300}
        title="Secciones"
        padding="sm"
        // Columna flex, como el sidebar de escritorio: la lista scrollea y el
        // pie (selector de campo) queda anclado abajo, siempre a la vista.
        styles={{
          content: {
            backgroundColor: 'var(--mantine-color-petroleo-9)',
            display: 'flex',
            flexDirection: 'column',
          },
          body: { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' },
          header: { backgroundColor: 'var(--mantine-color-petroleo-9)' },
          title: { color: 'white', fontWeight: 700 },
          close: { color: 'white' },
        }}
      >
        <ScrollArea style={{ flex: 1, minHeight: 0 }} offsetScrollbars>
          <SidebarNav
            vista={vista}
            deshabilitadas={deshabilitadas}
            ocultas={ocultas}
            onNavegar={(v) => {
              onNavegar(v);
              cerrarMas();
            }}
            onContacto={onContacto && (() => {
              cerrarMas();
              onContacto();
            })}
          />
        </ScrollArea>
        {pie?.(cerrarMas)}
      </Drawer>
    </>
  );
}

export default BottomNav;
