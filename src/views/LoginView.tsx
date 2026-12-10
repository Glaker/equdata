import { mensajeDeError } from '../errores';
import { LIENZO } from '../theme';
import { useState } from 'react';
import type { CSSProperties } from 'react';
import {
  Anchor,
  Box,
  Button,
  Divider,
  Flex,
  Group,
  Paper,
  PasswordInput,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
  Title,
} from '@mantine/core';
import {
  IconArrowLeft,
  IconCalendarEvent,
  IconCash,
  IconHorse,
  IconLock,
  IconMail,
  IconStethoscope,
} from '@tabler/icons-react';
import { notifications } from '@mantine/notifications';
import LogoCabalData from '../components/LogoCabalData';
import { NAV_ACENTO, NAV_COLOR_INACTIVO } from '../navegacion';
import { PASSWORD_MIN, esquemaCredenciales, sinError, validar } from '../validaciones';
import type { ErroresCampo } from '../validaciones';
import classes from './login.module.css';

/**
 * Lo que hace CabalData, en cuatro renglones. Es el único lugar de la app
 * donde se le explica a alguien que llega por primera vez: una frase suelta
 * ("hacienda, sanidad, agenda y caja…") se lee de corrido y no queda nada;
 * con el ícono y una línea de qué resuelve cada una, se recorre de un vistazo.
 */
const QUE_HACE = [
  { icono: IconHorse, titulo: 'Hacienda', texto: 'Cada animal con su ficha, su genealogía y su potrero.' },
  { icono: IconStethoscope, titulo: 'Sanidad', texto: 'Vacunas, tactos y tratamientos, y lo que se está venciendo.' },
  { icono: IconCalendarEvent, titulo: 'Agenda', texto: 'Lo que hay que hacer, con aviso antes de que se pase.' },
  { icono: IconCash, titulo: 'Caja', texto: 'Ingresos y gastos del campo, con informe para mandar.' },
];

/**
 * La landing (public/inicio/). En localhost va con el index.html explícito: el
 * dev server de Vite no resuelve /inicio/ (mismo criterio que el salto de
 * index.html). Es un <a> común y no navegación de React: la landing no es
 * parte de la app.
 */
const URL_LANDING = /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname)
  ? '/inicio/index.html'
  : '/inicio/';

interface Props {
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string) => Promise<{ error: Error | null }>;
  enviarResetPassword: (email: string) => Promise<{ error: Error | null }>;
}

