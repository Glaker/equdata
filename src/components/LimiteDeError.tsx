import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { Button, Code, Flex, Paper, Stack, Text, Title } from '@mantine/core';
import { IconAlertTriangle, IconRefresh } from '@tabler/icons-react';

interface Props {
  children: ReactNode;
}

interface Estado {
  error: Error | null;
}

/**
 * Red de contención de la app.
 *
 * Sin esto, cualquier error de render deja la pantalla **completamente en
 * blanco**: React desmonta todo el árbol y no queda ni un texto. Para este
 * perfil de usuario ese es el peor final posible — no distingue "la app se
 * rompió" de "no hay internet" ni de "hice algo mal", así que no puede ni
 * contar qué pasó cuando llama.
 *
 * Con el límite puesto, el peor caso deja una pantalla que dice que se rompió,
 * ofrece recargar y **muestra el mensaje del error**. Ese mensaje es lo que
 * convierte un "se puso todo blanco" en algo que se puede arreglar.
 *
 * Es un componente de clase porque los límites de error no tienen equivalente
 * en hooks: `getDerivedStateFromError` sólo existe en clases.
 */
class LimiteDeError extends Component<Props, Estado> {
  state: Estado = { error: null };

  static getDerivedStateFromError(error: Error): Estado {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // A la consola además de a la pantalla: el stack de componentes es lo que
    // dice en qué vista pasó, y no tiene sentido mostrárselo al usuario.
    console.error('[CabalData] Se cayó una vista:', error, info.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <Flex mih="100dvh" align="center" justify="center" bg="gray.0" p="md">
        <Paper withBorder radius="md" p="xl" w="100%" maw={520}>
          <Stack gap="sm">
            <IconAlertTriangle size={40} stroke={1.6} color="var(--mantine-color-orange-6)" />

            <Title order={3}>Se rompió algo de la pantalla</Title>

            <Text c="dimmed">
              No se perdió nada de lo que tenés cargado. Probá recargar; si vuelve
              a pasar, mandá esta línea al soporte:
            </Text>

            {/* El mensaje crudo, tal cual. Es feo, pero es lo único que
                permite arreglar el problema en vez de adivinarlo. */}
            <Code block style={{ whiteSpace: 'pre-wrap' }}>
              {error.message || String(error)}
            </Code>

            <Button
              leftSection={<IconRefresh size={18} />}
              onClick={() => window.location.reload()}
              mt="xs"
              style={{ alignSelf: 'flex-start' }}
            >
              Recargar la app
            </Button>
          </Stack>
        </Paper>
      </Flex>
    );
  }
}

export default LimiteDeError;
