import type { CSSProperties } from 'react';
import {
  Badge, Box, Drawer, Group, Popover, ScrollArea, Stack, Text, UnstyledButton,
} from '@mantine/core';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import { IconChevronDown } from '@tabler/icons-react';
import { ICONO_ROL } from '../iconoRol';
import { LABEL_ROL } from '../formato';
import { colorRol } from '../types';
import type { Establecimiento, RolCampo } from '../types';
import css from './SelectorCampo.module.css';

interface Props {
  establecimientos: Establecimiento[];
  rolesPorCampo: Record<string, RolCampo>;
  campoId: string | null;
  onCambiarCampo: (id: string) => void;
  /** Más bajo (44px): para cuando el alto lo pone el contenedor. Hoy no se usa. */
  compacto?: boolean;
}

/** El color de texto de un rol: el 6 de las escalas de la app, el 7 del gris de Mantine. */
const tonoTexto = (color: string) => (color === 'gray' ? 'gray.7' : `${color}.6`);

/**
 * El selector del campo activo, con el formato de RodeoControl (pedido de
 * Gero, 05/12/2026). Reemplaza al `Select` de Mantine del pie del menú. En el
 * celular vive en el pie del panel "Secciones" que abre "Más" (10/12/2026).
 *
 * - **Cada campo lleva el ícono de su rol** (`ICONO_ROL`): el edificio en los
 *   propios, maletín / estetoscopio / caballo en los ajenos. El disparador
 *   lleva el del campo activo.
 * - **El rol va en un `Badge` con su palabra en las filas ajenas**, nunca
 *   pegado al nombre y nunca el color solo. En los propios no: sería la misma
 *   etiqueta en todas las filas.
 * - **El activo se marca con fondo, ícono en color Y el texto "Campo
 *   seleccionado"**: un cambio de fondo solo es la señal sutil que a pleno sol
 *   no se ve.
 * - **"Mis campos" / "Otros campos"** separan los propios de los ajenos, sólo
 *   si hay de los dos. **El RENSPA** aparece abajo del nombre sólo cuando hay
 *   más de un campo propio: ahí desempata, con uno solo no.
 * - **El nombre no se corta**: hace wrap. Cortado, hay que abrir la lista
 *   para saber cuál es cuál.
 * - **En el celular la lista es un panel desde abajo** con filas de 56px; en
 *   escritorio, un popover.
 *
 * Sin la entrada "Administrar mis campos" de RodeoControl: allá es la única
 * puerta a esa vista, y acá "Mis Establecimientos" ya está en el menú.
 */
