import type { ReactNode } from 'react';
import { Group, Paper, Table, Text, ThemeIcon } from '@mantine/core';
import clases from './Planilla.module.css';

interface Props {
  /**
   * Va DENTRO del cuadro, en la banda petróleo de arriba. Afuera —flotando
   * sobre el lienzo gris— el título se leía como un rótulo suelto y la
   * planilla arrancaba con una fila de rótulos blancos sobre fondo blanco:
   * la pantalla entera se veía sin bordes.
   *
   * Opcional: la hacienda la usa SIN banda, porque el título ya es el de la
   * página y repetido adentro del cuadro ocupa un renglón para no decir nada.
   * Sin título, la tabla arranca directo en los rótulos de columna, que son
   * del mismo petróleo y siguen marcando dónde empieza.
   */
  titulo?: string;
  /** Una línea de contexto: el período, cuántas filas, de qué son. */
  subtitulo?: ReactNode;
  /** Ícono del medallón. Outline de tabler, como en toda la app. */
  icono?: ReactNode;
  /** Acciones o conteos al final de la banda del título. */
  acciones?: ReactNode;
  /**
   * Por debajo de este ancho la planilla scrollea de costado ADENTRO de su
   * tarjeta y la página nunca se mueve.
   */
  minWidth: number;
  /** `fixed` reparte por los `w` de las columnas y permite truncar. */
  layout?: 'fixed' | 'auto';
  /**
   * El que dibuja marca la paridad de cada fila con `data-par`.
   *
   * Hace falta cuando el cuerpo lleva bandas separadoras (el día del Registro
   * de actividad): la banda es una fila más para el `nth-of-type` del CSS, así
   * que contándola el alternado se descoloca justo después de cada día.
   */
  alternadoManual?: boolean;
  /** Table.Thead / Table.Tbody / Table.Tfoot. */
  children: ReactNode;
}

/**
 * El cuadro de las planillas de la app: tarjeta con el título ADENTRO y la
 * tabla con el mismo encabezado teñido, las mismas líneas y el mismo hover en
 * todas las pantallas.
 *
 * Es la forma de la EXCEPCIÓN a "ItemLista es la única forma de listar" (el
 * Registro de actividad y la ficha del potrero): acá no se listan entidades,
 * se lee una planilla. Con una tabla armada a mano por vista, la misma
 * planilla se veía distinta según en qué pantalla estabas.
 */
function Planilla({
  titulo,
  subtitulo,
  icono,
  acciones,
  minWidth,
  layout = 'auto',
  alternadoManual = false,
  children,
}: Props) {
  return (
    <Paper withBorder radius="md" shadow="xs" style={{ overflow: 'hidden' }}>
      {/* Banda petróleo: el mismo color del header de la app, así el cuadro se
          reconoce como parte de la marca y no como una tabla suelta. Va UN
          tono más oscuro que los rótulos de columna y sin ninguna línea en el
          medio: título y rótulos son un solo bloque de encabezado pegado a la
          primera fila, no dos cajas separadas por aire.

          El texto va en blanco y el secundario en rgba(255,255,255,0.82) —
          sobre petróleo `dimmed` queda por debajo del piso de contraste. */}
      {titulo && (
      <Group
        bg="petroleo.8"
        px="md"
        py={10}
        gap="sm"
        wrap="nowrap"
        justify="space-between"
      >
        <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
          {icono && (
            <ThemeIcon size={34} radius="md" variant="filled" color="petroleo.5">
              {icono}
            </ThemeIcon>
          )}
          <div style={{ minWidth: 0 }}>
            <Text fw={700} size="lg" c="white" truncate>{titulo}</Text>
            {subtitulo && (
              <Text size="sm" c="rgba(255,255,255,0.82)" truncate>{subtitulo}</Text>
            )}
          </div>
        </Group>
        {acciones}
      </Group>
      )}

      <Table.ScrollContainer minWidth={minWidth} type="native">
        <Table
          classNames={{
            table: alternadoManual ? `${clases.tabla} ${clases.manual}` : clases.tabla,
          }}
          withColumnBorders
          /* El alternado y el hover los pone el CSS module, no `striped` ni
             `highlightOnHover`: hay planillas con bandas de día en el medio
             que descolocan el alternado por `nth-of-type` de Mantine. */
          layout={layout}
          horizontalSpacing="md"
          /* Filas compactas: la planilla se lee de arriba abajo y con el aire
             de una lista entran cinco renglones en pantalla. */
          verticalSpacing={8}
        >
          {children}
        </Table>
      </Table.ScrollContainer>
    </Paper>
  );
}

/*
  La clase de la banda que cruza todas las columnas (el día, un subtotal) NO se
  exporta desde acá: un archivo de componente que exporta constantes rompe el
  fast refresh de Vite. Quien la necesite importa el CSS module directamente.
*/

export default Planilla;
