import { mensajeDeError } from '../errores';
import { LIENZO } from '../theme';
import { useState } from 'react';
import type { CSSProperties } from 'react';
import {
  Alert,
  Anchor,
  Box,
  Button,
  Collapse,
  Divider,
  Flex,
  Group,
  Paper,
  PasswordInput,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
  Title,
  UnstyledButton,
} from '@mantine/core';
import {
  IconAlertCircle,
  IconArrowLeft,
  IconBrandInstagram,
  IconChevronDown,
  IconLock,
  IconMail,
  IconMailOpened,
  IconUsersGroup,
} from '@tabler/icons-react';
import LogoCabalData from '../components/LogoCabalData';
import { NAV_ACENTO } from '../navegacion';
import { INSTAGRAM_URL, INSTAGRAM_USUARIO } from '../pago';
import { PASSWORD_MIN, esquemaCredenciales, sinError, validar } from '../validaciones';
import type { ErroresCampo } from '../validaciones';
import classes from './login.module.css';

/**
 * La landing (public/inicio/). Es un <a> común y no navegación de React: la
 * landing no es parte de la app. En localhost la ruta la resuelve el plugin
 * de vite.config.ts.
 */
const URL_LANDING = '/inicio/';

/**
 * La MISMA foto de la portada de la landing (Lucas Vidart, licencia Unsplash:
 * ver el comentario del <head> de public/inicio/index.html). Quien toca
 * "Ingresar" pasa de una pantalla a la otra sin sentir que cambió de sitio.
 * Es decoración: si no carga, el panel queda en petróleo y no falta nada.
 */
const FOTO = 'https://images.unsplash.com/photo-1613902717487-6b064c6525c4?auto=format&fit=crop&q=70';

type Modo = 'login' | 'registro';

/**
 * Después de mandar un mail, la tarjeta cambia a "Revisá tu correo" en vez de
 * avisarlo con un toast: el toast se iba a los pocos segundos y quedaba el
 * formulario lleno, sin decir qué había que hacer ahora ni a qué casilla.
 */
