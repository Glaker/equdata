import { Center, Loader, Stack, Text } from '@mantine/core';
import type { MantineSpacing, StyleProp } from '@mantine/core';

interface Props {
  /** Qué se está cargando, con su artículo: "los animales", "el mapa". */
  que: string;
  /** Más chico, para adentro de una tarjeta o un panel. */
  chico?: boolean;
  /** Alto reservado: el de lo que va a aparecer, para que no salte lo de abajo. */
  h?: StyleProp<React.CSSProperties['height']>;
  py?: MantineSpacing;
}

/**
 * La espera, DICHA. Un spinner solo, con mala señal en el campo, no distingue
 * "está cargando" de "se colgó": "Cargando los animales…" sí, y además dice
 * qué es lo que va a aparecer.
 */
export default function Cargando({ que, chico = false, h, py = 'xl' }: Props) {
  return (
    <Center h={h} py={h === undefined ? py : undefined}>
      <Stack align="center" gap="xs">
        <Loader size={chico ? 'sm' : 'md'} />
        <Text size="sm" c="dimmed">Cargando {que}…</Text>
      </Stack>
    </Center>
  );
}
