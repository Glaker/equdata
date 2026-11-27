import { Group, Text, ThemeIcon } from '@mantine/core';
import type { ReactNode } from 'react';

interface Props {
  icono: ReactNode;
  texto: string;
  /**
   * Una línea de contexto debajo del título. Para cuando el nombre de la
   * sección no alcanza a decir qué va adentro — en un formulario largo es la
   * diferencia entre saltear un bloque y entenderlo.
   */
  ayuda?: string;
}

/**
 * Encabezado de una tarjeta: medallón con el ícono + título.
 *
 * Nació dentro de `FichaCaballoView` y se mudó acá cuando el formulario de
 * alta/edición necesitó exactamente el mismo encabezado para sus secciones. Con
 * una copia en cada archivo, las dos pantallas del mismo animal empezarían a
 * verse distinto en cuanto alguien tocara una sola.
 */
function TituloTarjeta({ icono, texto, ayuda }: Props) {
  return (
    <Group gap="xs" wrap="nowrap" align={ayuda ? 'flex-start' : 'center'}>
      <ThemeIcon variant="light" color="petroleo" size={32} radius="md">
        {icono}
      </ThemeIcon>
      <div>
        <Text fw={700} size="lg" lh={1.2}>{texto}</Text>
        {ayuda && <Text size="sm" c="dimmed" mt={2}>{ayuda}</Text>}
      </div>
    </Group>
  );
}

export default TituloTarjeta;
