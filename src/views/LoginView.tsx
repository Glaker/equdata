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

interface Props {
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string) => Promise<{ error: Error | null }>;
}

function LoginView({ signIn, signUp }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [modo, setModo] = useState<'login' | 'registro'>('login');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!email || !password) return;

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
            onChange={(e) => setEmail(e.currentTarget.value)}
          />

          <PasswordInput
            label="Contraseña"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.currentTarget.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') handleSubmit(); }}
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