function LoginView({ signIn, signUp, enviarResetPassword }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // "Probar gratis" de la landing (public/inicio/) llega con ?registro: arranca
  // en el registro y no obliga a buscar el botón de crear cuenta.
  const [modo, setModo] = useState<'login' | 'registro'>(() =>
    new URLSearchParams(window.location.search).has('registro') ? 'registro' : 'login');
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
        px={{ base: 'lg', sm: 'xl' }}
        py={{ base: 'xl', sm: '2.5rem' }}
        gap="sm"
        align="center"
        justify="center"
      >
        {/* Volver a la landing: quien llegó desde "Ingresar" o "Probar gratis"
            tiene que poder volver sin el botón de atrás del navegador (que en
            la app instalada no existe). Arriba a la izquierda, chico y en
            blanco al 82%: es una salida, no compite con el formulario. */}
        <Anchor href={URL_LANDING} className={classes.volver}>
          <IconArrowLeft size={18} stroke={2} aria-hidden />
          Volver a la página de CabalData
        </Anchor>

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
          Sobre petróleo nunca `dimmed`: el texto secundario va en blanco al
          82%, la misma constante que el texto inactivo del navbar. Se oculta
          en el celular para que la banda no empuje el formulario fuera de
          pantalla — ahí la frase de arriba ya dice de qué se trata.
        */}
        <SimpleGrid
          visibleFrom="sm"
          cols={{ sm: 1, lg: 2 }}
          spacing="lg"
          verticalSpacing="lg"
          mt="2.5rem"
          maw={620}
          w="100%"
        >
          {QUE_HACE.map(({ icono: Icono, titulo, texto }) => (
            <Group key={titulo} gap="md" wrap="nowrap" align="flex-start">
              {/* Medallón traslúcido y no lleno: sobre el panel, uno lleno de
                  color competía con la marca de arriba. */}
              <ThemeIcon
                size={44}
                radius="md"
                variant="transparent"
                className={classes.medallon}
                aria-hidden
              >
                <Icono size={24} stroke={1.6} color="white" />
              </ThemeIcon>
              <Box>
                <Text c="white" fw={700} size="md">{titulo}</Text>
                <Text size="sm" lh={1.45} style={{ color: NAV_COLOR_INACTIVO }}>{texto}</Text>
              </Box>
            </Group>
          ))}
        </SimpleGrid>
      </Stack>

      {/* Lado del formulario: lienzo gris con la tarjeta blanca encima, la
          misma regla que usa el resto de la app. Blanco liso dejaba el
          formulario flotando sin nada contra qué recortarse. */}
      <Flex flex={1} align="center" justify="center" bg={LIENZO} p="xl">
        <Paper withBorder shadow="sm" radius="md" p={{ base: 'lg', sm: '2rem' }} w="100%" maw={440}>
          {/*
            Un <form> de verdad y no un Stack con un onClick: así Enter manda
            desde cualquiera de los dos campos (antes sólo desde la contraseña)
            y los gestores de contraseñas del navegador reconocen la pantalla.
          */}
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void handleSubmit();
            }}
          >
            <Stack gap="md">
              <Box>
                <Title order={2} fz="1.75rem">
                  {modo === 'login' ? 'Iniciar sesión' : 'Crear una cuenta'}
                </Title>
                <Text c="dimmed" mt={4}>
                  {modo === 'login'
                    ? 'Entrá con el email y la contraseña de tu cuenta.'
                    : 'Con un email y una contraseña ya podés empezar a cargar tu campo.'}
                </Text>
              </Box>

              {/* `lg` (50px) y no el tamaño de adentro de la app: es la primera
                  pantalla, se usa también en el celular a campo, y un error de
                  tipeo acá deja a la persona afuera. */}
              <TextInput
                size="lg"
                type="email"
                autoComplete="email"
                label="Email"
                placeholder="nombre@ejemplo.com"
                leftSection={<IconMail size={20} stroke={1.6} />}
                value={email}
                onChange={(e) => {
                  setEmail(e.currentTarget.value);
                  setErrores((prev) => sinError(prev, 'email'));
                }}
                error={errores.email}
              />

              {/* Placeholder con PALABRAS y nunca con puntos: los "••••••••" de
                  antes se leían como una contraseña ya escrita, y alguien la
                  daba por cargada. Vacío del todo, en cambio, el campo parecía
                  roto al lado del email. En el registro, la regla se dice
                  ANTES de equivocarse. */}
              <PasswordInput
                size="lg"
                autoComplete={modo === 'login' ? 'current-password' : 'new-password'}
                label="Contraseña"
                placeholder={modo === 'login' ? 'Tu contraseña' : 'Elegí una contraseña'}
                description={modo === 'registro' ? `Al menos ${PASSWORD_MIN} caracteres.` : undefined}
                inputWrapperOrder={['label', 'input', 'description', 'error']}
                leftSection={<IconLock size={20} stroke={1.6} />}
                value={password}
                onChange={(e) => {
                  setPassword(e.currentTarget.value);
                  setErrores((prev) => sinError(prev, 'password'));
                }}
                error={errores.password}
              />

              {/* Sólo al iniciar sesión: en el registro todavía no hay ninguna
                  contraseña que recuperar. `component="button"` para que se
                  pueda llegar con el teclado. */}
              {modo === 'login' && (
                <Anchor component="button" type="button" ta="right" onClick={handleOlvide} style={{ alignSelf: 'flex-end' }}>
                  ¿Olvidaste tu contraseña?
                </Anchor>
              )}

              <Button type="submit" size="lg" fullWidth loading={loading}>
                {modo === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}
              </Button>

              <Divider />

              {/* El cambio de modo es un botón con todas las letras y no un
                  link chiquito al pie: quien llega por primera vez tiene que
                  encontrar dónde registrarse sin buscarlo. */}
              <Stack gap={6} align="center">
                <Text c="dimmed" size="sm">
                  {modo === 'login' ? '¿Todavía no tenés cuenta?' : '¿Ya tenés cuenta?'}
                </Text>
                <Button
                  type="button"
                  variant="default"
                  fullWidth
                  onClick={() => {
                    setModo(modo === 'login' ? 'registro' : 'login');
                    // El error de una contraseña corta no aplica al otro modo, y
                    // dejarlo puesto hace pensar que el formulario está trabado.
                    setErrores({});
                  }}
                >
                  {modo === 'login' ? 'Crear una cuenta' : 'Volver a iniciar sesión'}
                </Button>
              </Stack>
            </Stack>
          </form>
        </Paper>
      </Flex>
    </Flex>
  );
}

export default LoginView;
