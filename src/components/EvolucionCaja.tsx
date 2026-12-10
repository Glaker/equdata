import { useState } from 'react';
import { Center, Group, Paper, SegmentedControl, Stack, Text, Title } from '@mantine/core';
import { BarChart } from '@mantine/charts';
import { formatoARS } from '../formato';
import { montoCorto } from '../caja';
import { MESES } from '../periodo';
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
  /** Mes del período elegido ('YYYY-MM'). Es la ÚLTIMA barra del gráfico. */
  mesActual: string;
}

type Modo = 'movimientos' | 'balance';

/**
 * Bajo a propósito: va al final de la pantalla, debajo de la planilla, y es
 * contexto, no lo que se viene a mirar. A 230px más el encabezado se comía la
 * mitad de la pantalla antes del primer movimiento.
 */
const ALTO_GRAFICO = 190;

/** El piso de la app (14px) también para los rótulos del gráfico. */
const TICK = { fontSize: 14 };

const ETIQUETA_RANGO: Record<RangoMeses, string> = {
  3: '3 meses',
  6: '6 meses',
  12: '1 año',
};

/**
 * Evolución mensual de la caja: los N meses que TERMINAN en el mes del
 * período elegido. Por eso no lleva una línea marcando "el mes visto": es
 * siempre la última barra, y el subtítulo lo dice con el nombre del mes. La
 * línea anterior caía encima de la barra de egresos y su rótulo gris sobre
 * rojo no se leía.
 *
 * El buscador y el filtro de tipo NO lo tocan: un gráfico de "sólo alimento"
 * de seis meses no es la evolución de la caja. El rango (3 / 6 / 12) se
 * elige DENTRO de la tarjeta, así queda claro que ese control gobierna sólo
 * el gráfico.
 */
function EvolucionCaja({ movimientos, mesActual }: Props) {
  const [rango, setRango] = useState<RangoMeses>(RANGO_POR_DEFECTO);
  const [modo, setModo] = useState<Modo>('movimientos');

  const serie = serieMensual(movimientos, mesActual, rango);
  const vacia = serieVacia(serie);

  const [anio, numero] = mesActual.split('-');
  const nombreMes = `${MESES[Number(numero) - 1] ?? mesActual} ${anio}`;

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
            <Title order={5}>Evolución mes a mes</Title>
            <Text size="sm" c="dimmed">
              Los {rango} meses hasta {nombreMes}
            </Text>
          </div>

          <Group gap="xs" wrap="wrap">
            <SegmentedControl
              value={String(rango)}
              onChange={(v) => setRango(Number(v) as RangoMeses)}
              data={RANGOS_MESES.map((r) => ({
                value: String(r),
                label: ETIQUETA_RANGO[r],
              }))}
              aria-label="Cuántos meses muestra el gráfico"
            />
            <SegmentedControl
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
              No hay movimientos en estos meses.
            </Text>
          </Center>
        ) : (
          <BarChart
            h={ALTO_GRAFICO}
            data={serie}
            dataKey="mes"
            series={series}
            // El valor arriba de cada barra, no sólo en el globito: los
            // tooltips son hover y en un celular el hover no existe. Va
            // ABREVIADO ("$4,5 M"): entero no entra a 14px arriba de la barra,
            // y el exacto queda en el globito y en la planilla.
            withBarValueLabel
            // Sin rótulo en las barras en cero: doce "$0" en fila se encimaban
            // y tapaban el único monto que importaba.
            valueLabelProps={{
              formatter: (v: unknown) => (Number(v) ? montoCorto(Number(v)) : ''),
              fontSize: 14,
            }}
            valueFormatter={formatoARS}
            withLegend={modo === 'movimientos'}
            legendProps={{ verticalAlign: 'top', height: 36 }}
            gridAxis="y"
            xAxisProps={{ tick: TICK }}
            yAxisProps={{ width: 72, tick: TICK, tickFormatter: (v: number) => montoCorto(v) }}
          />
        )}
      </Stack>
    </Paper>
  );
}

export default EvolucionCaja;
