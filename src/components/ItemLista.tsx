import { Box, Group, Paper, Stack, Text } from '@mantine/core';
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react';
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
  children, plana, compacta, reparteAlto,
}: {
  children: ReactNode;
  plana?: boolean;
  /**
   * Filas casi pegadas (4px) para las listas que se leen como una PLANILLA:
   * renglones todos iguales que se recorren de arriba abajo buscando un dato,
   * no bloques que haya que separar de a uno. Con los 10px de siempre, en la
   * hacienda entraban seis animales antes de tener que scrollear.
   *
   * No es `plana`: cada fila conserva su borde y su tarjeta —lo que la hace
   * clickeable de punta a punta—, sólo se achica el aire entre una y otra.
   */
  compacta?: boolean;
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
    <Stack gap={plana ? 0 : compacta ? 4 : 10} className={clases || undefined}>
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
  /** Color semántico del valor (ej. 'verde.7' / 'red.6'). */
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
  /**
   * Modo TARJETA: los mismos datos, pero repartidos en las cuatro esquinas en
   * vez de en un renglón.
   *
   *     primario ................ fin  derecha
   *     secundario
   *     badges .................... terciario
   *
   * Es para el celular. Un renglón con cinco columnas necesita ancho, y en
   * 360px cada una queda en 60px: los datos se cortan y la fila deja de
   * servir justo donde más se la usa —parado en el campo, con una mano—.
   * Repartidos en dos alturas entran enteros y el toque es más grande.
   *
   * Usa los MISMOS slots que el modo fila a propósito: si fueran otros, cada
   * vista tendría que armar dos veces los mismos datos y se irían separando.
   */
  enTarjeta?: boolean;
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
  enTarjeta,
}: Props) {
  const clickeable = onClick !== undefined;

  const nombre = (
    <Text
      fw={700}
      // Más cuerpo en la tarjeta: es lo primero que se busca cuando la
      // pantalla se mira de lejos, con el teléfono en una mano.
      size={enTarjeta ? 'lg' : 'md'}
      c={tachado ? 'dimmed' : undefined}
      td={tachado ? 'line-through' : undefined}
      truncate={enLinea}
    >
      {primario}
    </Text>
  );

  const comun = {
    withBorder: !plano,
    radius: plano ? 0 : ('md' as const),
    bg: plano ? 'transparent' : undefined,
    onClick,
    role: clickeable ? 'button' : undefined,
    tabIndex: clickeable ? 0 : undefined,
    onKeyDown: clickeable
      ? (e: ReactKeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); }
      }
      : undefined,
  };

  if (enTarjeta) {
    return (
      <Paper
        {...comun}
        // Padding ANCHO chico y ALTO generoso, que no es lo mismo. A los
        // costados 12px en vez de 16: en 360px de pantalla cada píxel de más
        // se lo saca al microchip. Arriba y abajo, en cambio, conviene que
        // sobre: es lo que le da cuerpo a la tarjeta y separa un animal del
        // siguiente cuando se scrollea rápido con el pulgar.
        px="sm"
        py="md"
        style={{ minHeight: 112, cursor: clickeable ? 'pointer' : undefined }}
      >
        {/* Dos columnas. A la IZQUIERDA la identidad, apilada de arriba abajo
            en orden de importancia: nombre, microchip, estados. Se lee de
            corrido sin saltar de un lado al otro de la tarjeta, que es lo que
            pasaba con el microchip abajo y los estados centrados.

            A la DERECHA lo que ubica al animal: el tipo y la estrella arriba,
            el potrero abajo. `align="stretch"` + `justify="space-between"` es
            lo que empuja el potrero al pie sin importar cuánto crezca la
            columna de la izquierda. */}
        <Group wrap="nowrap" align="stretch" gap="sm">
          {/* Mismo slot que en el modo fila, para que una vista que ya pone algo
              a la izquierda —un checkbox de selección— no tenga que armar la
              tarjeta por su cuenta. Va centrado y no arriba: la tarjeta mide
              112px y un control pegado al borde superior se lee como que
              pertenece sólo al nombre, no a todo el animal. */}
          {izquierda && (
            <Box
              style={{ flexShrink: 0, alignSelf: 'center' }}
              onClick={(e) => e.stopPropagation()}
            >
              {izquierda}
            </Box>
          )}

          <Stack gap={6} style={{ flex: 1, minWidth: 0 }}>
            {nombre}
            {secundario && (
              <Text component="div" size="sm" c="dimmed">{secundario}</Text>
            )}
            {badges && <Group gap="xs" wrap="wrap">{badges}</Group>}
          </Stack>

          <Stack
            gap="xs"
            align="flex-end"
            justify="space-between"
            style={{ flexShrink: 0 }}
          >
            {/* El dato primero y la acción al borde, que es donde el pulgar la
                encuentra sin tapar el resto de la tarjeta. */}
            <Group gap="xs" wrap="nowrap">
              {fin}
              {derecha && (
                <Box onClick={(e) => e.stopPropagation()}>{derecha}</Box>
              )}
            </Group>
            {terciario}
          </Stack>
        </Group>
      </Paper>
    );
  }

  return (
    <Paper
      {...comun}
      px={plano ? 0 : 'md'}
      py="sm"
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
