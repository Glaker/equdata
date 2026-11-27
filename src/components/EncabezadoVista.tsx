import { Group, Stack, Text, Title } from '@mantine/core';
import type { MantineColor } from '@mantine/core';
import type { ReactNode } from 'react';

/** El tamaño del título de TODAS las vistas: uno solo, como en RodeoControl. */
const FZ_TITULO = { base: '1.6rem', md: '2rem' };

interface TituloProps {
  titulo: ReactNode;
  /** Una cifra del mismo tamaño al lado ("24 animales", "3"), en color. */
  cifra?: ReactNode;
  colorCifra?: MantineColor;
}

/**
 * El título de una vista con su cifra al lado. Suelto para las vistas que
 * arman su propio encabezado (Hacienda, que cambia de forma a 62em).
 */
export function TituloVista({ titulo, cifra, colorCifra = 'petroleo.6' }: TituloProps) {
  return (
    <Group gap="xs" align="baseline" wrap="wrap" style={{ rowGap: 4, minWidth: 0 }}>
      <Title order={2} fz={FZ_TITULO} lh={1.1} style={{ overflowWrap: 'anywhere' }}>{titulo}</Title>
      {cifra !== undefined && (
        <Text fw={700} fz={FZ_TITULO} lh={1.1} c={colorCifra} style={{ whiteSpace: 'nowrap' }}>
          {cifra}
        </Text>
      )}
    </Group>
  );
}

interface Props extends TituloProps {
  /** Una línea abajo del título: qué es la pantalla, o el estado del día. */
  subtitulo?: ReactNode;
  /** Los botones de la pantalla, a la derecha. En angosto bajan solos. */
  acciones?: ReactNode;
}

/**
 * El encabezado de una vista (rediseño del 26/11/2026, `docs/specs/2026-11-26-
 * repaso-ui-mobile.md` §3.3.10). Antes cada vista elegía su propio tamaño de
 * título —`order={3}` en unas, `order={4}` en otras— y pasar de una pantalla a
 * otra cambiaba el tamaño de la palabra que dice dónde estás parado.
 *
 * Las acciones van en un grupo que SE PARTE: una vista que necesite otra forma
 * en el celular (el botón a lo ancho, abajo) no las pasa acá y las dibuja ella.
 */
export default function EncabezadoVista({ titulo, cifra, colorCifra, subtitulo, acciones }: Props) {
  return (
    <Group justify="space-between" align="center" wrap="wrap" gap="sm">
      <Stack gap={4} style={{ minWidth: 0 }}>
        <TituloVista titulo={titulo} cifra={cifra} colorCifra={colorCifra} />
        {subtitulo && <Text size="sm" c="dimmed">{subtitulo}</Text>}
      </Stack>
      {acciones && <Group gap="sm" wrap="wrap">{acciones}</Group>}
    </Group>
  );
}
