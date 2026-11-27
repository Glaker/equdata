import { mensajeDeError } from '../errores';
import { LIENZO } from '../theme';
import { useState } from 'react';
import type { CSSProperties } from 'react';
import {
  Anchor,
  Box,
  Button,
  Flex,
  Paper,
  PasswordInput,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import LogoCabalData from '../components/LogoCabalData';
import { NAV_ACENTO, NAV_COLOR_INACTIVO } from '../navegacion';
import { esquemaCredenciales, sinError, validar } from '../validaciones';
import type { ErroresCampo } from '../validaciones';
import classes from './login.module.css';

interface Props {
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string) => Promise<{ error: Error | null }>;
  enviarResetPassword: (email: string) => Promise<{ error: Error | null }>;
}

function LoginView({ signIn, signUp, enviarResetPassword }: Props) {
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
      notifications.show({ title: 'Error', message: mensajeDeError(error), color: 'red' });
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

  /**
   * Manda el mail de recuperación al email que ya está escrito arriba.
   *
   * No abre un modal con otro campo de email: el que se olvidó la contraseña
   * ya tipeó su dirección para intentar entrar, y pedírsela de nuevo en otra
   * pantalla es un paso que no aporta nada.
   */
  const handleOlvide = async () => {
    const soloEmail = validar(esquemaCredenciales.pick({ email: true }), { email });
    if (!soloEmail.ok) {
      setErrores(soloEmail.errores);
      return;
    }

    setLoading(true);
    const { error } = await enviarResetPassword(email);
    setLoading(false);

    if (error) {
      notifications.show({ title: 'Error', message: mensajeDeError(error), color: 'red' });
      return;
    }
    notifications.show({
      title: 'Revisá tu correo',
      message: `Te mandamos un mail a ${email} con un link para elegir una contraseña nueva.`,
      color: 'verde',
    });
  };

  return (
    // 100dvh y no 100vh: en el celular, vh cuenta la barra de direcciones que
    // después se esconde, y el panel quedaba cortado al cargar.
    <Flex mih="100dvh" direction={{ base: 'column', sm: 'row' }}>
      {/*
        Panel de marca. Al costado en desktop, banda compacta arriba en mobile.
        Es el único lugar de toda la app donde se le puede explicar a alguien
        que llega por primera vez qué es CabalData — adentro ya se asume que sabe.
      */}
      <Stack
        className={classes.panel}
        style={{ '--filo': NAV_ACENTO } as CSSProperties}
        bg="petroleo.8"
        px={{ base: 'lg', sm: 'xl' }}
        py={{ base: 'xl', sm: '2.5rem' }}
        gap="sm"
        align="center"
        justify="center"
      >
        <Box className={classes.logo}>
          <LogoCabalData size={168} sobreOscuro />
        </Box>

        <Title
          order={1}
          c="white"
          ta="center"
          fz={{ base: '2.5rem', sm: '3.75rem' }}
          lh={1.05}
        >
          CabalData
        </Title>

        {/* Debajo de la marca y más chica: acompaña, no compite. */}
        <Text
          c="white"
          fw={500}
          ta="center"
          fz={{ base: '1rem', sm: '1.25rem' }}
          lh={1.35}
          maw={420}
        >
          Todo el campo, en el bolsillo.
        </Text>

        {/*
          Sobre petróleo nunca `dimmed`: el mínimo es blanco al 82%, que es la
          misma constante que usa el texto inactivo del navbar.
          Se oculta en mobile para que la banda no empuje el formulario fuera
          de pantalla — ahí la frase de arriba ya dice de qué se trata.
        */}
        {/* maw ancho a propósito: con 330px esta línea se partía en tres
            renglones cortos y quedaba como una columnita perdida en el medio
            del panel. A 480 entra en dos, y acompaña al ancho del cuadrante. */}
        <Text
          visibleFrom="sm"
          size="md"
          ta="center"
          mt="xs"
          maw={480}
          style={{ color: NAV_COLOR_INACTIVO }}
        >
          Hacienda, sanidad, agenda y caja de tu establecimiento, en un solo lugar.
        </Text>
      </Stack>

      {/* Lado del formulario: lienzo gris con la tarjeta blanca encima, la
          misma regla que usa el resto de la app. Blanco liso dejaba el
          formulario flotando sin nada contra qué recortarse. */}
      <Flex flex={1} align="center" justify="center" bg={LIENZO} p="xl">
        <Paper withBorder radius="md" p="xl" w="100%" maw={420}>
          <Stack gap="sm">
            <Title order={2} fz="1.5rem">
              {modo === 'login' ? 'Iniciar sesión' : 'Crear una cuenta'}
            </Title>

            <TextInput
              mt="xs"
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

            {/* Sólo al iniciar sesión: en el registro todavía no hay ninguna
                contraseña que recuperar. */}
            {modo === 'login' && (
              <Anchor size="sm" ta="right" onClick={handleOlvide}>
                ¿Olvidaste tu contraseña?
              </Anchor>
            )}

            <Button fullWidth mt="xs" loading={loading} onClick={handleSubmit}>
              {modo === 'login' ? 'Iniciar sesión' : 'Registrarse'}
            </Button>

            <Text ta="center" size="sm" c="dimmed">
              {modo === 'login' ? '¿Sin cuenta? ' : '¿Ya tenés cuenta? '}
              <Anchor
                size="sm"
                onClick={() => {
                  setModo(modo === 'login' ? 'registro' : 'login');
                  // El error de una contraseña corta no aplica al otro modo, y
                  // dejarlo puesto hace pensar que el formulario está trabado.
                  setErrores({});
                }}
              >
                {modo === 'login' ? 'Registrarse' : 'Iniciar sesión'}
              </Anchor>
            </Text>
          </Stack>
        </Paper>
      </Flex>
    </Flex>
  );
}

export default LoginView;
