import { useState } from 'react';
import {
  Anchor,
  Box,
  Button,
  Center,
  Paper,
  PasswordInput,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconHorse } from '@tabler/icons-react';
import { esquemaCredenciales, sinError, validar } from '../validaciones';
import type { ErroresCampo } from '../validaciones';

interface Props {
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string) => Promise<{ error: Error | null }>;
}

function LoginView({ signIn, signUp }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [modo, setModo] = useState<'login' | 'registro'>('login');
  const [loading, setLoading] = useState(false);
  const [errores, setErrores] = useState<ErroresCampo>({});

  const handleSubmit = async () => {
    // Antes con el campo vacío el botón no hacía nada y no explicaba por qué.
    const resultado = validar(esquemaCredenciales, { email, password });
    if (!resultado.ok) {
      setErrores(resultado.errores);
      return;
    }

    setErrores({});
    setLoading(true);
    const { error } = modo === 'login'
      ? await signIn(email, password)
      : await signUp(email, password);
    setLoading(false);

    if (error) {
      notifications.show({ title: 'Error', message: error.message, color: 'red' });
      return;
    }

    if (modo === 'registro') {
      notifications.show({
        title: 'Cuenta creada',
        message: 'Revisá tu email para confirmar la cuenta antes de iniciar sesión.',
        color: 'verde',
      });
    }
  };

  return (
    <Center h="100vh">
      <Paper withBorder p="xl" radius="md" w={360}>
        <Stack gap="sm">
          <Box
            w={40}
            h={40}
            bg="marino.6"
            style={{
              borderRadius: 9,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <IconHorse size={22} color="white" stroke={1.5} />
          </Box>

          <Title order={2} c="marino.6">EquData</Title>
          <Text c="dimmed" size="sm">Gestión veterinaria equina</Text>

          <TextInput
            mt="md"
            label="Email"
            placeholder="nombre@ejemplo.com"
            value={email}
            onChange={(e) => {
              setEmail(e.currentTarget.value);
              setErrores((prev) => sinError(prev, 'email'));
            }}
            error={errores.email}
          />

          <PasswordInput
            label="Contraseña"
            placeholder="••••••••"
            value={password}
            onChange={(e) => {
              setPassword(e.currentTarget.value);
              setErrores((prev) => sinError(prev, 'password'));
            }}
            onKeyDown={(e) => { if (e.key === 'Enter') handleSubmit(); }}
            error={errores.password}
          />

          <Button fullWidth mt="xs" loading={loading} onClick={handleSubmit}>
            {modo === 'login' ? 'Iniciar sesión' : 'Registrarse'}
          </Button>

          <Text ta="center" size="sm" c="dimmed">
            {modo === 'login' ? '¿Sin cuenta? ' : '¿Ya tenés cuenta? '}
            <Anchor
              size="sm"
              onClick={() => setModo(modo === 'login' ? 'registro' : 'login')}
            >
              {modo === 'login' ? 'Registrarse' : 'Iniciar sesión'}
            </Anchor>
          </Text>
        </Stack>
      </Paper>
    </Center>
  );
}

export default LoginView;
