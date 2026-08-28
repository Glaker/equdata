import { Box, Center, Group, Stack, Text } from '@mantine/core';
import { DonutChart } from '@mantine/charts';
import { COLOR_CATEGORIA } from '../types';
import { LABEL_CATEGORIA } from '../formato';
import type { CategoriaCaballo } from '../types';

export interface PorcionCategoria {
  categoria: CategoriaCaballo;
  cantidad: number;
}

interface Props {
  porciones: PorcionCategoria[];
}

const TAMANIO = 170;

/**
 * Cómo se reparte la hacienda activa entre las categorías.
 *
 * Vive en su propio archivo porque `@mantine/charts` arrastra recharts (~100 KB
 * gzip): así viaja en el mismo chunk diferido que el gráfico de Caja y no lo
 * descarga quien nunca abre estas pantallas.
 */
function DistribucionCategorias({ porciones }: Props) {
  // Sólo las que tienen animales: una porción de cero no se ve en el gráfico
  // pero sí ocupa una línea en la referencia, y una lista con "Capado: 0" hace
  // buscar en el dibujo algo que no está.
  const conAnimales = porciones.filter((p) => p.cantidad > 0);
  const total = conAnimales.reduce((suma, p) => suma + p.cantidad, 0);

  if (total === 0) {
    return (
      <Center h={TAMANIO}>
        <Text c="dimmed" ta="center">Todavía no hay animales cargados.</Text>
      </Center>
    );
  }

  const datos = conAnimales.map((p) => ({
    name: LABEL_CATEGORIA[p.categoria],
    value: p.cantidad,
    color: COLOR_CATEGORIA[p.categoria],
  }));

  return (
    <Group justify="center" gap="xl" wrap="wrap">
      <Box style={{ position: 'relative', flexShrink: 0 }}>
        <DonutChart
          data={datos}
          size={TAMANIO}
          thickness={26}
          // 2px de fondo entre porciones: sin la separación, dos colores
          // vecinos se leen como una sola mancha.
          paddingAngle={2}
          /*
            Sin globo al pasar el mouse. No se pierde nada: la referencia de al
            lado ya muestra TODAS las categorías con su número, siempre a la
            vista. Sobre el anillo el puntero está a centímetros del centro, así
            que el globo tapaba el total — romper un dato para repetir otro que
            ya está en pantalla no cierra por ningún lado. En el celular
            tampoco existía, porque no hay mouse.
          */
          withTooltip={false}
        />

        {/* El total va en el centro y no en el título: es el número que la
            gente busca primero, y en el medio del anillo no compite con nada. */}
        <Stack
          gap={0}
          align="center"
          justify="center"
          style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
        >
          <Text size="xs" c="dimmed" fw={600} lh={1}>TOTAL</Text>
          <Text fz="1.5rem" fw={700} lh={1.2}>{total}</Text>
        </Stack>
      </Box>

      {/* Referencia con el número al lado: el color solo nunca alcanza —ni para
          quien no distingue dos de estos tonos, ni para quien mira el gráfico
          impreso en blanco y negro. */}
      <Stack gap={6}>
        {conAnimales.map((p) => (
          <Group key={p.categoria} gap={8} wrap="nowrap">
            <Box
              aria-hidden
              w={12}
              h={12}
              style={{
                flexShrink: 0,
                borderRadius: 3,
                backgroundColor: COLOR_CATEGORIA[p.categoria],
              }}
            />
            {/* El texto va en tinta, nunca del color de la porción: el color
                lo lleva el cuadradito de al lado. */}
            <Text size="sm" c="gray.8">
              {LABEL_CATEGORIA[p.categoria]}: <b>{p.cantidad}</b>
            </Text>
          </Group>
        ))}
      </Stack>
    </Group>
  );
}

export default DistribucionCategorias;
