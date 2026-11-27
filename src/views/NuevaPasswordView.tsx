import { mensajeDeError } from '../errores';
import { LIENZO } from '../theme';
import { useState } from 'react';
import {
  Button,
  Flex,
  Paper,
  PasswordInput,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import LogoCabalData from '../components/LogoCabalData';
import { esquemaPasswordNueva, sinError, validar } from '../validaciones';
import type { ErroresCampo } from '../validaciones';

interface Props {
  /** A quién se le mandó el link. Confirma que es la cuenta correcta. */
  email: string | null | undefined;
  cambiarPassword: (password: string) => Promise<{ error: Error | null }>;
}

/**
 * Aterrizaje del link de recuperación de contraseña.
 *
 * Tapa toda la app a propósito: el link deja una sesión abierta igual que un
 * login normal, así que sin esta pantalla el usuario cae en el dashboard y
 * nunca llega a elegir la contraseña nueva —que es lo único que vino a hacer.
 */
function NuevaPasswordView({ email, cambiarPassword }: Props) {
  const [password, setPassword] = useState('');
  const [repetir, setRepetir] = useState('');
  const [errores, setErrores] = useState<ErroresCampo>({});
  const [loading, setLoading] = useState(false);

  const guardar = async () => {
    const r = validar(esquemaPasswordNueva, { password, repetir });
    if (!r.ok) {
      setErrores(r.errores);
      return;
    }

    setErrores({});
    setLoading(true);
    const { error } = await cambiarPassword(r.datos.password);
    setLoading(false);

    if (error) {
      notifications.show({ title: 'No se pudo cambiar', message: mensajeDeError(error), color: 'red' });
      return;
    }
    notifications.show({
      title: 'Listo',
      message: 'Tu contraseña quedó cambiada.',
      color: 'verde',
    });
  };

  return (
    <Flex mih="100dvh" align="center" justify="center" bg={LIENZO} p="md">
      <Paper withBorder radius="md" p="xl" w="100%" maw={420}>
        <Stack gap="sm" align="center">
          <LogoCabalData size={56} />
          <Title order={2} fz="1.5rem" ta="center">Elegí tu contraseña nueva</Title>
          {email && (
            <Text size="sm" c="dimmed" ta="center">
              Para la cuenta <b>{email}</b>.
            </Text>
          )}
        </Stack>

        <Stack gap="sm" mt="md">
          <PasswordInput
            label="Contraseña nueva"
            placeholder="••••••••"
            value={password}
            onChange={(e) => {
              setPassword(e.currentTarget.value);
              setErrores((prev) => sinError(prev, 'password'));
            }}
            error={errores.password}
          />
          <PasswordInput
            label="Repetir contraseña"
            placeholder="••••••••"
            value={repetir}
            onChange={(e) => {
              setRepetir(e.currentTarget.value);
              setErrores((prev) => sinError(prev, 'repetir'));
            }}
            onKeyDown={(e) => { if (e.key === 'Enter') void guardar(); }}
            error={errores.repetir}
          />

          <Button fullWidth mt="xs" loading={loading} onClick={guardar}>
            Guardar contraseña
          </Button>
        </Stack>
      </Paper>
    </Flex>
  );
}

export default NuevaPasswordView;
