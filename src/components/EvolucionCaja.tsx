import { useState } from 'react';
import { Center, Group, Paper, SegmentedControl, Stack, Text, Title } from '@mantine/core';
import { BarChart } from '@mantine/charts';
import { formatoARS } from '../formato';
import {
  RANGOS_MESES,
  RANGO_POR_DEFECTO,
  serieMensual,
  serieVacia,
} from '../series';
import type { RangoMeses } from '../series';
import type { MovimientoCaja } from '../types';

interface Props {
  /** TODOS los movimientos del campo, sin filtrar por mes. */
  movimientos: MovimientoCaja[];
  /** Mes elegido arriba ('YYYY-MM'). Marca dónde está parado el usuario. */
  mesActual: string;
}

type Modo = 'movimientos' | 'balance';

const ALTO_GRAFICO = 230;

const ETIQUETA_RANGO: Record<RangoMeses, string> = {
  3: '3 meses',
  6: '6 meses',
  12: '1 año',
};

/**
 * Evolución mensual de la caja.
 *
 * NO responde al filtro de mes de la página, y eso es deliberado: un gráfico
 * de un solo mes es una barra sola y no sirve para nada. Éste da el contexto
 * alrededor del mes que se está mirando — por eso el rango se elige DENTRO de
 * la tarjeta y no arriba, junto a los filtros: así queda claro que ese control
 * gobierna sólo el gráfico, y el de arriba los totales y la lista.
 */
function EvolucionCaja({ movimientos, mesActual }: Props) {
  const [rango, setRango] = useState<RangoMeses>(RANGO_POR_DEFECTO);
  const [modo, setModo] = useState<Modo>('movimientos');

  const serie = serieMensual(movimientos, mesActual, rango);
  const vacia = serieVacia(serie);

  // El mes que se está mirando arriba, sólo si cae dentro del rango elegido.
  // Si el usuario mira marzo con el gráfico en "3 meses", marzo no está y no
  // hay nada que marcar: mejor eso que estirar el rango por su cuenta.
  const puntoActual = serie.find((p) => p.clave === mesActual);

  const series = modo === 'movimientos'
    ? [
        { name: 'ingresos', label: 'Ingresos', color: 'verde.6' },
        { name: 'egresos', label: 'Egresos', color: 'red.6' },
      ]
    : [{ name: 'balance', label: 'Balance', color: 'petroleo.6' }];

  return (
    <Paper withBorder p="md" radius="md">
      <Stack gap="sm">
        <Group justify="space-between" align="flex-start" wrap="wrap" gap="sm">
          <div>
            <Title order={5}>Evolución</Title>
            <Text size="sm" c="dimmed">
              Últimos {ETIQUETA_RANGO[rango]} · no depende del filtro de arriba
            </Text>
          </div>

          <Group gap="xs" wrap="wrap">
            <SegmentedControl
              size="xs"
              value={String(rango)}
              onChange={(v) => setRango(Number(v) as RangoMeses)}
              data={RANGOS_MESES.map((r) => ({
                value: String(r),
                label: ETIQUETA_RANGO[r],
              }))}
              aria-label="Rango del gráfico"
            />
            <SegmentedControl
              size="xs"
              value={modo}
              onChange={(v) => setModo(v as Modo)}
              data={[
                { value: 'movimientos', label: 'Ingresos y egresos' },
                { value: 'balance', label: 'Balance' },
              ]}
              aria-label="Qué se muestra en el gráfico"
            />
          </Group>
        </Group>

        {vacia ? (
          // Un gráfico con los ejes dibujados y nada adentro se lee como que
          // la app se rompió. Mejor decirlo con palabras.
          <Center py="xl">
            <Text c="dimmed" ta="center">
              Todavía no hay movimientos en este período.
            </Text>
          </Center>
        ) : (
          <>
            <BarChart
              h={ALTO_GRAFICO}
              data={serie}
              dataKey="mes"
              series={series}
              // El valor arriba de cada barra, no sólo en el globito: los
              // tooltips son hover y en un celular el hover no existe.
              withBarValueLabel
              // Sin rótulo en las barras en cero: con seis meses y dos series,
              // doce "$0" en fila se encimaban ("$0$0$100…") y tapaban el
              // único monto que importaba. El cero ya lo dice la barra vacía.
              valueLabelProps={{
                formatter: (v: unknown) => (Number(v) ? formatoARS(Number(v)) : ''),
              }}
              valueFormatter={formatoARS}
              withLegend={modo === 'movimientos'}
              gridAxis="y"
              yAxisProps={{ width: 74 }}
              // Marca el mes que se está viendo arriba. Se resalta con una
              // línea y no bajándole opacidad al resto: diferenciar por
              // opacidad baja el contraste justo donde hay que subirlo.
              referenceLines={puntoActual
                ? [{ x: puntoActual.mes, color: 'gray.6', label: 'Mes visto' }]
                : []}
            />

            {!puntoActual && (
              <Text size="sm" c="dimmed">
                El mes que estás viendo arriba queda fuera de este rango.
              </Text>
            )}
          </>
        )}
      </Stack>
    </Paper>
  );
}

export default EvolucionCaja;