type MailEnviado = { motivo: 'confirmar' | 'recuperar'; email: string };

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
  const [modo, setModo] = useState<Modo>(() =>
    new URLSearchParams(window.location.search).has('registro') ? 'registro' : 'login');
  const [loading, setLoading] = useState(false);
  const [errores, setErrores] = useState<ErroresCampo>({});
  // El rechazo del servidor (contraseña incorrecta, sin señal…) va ADENTRO de
  // la tarjeta, al lado del botón que se acaba de tocar, y no en un toast en la
  // otra punta de la pantalla que se va solo.
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [enviado, setEnviado] = useState<MailEnviado | null>(null);
  const [ayudaCodigo, setAyudaCodigo] = useState(false);

  const cambiarModo = (nuevo: Modo) => {
    setModo(nuevo);
    // El error de una contraseña corta no aplica al otro modo, y dejarlo
    // puesto hace pensar que el formulario está trabado.
    setErrores({});
    setErrorGeneral(null);
    // La dirección acompaña al modo: con un F5 en el registro se volvía al
    // login (o al revés). Se REEMPLAZA: atrás no tiene que ir y venir entre
    // los dos. Siempre con parámetro, que es lo que el salto de index.html
    // necesita para no mandar a la landing.
    window.history.replaceState(null, '', nuevo === 'registro' ? '/?registro' : '/?ingresar');
  };

  const handleSubmit = async () => {
    // Antes con el campo vacío el botón no hacía nada y no explicaba por qué.
    const resultado = validar(esquemaCredenciales, { email, password });
    if (!resultado.ok) {
      setErrores(resultado.errores);
      return;
    }

    setErrores({});
    setErrorGeneral(null);
    setLoading(true);
    const { error } = modo === 'login'
      ? await signIn(email, password)
      : await signUp(email, password);
    setLoading(false);

    if (error) {
      setErrorGeneral(mensajeDeError(error));
      return;
    }

    // Si el proyecto no pidiera confirmar el email, signUp ya deja la sesión
    // abierta y esta pantalla se desmonta antes de que esto se vea.
    if (modo === 'registro') {
      setEnviado({ motivo: 'confirmar', email: email.trim() });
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

    setErrorGeneral(null);
    setLoading(true);
    const { error } = await enviarResetPassword(email);
    setLoading(false);

    if (error) {
      setErrorGeneral(mensajeDeError(error));
      return;
    }
    setEnviado({ motivo: 'recuperar', email: email.trim() });
  };

  // Ir a iniciar sesión: el email queda escrito, la contraseña se vuelve a
  // tipear (el gestor del navegador la ofrece igual).
  const volverDelMail = () => {
    setEnviado(null);
    setPassword('');
    cambiarModo('login');
  };

  // "Me equivoqué de email": vuelve al MISMO formulario que mandó el mail, con
  // todo escrito, para corregir sólo la dirección.
  const corregirEmail = () => setEnviado(null);

  return (
    // 100dvh y no 100vh: en el celular, vh cuenta la barra de direcciones que
    // después se esconde, y el panel quedaba cortado al cargar.
    <Flex mih="100dvh" direction={{ base: 'column', sm: 'row' }}>
      {/*
        Panel de marca. Al costado en desktop, banda compacta arriba en mobile.
        Ya NO explica qué hace CabalData: eso lo cuenta la landing, y la lista
        de cuatro funciones que había acá era una segunda versión, más corta,
        de lo mismo. Queda la marca y la frase de la portada.
      */}
      <Box
        className={classes.panel}
        style={{ '--filo': NAV_ACENTO } as CSSProperties}
      >
        <img
          className={classes.foto}
          src={`${FOTO}&w=1600`}
          srcSet={`${FOTO}&w=800 800w, ${FOTO}&w=1600 1600w`}
          sizes="(min-width: 48em) 50vw, 100vw"
          alt=""
          aria-hidden
        />

        {/* Volver a la landing: quien llegó desde "Ingresar" o "Probar gratis"
            tiene que poder volver sin el botón de atrás del navegador (que en
            la app instalada no existe). Arriba a la izquierda, chico y en
            blanco al 82%: es una salida, no compite con el formulario. */}
        <Anchor href={URL_LANDING} className={classes.volver}>
          <IconArrowLeft size={18} stroke={2} aria-hidden />
          Volver a la página de CabalData
        </Anchor>

        {/* Instagram, con el logo en blanco y el usuario escrito al lado en
            escritorio. Abajo a la izquierda en escritorio, arriba a la derecha en
            el celular, en el renglón de "Volver". Pestaña nueva: quien lo
            toca no tiene que perder el login. */}
        <Anchor
          href={INSTAGRAM_URL}
          target="_blank"
          rel="noopener noreferrer"
          className={classes.redes}
          aria-label={`CabalData en Instagram, @${INSTAGRAM_USUARIO} (se abre en otra pestaña)`}
        >
          <IconBrandInstagram size={22} stroke={1.6} aria-hidden />
          {/* En el celular va sólo el logo: con el usuario al lado se pisaba
              con "Volver a la página de CabalData" en el mismo renglón. El
              nombre igual lo dice el aria-label. */}
          <span className={classes.redesTexto}>@{INSTAGRAM_USUARIO}</span>
        </Anchor>

        <Stack className={classes.marca} gap="sm" align="center">
          <Box className={classes.logo}>
            <LogoCabalData size={148} sobreOscuro />
          </Box>

          <Title order={1} c="white" ta="center" fz={{ base: '2.25rem', sm: '3.5rem' }} lh={1.05}>
            CabalData
          </Title>

          {/* La frase de la portada de la landing, con la misma segunda mitad
              en suela: una sola voz entre las dos pantallas. */}
          <Text c="white" fw={600} ta="center" fz={{ base: '1.05rem', sm: '1.4rem' }} lh={1.3}>
            Cada caballo,{' '}
            <Box component="span" c="suela.4">con toda su historia.</Box>
          </Text>
        </Stack>
      </Box>

      {/* Lado del formulario: lienzo gris con la tarjeta blanca encima, la
          misma regla que usa el resto de la app. Blanco liso dejaba el
          formulario flotando sin nada contra qué recortarse. */}
      <Flex flex={1} direction="column" align="center" justify="center" bg={LIENZO} p={{ base: 'md', sm: 'xl' }} gap="lg">
        <Paper withBorder shadow="sm" radius="md" p={{ base: 'lg', sm: '2rem' }} w="100%" maw={440}>
          {enviado ? (
            <MailMandado enviado={enviado} onVolver={volverDelMail} onCorregir={corregirEmail} />
          ) : (
            /*
              Un <form> de verdad y no un Stack con un onClick: así Enter manda
              desde cualquiera de los dos campos y los gestores de contraseñas
              del navegador reconocen la pantalla.
            */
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
                      : 'Con un email y una contraseña. Lo demás te lo pedimos adentro.'}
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
                    setErrorGeneral(null);
                  }}
                  error={errores.email}
                />

                {/* Placeholder con PALABRAS y nunca con puntos: los "••••••••" de
                    antes se leían como una contraseña ya escrita. En el
                    registro, la regla se dice ANTES de equivocarse. */}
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
                    setErrorGeneral(null);
                  }}
                  error={errores.password}
                />

                {/* Sólo al iniciar sesión: en el registro todavía no hay ninguna
                    contraseña que recuperar. `component="button"` para que se
                    pueda llegar con el teclado. */}
                {modo === 'login' && (
                  <Anchor component="button" type="button" onClick={handleOlvide} style={{ alignSelf: 'flex-end' }}>
                    ¿Olvidaste tu contraseña?
                  </Anchor>
                )}

                {errorGeneral && (
                  <Alert color="red" variant="light" icon={<IconAlertCircle size={22} />} role="alert">
                    <Text size="md">{errorGeneral}</Text>
                  </Alert>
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
                    onClick={() => cambiarModo(modo === 'login' ? 'registro' : 'login')}
                  >
                    {modo === 'login' ? 'Crear una cuenta' : 'Volver a iniciar sesión'}
                  </Button>
                </Stack>
              </Stack>
            </form>
          )}
        </Paper>

        {/*
          Quien llega con un código del campo por WhatsApp (migración 023) no
          sabe si tiene que "iniciar sesión" o "crear cuenta", y el código no
          se pone en ninguna de las dos: se pone ADENTRO. El mensaje que le
          mandaron ya lo dice, pero acá es donde se queda parado.
        */}
        {!enviado && (
          // Sólo la pregunta a la vista: la explicación entera abajo de la
          // tarjeta era mucho texto para algo que le sirve a uno de cada
          // tantos. Quien tiene el código la toca; el resto ni la lee.
          <Stack gap={6} maw={440} w="100%" px={4}>
            <UnstyledButton
              onClick={() => setAyudaCodigo((v) => !v)}
              aria-expanded={ayudaCodigo}
              aria-controls="ayuda-codigo"
              mih={44}
            >
              <Group gap="sm" wrap="nowrap">
                <ThemeIcon size={36} radius="md" variant="light" color="petroleo" aria-hidden>
                  <IconUsersGroup size={20} stroke={1.6} />
                </ThemeIcon>
                <Text size="sm" fw={700} c="petroleo.7" style={{ flex: 1 }}>
                  ¿Te mandaron un código del campo?
                </Text>
                <IconChevronDown
                  size={18}
                  stroke={2}
                  color="var(--mantine-color-petroleo-7)"
                  aria-hidden
                  style={{ transform: ayudaCodigo ? 'rotate(180deg)' : undefined, transition: 'transform 150ms' }}
                />
              </Group>
            </UnstyledButton>
            <Collapse in={ayudaCodigo}>
              <Text id="ayuda-codigo" size="sm" c="gray.7" lh={1.45} pl={48}>
                Creá tu cuenta (o entrá con la tuya) y el código lo ponés adentro.
              </Text>
            </Collapse>
          </Stack>
        )}
      </Flex>
    </Flex>
  );
}

