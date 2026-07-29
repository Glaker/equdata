import { Box, Group, Paper, Stack, Text } from '@mantine/core';
import type { ReactNode } from 'react';

/**
 * Contenedor de listas. Separación fija entre filas (10px) para que el ojo
 * las lea como bloques independientes y el dedo no toque la equivocada.
 */
export function Lista({ children }: { children: ReactNode }) {
  return <Stack gap={10}>{children}</Stack>;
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
  /** Valor final destacado (ej. monto). */
  valor?: ReactNode;
  /** Color semántico del valor (ej. 'verde.7' / 'red.7'). */
  colorValor?: string;
  /** Toda la fila es clickeable cuando se pasa. */
  onClick?: () => void;
  /** Ítem cumplido: se tacha y atenúa por color, nunca por opacidad. */
  tachado?: boolean;
}

/**
 * Fila de lista única de EquData. Reemplaza a las Table densas y a los Paper
 * ad-hoc: mismo alto de toque, misma jerarquía tipográfica en toda la app.
 */
function ItemLista({
  primario, secundario, terciario, badges,
  izquierda, derecha, valor, colorValor,
  onClick, tachado,
}: Props) {
  const clickeable = onClick !== undefined;

  return (
    <Paper
      withBorder
      radius="md"
      px="md"
      py="sm"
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

        <Box style={{ flex: 1, minWidth: 0 }}>
          <Group gap={8} wrap="wrap">
            <Text
              fw={700}
              size="md"
              c={tachado ? 'dimmed' : undefined}
              td={tachado ? 'line-through' : undefined}
            >
              {primario}
            </Text>
            {badges}
          </Group>
          {secundario && <Text size="sm" c="dimmed">{secundario}</Text>}
          {terciario && <Text size="sm" c="dimmed">{terciario}</Text>}
        </Box>

        {valor != null && (
          <Text fw={700} size="md" c={colorValor} style={{ whiteSpace: 'nowrap' }}>
            {valor}
          </Text>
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