export default function SelectorCampo({
  establecimientos, rolesPorCampo, campoId, onCambiarCampo, compacto = false,
}: Props) {
  const [abierto, { open, close }] = useDisclosure(false);
  // El mismo corte del AppShell; medido en el primer render para no mostrar
  // un popover de escritorio parpadeando en el teléfono.
  const esMobile = useMediaQuery('(max-width: 48em)', false, { getInitialValueInEffect: false });

  const propios = establecimientos.filter((e) => rolesPorCampo[e.id] === 'DUENO');
  const ajenos = establecimientos.filter((e) => rolesPorCampo[e.id] !== 'DUENO');
  const activo = establecimientos.find((e) => e.id === campoId) ?? null;
  const IconoActivo = ICONO_ROL[(activo && rolesPorCampo[activo.id]) || 'DUENO'];
  const mostrarRenspa = propios.length > 1;

  const elegir = (id: string) => {
    // Primero cerrar: cambiar de campo recarga casi toda la app, y con la
    // lista abierta encima no se sabe si el toque entró.
    close();
    if (id !== campoId) onCambiarCampo(id);
  };

  const fila = (e: Establecimiento) => {
    const rol = rolesPorCampo[e.id] ?? 'DUENO';
    const esActivo = e.id === campoId;
    const IconoRol = ICONO_ROL[rol];
    const color = colorRol(rol);
    return (
      <UnstyledButton
        key={e.id}
        className={css.fila}
        data-activo={esActivo}
        style={{ '--fila-activa': `var(--mantine-color-${color}-0)` } as CSSProperties}
        onClick={() => elegir(e.id)}
      >
        <Group gap="sm" wrap="nowrap" align="flex-start">
          <Box w={24} style={{ flexShrink: 0, paddingTop: 2 }}>
            <IconoRol
              size={24}
              color={esActivo
                ? `var(--mantine-color-${tonoTexto(color).replace('.', '-')})`
                : 'var(--mantine-color-gray-7)'}
            />
          </Box>
          <div style={{ flex: 1, minWidth: 0 }}>
            <Group gap="xs" align="center">
              <Text fw={esActivo ? 700 : 500} c="gray.9" style={{ wordBreak: 'break-word' }}>
                {e.nombre}
              </Text>
              {rol !== 'DUENO' && <Badge color={color} variant="light">{LABEL_ROL[rol]}</Badge>}
            </Group>
            {esActivo && (
              <Text size="sm" fw={600} c={tonoTexto(color)}>Campo seleccionado</Text>
            )}
            {mostrarRenspa && rol === 'DUENO' && e.renspa && (
              <Text size="sm" c="gray.7">RENSPA: {e.renspa}</Text>
            )}
          </div>
        </Group>
      </UnstyledButton>
    );
  };

  const lista = (
    <Stack gap={4}>
      {propios.length > 0 && (
        <>
          {ajenos.length > 0 && <Text size="sm" fw={700} c="gray.7" px={12} pt={4}>Mis campos</Text>}
          {propios.map(fila)}
        </>
      )}
      {ajenos.length > 0 && (
        <>
          <Text size="sm" fw={700} c="gray.7" px={12} pt={8}>Otros campos</Text>
          {ajenos.map(fila)}
        </>
      )}
    </Stack>
  );

  const disparador = (
    <UnstyledButton
      className={css.trigger}
      data-compacto={compacto}
      onClick={abierto ? close : open}
      aria-label="Cambiar de establecimiento"
    >
      {/* `w="100%"`: sin esto la flechita queda pegada al nombre en vez de
          contra el borde derecho, que es donde se la busca. */}
      <Group gap="xs" wrap="nowrap" align="center" w="100%">
        <IconoActivo size={22} style={{ flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          {/* En modo compacto sí se corta: es una sola línea y el nombre
              entero está en la lista. */}
          <Text fw={700} truncate={compacto} style={compacto ? undefined : { wordBreak: 'break-word' }}>
            {activo?.nombre ?? 'Elegí un campo'}
          </Text>
        </div>
        <IconChevronDown size={22} style={{ flexShrink: 0 }} />
      </Group>
    </UnstyledButton>
  );

  if (esMobile) {
    return (
      <>
        {disparador}
        <Drawer
          opened={abierto}
          onClose={close}
          position="bottom"
          size="auto"
          title={<Text fw={700} size="xl">Elegí el campo</Text>}
          // Arriba del header y de la barra inferior.
          zIndex={2000}
          padding="sm"
          /* El alto se acota en el `content` y scrollea el `body`: con un
             ScrollArea adentro, `size="auto"` medía mal y cortaba las últimas
             filas. `dvh` porque la barra del navegador aparece y desaparece. */
          styles={{
            content: { maxHeight: '80dvh', display: 'flex', flexDirection: 'column' },
            body: { overflowY: 'auto', flex: 1, minHeight: 0 },
          }}
        >
          {lista}
        </Drawer>
      </>
    );
  }

  return (
    <Popover
      opened={abierto}
      onChange={(v) => (v ? open() : close())}
      onClose={close}
      position="top-start"
      width={320}
      shadow="md"
      withinPortal
      zIndex={1001}
    >
      <Popover.Target>{disparador}</Popover.Target>
      <Popover.Dropdown p={4}>
        <ScrollArea.Autosize mah={420}>{lista}</ScrollArea.Autosize>
      </Popover.Dropdown>
    </Popover>
  );
}
