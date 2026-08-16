import { Box, Group, Paper, Stack, Text } from '@mantine/core';
import type { ReactNode } from 'react';
import classes from './lista.module.css';

/**
 * Contenedor de listas. Separación fija entre filas (10px) para que el ojo
 * las lea como bloques independientes y el dedo no toque la equivocada.
 *
 * En modo `plana` las filas van pegadas y separadas por una línea, para cuando
 * la lista ya vive DENTRO de una tarjeta (el dashboard): ahí la tarjeta es la
 * que agrupa, y repetir un borde por fila dibuja cajas dentro de cajas.
 */
export function Lista({
  children, plana, reparteAlto,
}: {
  children: ReactNode;
  plana?: boolean;
  /**
   * Reparte el alto sobrante entre las filas, en partes iguales. Sólo sirve
   * dentro de un contenedor con alto definido — una tarjeta que se estira para
   * emparejarse con la columna de al lado. Sin esto el sobrante se junta todo
   * abajo y se lee como un agujero.
   */
  reparteAlto?: boolean;
}) {
  const clases = [
    plana ? classes.plana : null,
    reparteAlto ? classes.reparte : null,
  ].filter(Boolean).join(' ');

  return (
    <Stack gap={plana ? 0 : 10} className={clases || undefined}>
      {children}
    </Stack>
  );
}

interface Props {
  /** Identidad del ítem: nombre del animal, título de la tarea, categoría… */
  primario: ReactNode;
  /** Contexto tenue (1-2 líneas): fecha, categoría, potrero. */
  secundario?: ReactNode;
  terciario?: ReactNode;
  /** Badges de estado o categoría, al lado del texto primario. */
  badges?: ReactNode;
  /** Slot inicial: checkbox, ícono de categoría. */
  izquierda?: ReactNode;
  /** Slot final: acciones (ActionIcon). No dispara el onClick de la fila. */
  derecha?: ReactNode;
  /**
   * Slot final que SÍ acompaña al click de la fila: badges, flechas, cualquier
   * cosa que sea información y no una acción aparte. Va separado de `derecha`
   * justamente por eso — un badge que no responde al toque deja un agujero
   * muerto en el medio de una fila que en todo lo demás es clickeable.
   */
  fin?: ReactNode;
  /** Valor final destacado (ej. monto). */
  valor?: ReactNode;
  /** Color semántico del valor (ej. 'verde.7' / 'red.7'). */
  colorValor?: string;
  /** Toda la fila es clickeable cuando se pasa. */
  onClick?: () => void;
  /** Ítem cumplido: se tacha y atenúa por color, nunca por opacidad. */
  tachado?: boolean;
  /** Sin borde ni fondo propios: la fila vive dentro de una tarjeta. */
  plano?: boolean;
  /**
   * Pone el detalle en la MISMA línea que el nombre, en vez de debajo.
   *
   * Sirve cuando el detalle ya viene repartido en columnas: así la fila entera
   * se lee como el renglón de una tabla y las columnas se alinean entre filas.
   * Sin esto, el detalle va abajo, que es lo que corresponde cuando es texto
   * corrido (una descripción, un resultado).
   */
  enLinea?: boolean;
  /**
   * Cuánto ancho se llevan el nombre y el detalle cuando `enLinea` está puesto.
   *
   * Son proporciones, no píxeles, y van juntas porque una sin la otra no dice
   * nada: lo que importa es la relación entre las dos. El detalle suele llevar
   * varias columnas adentro, así que normalmente pesa bastante más.
   */
  anchoPrimario?: number;
  anchoSecundario?: number;
}

/**
 * Fila de lista única de CabalData. Reemplaza a las Table densas y a los Paper
 * ad-hoc: mismo alto de toque, misma jerarquía tipográfica en toda la app.
 */
function ItemLista({
  primario, secundario, terciario, badges,
  izquierda, derecha, fin, valor, colorValor,
  onClick, tachado, plano,
  enLinea, anchoPrimario = 1.4, anchoSecundario = 4.9,
}: Props) {
  const clickeable = onClick !== undefined;

  const nombre = (
    <Text
      fw={700}
      size="md"
      c={tachado ? 'dimmed' : undefined}
      td={tachado ? 'line-through' : undefined}
      truncate={enLinea}
    >
      {primario}
    </Text>
  );

  return (
    <Paper
      withBorder={!plano}
      radius={plano ? 0 : 'md'}
      px={plano ? 0 : 'md'}
      py="sm"
      bg={plano ? 'transparent' : undefined}
      onClick={onClick}
      role={clickeable ? 'button' : undefined}
      tabIndex={clickeable ? 0 : undefined}
      onKeyDown={clickeable
        ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } }
        : undefined}
      style={{ minHeight: 56, cursor: clickeable ? 'pointer' : undefined }}
    >
      <Group h="100%" gap="sm" wrap="nowrap" align="center" style={{ minHeight: 40 }}>
        {izquierda && (
          <Box
            style={{ flexShrink: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            {izquierda}
          </Box>
        )}

        {enLinea ? (
          /* Todo en un renglón: el nombre es una columna más y el detalle se
             lleva el resto del ancho. Los dos pesos van acá afuera y no
             adentro del detalle para que el nombre entre en el mismo reparto
             que las demás columnas — si no, quedaría alineado con una regla
             distinta y las filas no se leerían como una tabla. */
          <Group gap="sm" wrap="nowrap" align="center" style={{ flex: 1, minWidth: 0 }}>
            <Box style={{ flex: anchoPrimario, minWidth: 0 }}>{nombre}</Box>
            {badges}
            {secundario && (
              <Box style={{ flex: anchoSecundario, minWidth: 0 }}>{secundario}</Box>
            )}
          </Group>
        ) : (
          /* Un respiro de 4px entre la identidad y el detalle. Sin él las dos
             líneas se tocan y se leen como un bloque de texto corrido, que es
             justamente lo contrario de lo que hace una fila: primero el nombre,
             después lo demás. Va acá y no en una vista porque la jerarquía
             tipográfica tiene que ser la misma en TODAS las listas de la app. */
          <Box style={{ flex: 1, minWidth: 0 }}>
            <Stack gap={4}>
              <Group gap={8} wrap="wrap">
                {nombre}
                {badges}
              </Group>
              {/* `component="div"` y no el <p> por defecto de Text: el detalle
                  de una fila no siempre es texto suelto —la hacienda le mete
                  una fila de campos con badges adentro— y un <div> dentro de un
                  <p> es HTML inválido, que el navegador "arregla" partiendo el
                  párrafo y rompiendo el renglón. */}
              {secundario && <Text component="div" size="sm" c="dimmed">{secundario}</Text>}
              {terciario && <Text component="div" size="sm" c="dimmed">{terciario}</Text>}
            </Stack>
          </Box>
        )}

        {valor != null && (
          <Text fw={700} size="md" c={colorValor} style={{ whiteSpace: 'nowrap' }}>
            {valor}
          </Text>
        )}

        {fin && (
          <Group gap="xs" wrap="nowrap" style={{ flexShrink: 0 }}>
            {fin}
          </Group>
        )}

        {derecha && (
          <Box style={{ flexShrink: 0 }} onClick={(e) => e.stopPropagation()}>
            {derecha}
          </Box>
        )}
      </Group>
    </Paper>
  );
}

export default ItemLista;