/**
 * "Revisá tu correo", después de crear la cuenta o de pedir otra contraseña.
 * Dice a QUÉ casilla se mandó —un email mal tipeado se descubre acá y no
 * esperando un mail que nunca llega— y que se mire el spam, que es donde
 * terminan los mails nuevos de Supabase la primera vez.
 */
function MailMandado({ enviado, onVolver, onCorregir }: {
  enviado: MailEnviado;
  onVolver: () => void;
  onCorregir: () => void;
}) {
  const confirmar = enviado.motivo === 'confirmar';
  return (
    <Stack gap="md" align="center" ta="center">
      <ThemeIcon size={64} radius="xl" variant="light" color="verde" aria-hidden>
        <IconMailOpened size={34} stroke={1.6} />
      </ThemeIcon>
      <Title order={2} fz="1.6rem">Revisá tu correo</Title>
      <Text>
        Te mandamos un mail a{' '}
        <Text span fw={700} style={{ overflowWrap: 'anywhere' }}>{enviado.email}</Text>{' '}
        {confirmar
          ? 'con un link para confirmar la cuenta. Después de tocarlo, ya podés iniciar sesión.'
          : 'con un link para elegir una contraseña nueva.'}
      </Text>
      <Text c="dimmed" size="sm">
        Si en unos minutos no llegó, buscalo en la carpeta de spam o correo no deseado.
      </Text>
      <Button size="lg" fullWidth onClick={onVolver}>
        {confirmar ? 'Ir a iniciar sesión' : 'Volver a iniciar sesión'}
      </Button>
      {/* El caso más común de "no me llegó nada" es un email mal escrito. */}
      <Anchor component="button" type="button" onClick={onCorregir} mih={44}>
        Me equivoqué de email
      </Anchor>
    </Stack>
  );
}

export default LoginView;
