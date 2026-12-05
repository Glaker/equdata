import EncabezadoVista from '../components/EncabezadoVista';
import ModalFormulario from '../components/ModalFormulario';
import { mensajeDeError } from '../errores';
import { useState } from 'react';
import type { ChangeEvent, ReactNode } from 'react';
import {
  Box,
  Button,
  Divider,
  Group,
  Paper,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconAt, IconKey, IconPencil } from '@tabler/icons-react';
import AvatarUsuario from '../components/AvatarUsuario';
import CampoTelefono from '../components/CampoTelefono';
import { nombreParaMostrar } from '../formato';
import { leerTelefonoGuardado, paisDelAparato } from '../telefono';
import type { TelefonoEntrada } from '../telefono';
import {
  esquemaEmailNuevo,
  esquemaPerfil,
  sinError,
  validar,
} from '../validaciones';
import type { ErroresCampo } from '../validaciones';
import type { PerfilUsuario } from '../types';

interface Props {
  email: string;
  perfil: PerfilUsuario;
  actualizarPerfil: (perfil: PerfilUsuario) => Promise<{ error: Error | null }>;
  cambiarEmail: (email: string) => Promise<{ error: Error | null }>;
  enviarResetPassword: (email: string) => Promise<{ error: Error | null }>;
}

/**
 * Bloque de aviso con fondo teñido. El color dice qué pasó: naranja = falta
 * que el usuario haga algo (confirmar un mail), verde = salió bien y no hay
 * nada que hacer. Sobre tinte el texto va en gray.7, nunca `dimmed`.
 */
function Aviso({ color, children }: { color: 'orange' | 'verde'; children: ReactNode }) {
  return (
    <Box
      bg={`${color}.0`}
      p="sm"
      style={{
        borderLeft: `4px solid var(--mantine-color-${color}-6)`,
        borderRadius: 4,
      }}
    >
      <Text size="sm" c="gray.7">{children}</Text>
    </Box>
  );
}

/** Una fila de "Acceso y seguridad": qué es, cuánto vale y qué se puede hacer. */
function FilaSeguridad({
  titulo, valor, ayuda, boton,
}: {
  titulo: string;
  valor: ReactNode;
  ayuda: string;
  boton: ReactNode;
}) {
  return (
    <Group justify="space-between" align="flex-start" wrap="wrap" gap="sm">
      <Stack gap={2} style={{ flex: 1, minWidth: 200 }}>
        <Text size="sm" c="dimmed">{titulo}</Text>
        <Text fw={600} style={{ wordBreak: 'break-word' }}>{valor}</Text>
        <Text size="sm" c="dimmed">{ayuda}</Text>
      </Stack>
      {boton}
    </Group>
  );
}

function MiCuentaView({
  email, perfil, actualizarPerfil, cambiarEmail, enviarResetPassword,
}: Props) {
  const [editando, { open: abrirEditar, close: cerrarEditar }] = useDisclosure(false);
  const [cambiandoEmail, { open: abrirEmail, close: cerrarEmail }] = useDisclosure(false);

  const [form, setForm] = useState({ nombre: '', apellido: '' });
  // País + número, no un texto: va aparte de `form` (`CampoTelefono`).
  const [telefono, setTelefono] = useState<TelefonoEntrada>(() => leerTelefonoGuardado(null, paisDelAparato()));
  const [emailNuevo, setEmailNuevo] = useState('');
  const [errores, setErrores] = useState<ErroresCampo>({});
  const [guardando, setGuardando] = useState(false);
  // Aparte del de los modales: el botón de contraseña vive en la página y
  // tiene que poder mostrar SU spinner sin encender el de los otros.
  const [enviandoMail, setEnviandoMail] = useState(false);

  // Lo que quedó pedido pero sin confirmar. Vive en la vista y no en la base
  // porque es el estado de un mail que ya salió: si el usuario recarga, el
  // aviso se pierde y el mail sigue estando en su casilla igual.
  const [emailPendiente, setEmailPendiente] = useState<string | null>(null);
  const [mailPasswordEnviado, setMailPasswordEnviado] = useState(false);

  const nombre = nombreParaMostrar(perfil, email);
  const cargoNombre = perfil.nombre !== null;

  /**
   * onChange de los campos del perfil.
   *
   * El valor se lee ANTES de llamar a `setForm`. Adentro del updater no
   * sirve: React limpia `currentTarget` apenas termina el handler y el
   * updater corre después, durante el render — ahí el evento ya es null y
   * leerlo tiraba "Cannot read properties of null (reading 'value')", que
   * se llevaba puesta la vista entera.
   */
  const editar = (campo: keyof typeof form) => (e: ChangeEvent<HTMLInputElement>) => {
    const { value } = e.currentTarget;
    setForm((f) => ({ ...f, [campo]: value }));
    setErrores((prev) => sinError(prev, campo));
  };

  const empezarAEditar = () => {
    // El formulario arranca con lo que ya hay cargado: editar es corregir, no
    // volver a escribir todo.
    setForm({
      nombre: perfil.nombre ?? '',
      apellido: perfil.apellido ?? '',
    });
    setTelefono(leerTelefonoGuardado(perfil.telefono, paisDelAparato()));
    setErrores({});
    abrirEditar();
  };

  const guardarPerfil = async () => {
    const r = validar(esquemaPerfil, { ...form, telefono });
    if (!r.ok) {
      setErrores(r.errores);
      notifications.show({
        title: 'Revisá los campos marcados',
        message: 'Hay datos que no se pueden guardar así.',
        color: 'red',
      });
      return;
    }

    setGuardando(true);
    const { error } = await actualizarPerfil(r.datos);
    setGuardando(false);

    if (error) {
      notifications.show({ title: 'No se pudo guardar', message: mensajeDeError(error), color: 'red' });
      return;
    }
    cerrarEditar();
    notifications.show({
      title: 'Datos guardados',
      message: 'Tus datos quedaron actualizados.',
      color: 'verde',
    });
  };

  const empezarCambioEmail = () => {
    setEmailNuevo('');
    setErrores({});
    abrirEmail();
  };

  const pedirCambioEmail = async () => {
    const r = validar(esquemaEmailNuevo(email), { email: emailNuevo });
    if (!r.ok) {
      setErrores(r.errores);
      return;
    }

    setGuardando(true);
    const { error } = await cambiarEmail(r.datos.email);
    setGuardando(false);

    if (error) {
      notifications.show({ title: 'No se pudo pedir el cambio', message: mensajeDeError(error), color: 'red' });
      return;
    }
    setEmailPendiente(r.datos.email);
    cerrarEmail();
    notifications.show({
      title: 'Revisá tu correo',
      message: `Te mandamos un mail a ${r.datos.email} para confirmar el cambio.`,
      color: 'verde',
    });
  };

  const pedirCambioPassword = async () => {
    setEnviandoMail(true);
    const { error } = await enviarResetPassword(email);
    setEnviandoMail(false);

    if (error) {
      notifications.show({ title: 'No se pudo enviar el mail', message: mensajeDeError(error), color: 'red' });
      return;
    }
    setMailPasswordEnviado(true);
  };

  return (
    // Centrada y angosta: son dos tarjetas de datos cortos. Pegadas al borde
    // izquierdo de un monitor ancho quedan flotando con medio metro de gris al
    // lado. Además no es un destino del navbar, así que el título de la página
    // es lo único que dice dónde está parado el usuario.
    <Stack gap="md" maw={640} w="100%" mx="auto">
      <EncabezadoVista titulo="Mi cuenta" />

      {/* Identidad. El avatar y el nombre grandes son la confirmación de "esta
          es tu cuenta" antes de tocar nada de lo de abajo. */}
      <Paper withBorder p="md" radius="md">
        {/* `wrap`: en el celular el botón baja abajo de la identidad. Al lado,
            con "Editar mis datos", al nombre le quedaban 30px y se partía letra
            por letra. */}
        <Group justify="space-between" align="flex-start" wrap="wrap" gap="sm">
          <Group gap="md" wrap="nowrap" style={{ minWidth: 0, flex: '1 1 220px' }}>
            <AvatarUsuario perfil={perfil} email={email} size={72} />
            <Stack gap={2} style={{ minWidth: 0 }}>
              <Title order={3} style={{ wordBreak: 'break-word' }}>{nombre}</Title>
              {/* Si todavía no cargó el nombre, arriba se está viendo su email:
                  decirlo evita que lo lea como un error de la app. */}
              {!cargoNombre && (
                <Text size="sm" c="dimmed">
                  Todavía no cargaste tu nombre.
                </Text>
              )}
              <Text size="sm" c={perfil.telefono ? undefined : 'dimmed'}>
                {perfil.telefono ?? 'Sin teléfono cargado'}
              </Text>
            </Stack>
          </Group>

          <Button
            variant="default"
            leftSection={<IconPencil size={18} />}
            onClick={empezarAEditar}
            style={{ flexShrink: 0 }}
          >
            Editar mis datos
          </Button>
        </Group>
      </Paper>

      <Paper withBorder p="md" radius="md">
        <Stack gap="md">
          <Title order={4}>Acceso y seguridad</Title>

          <FilaSeguridad
            titulo="Email"
            valor={email}
            ayuda="Es con el que entrás a CabalData."
            boton={(
              <Button
                variant="default"
                leftSection={<IconAt size={18} />}
                onClick={empezarCambioEmail}
              >
                Cambiar email
              </Button>
            )}
          />

          {/* Naranja y no verde: el cambio NO pasó todavía y depende de que el
              usuario abra un mail. Decir con qué email sigue entrando mientras
              tanto es lo que evita que se quede afuera de su propia cuenta. */}
          {emailPendiente && (
            <Aviso color="orange">
              Te mandamos un mail a <b>{emailPendiente}</b> para confirmar el cambio.
              Hasta que lo abras, seguís entrando con <b>{email}</b>.
            </Aviso>
          )}

          <Divider />

          <FilaSeguridad
            titulo="Contraseña"
            valor="••••••••"
            ayuda="Te mandamos un mail con un link para elegir una nueva."
            boton={(
              <Button
                variant="default"
                leftSection={<IconKey size={18} />}
                loading={enviandoMail}
                onClick={pedirCambioPassword}
              >
                Cambiar contraseña
              </Button>
            )}
          />

          {mailPasswordEnviado && (
            <Aviso color="verde">
              Te mandamos un mail a <b>{email}</b>. Abrí el link para elegir tu
              contraseña nueva. Si no lo ves, fijate en el correo no deseado.
            </Aviso>
          )}
        </Stack>
      </Paper>

      <ModalFormulario opened={editando} onClose={cerrarEditar} title="Editar mis datos" centered>
        <Stack gap="sm">
          <TextInput
            label="Nombre"
            placeholder="Tomás"
            value={form.nombre}
            onChange={editar('nombre')}
            error={errores.nombre}
            required
          />
          <TextInput
            label="Apellido"
            placeholder="Terruli"
            value={form.apellido}
            onChange={editar('apellido')}
            error={errores.apellido}
          />
          <CampoTelefono
            value={telefono}
            onChange={(t) => {
              setTelefono(t);
              setErrores((prev) => sinError(prev, 'telefono'));
            }}
            error={errores.telefono}
            required
          />

          <Group justify="flex-end" mt="xs">
            <Button variant="default" onClick={cerrarEditar}>Cancelar</Button>
            <Button loading={guardando} onClick={guardarPerfil}>Guardar mis datos</Button>
          </Group>
        </Stack>
      </ModalFormulario>

      <ModalFormulario opened={cambiandoEmail} onClose={cerrarEmail} title="Cambiar email" centered>
        <Stack gap="sm">
          {/* Se explica ANTES de pedir el dato: que el cambio no sea inmediato
              es justo lo que el usuario no espera. */}
          <Text size="sm" c="dimmed">
            Te vamos a mandar un mail a la dirección nueva para confirmarla.
            Hasta que la confirmes seguís entrando con <b>{email}</b>.
          </Text>
          <TextInput
            label="Email nuevo"
            placeholder="nombre@ejemplo.com"
            inputMode="email"
            value={emailNuevo}
            onChange={(e) => {
              setEmailNuevo(e.currentTarget.value);
              setErrores((prev) => sinError(prev, 'email'));
            }}
            onKeyDown={(e) => { if (e.key === 'Enter') void pedirCambioEmail(); }}
            error={errores.email}
          />

          <Group justify="flex-end" mt="xs">
            <Button variant="default" onClick={cerrarEmail}>Cancelar</Button>
            <Button loading={guardando} onClick={pedirCambioEmail}>
              Enviar confirmación
            </Button>
          </Group>
        </Stack>
      </ModalFormulario>
    </Stack>
  );
}

export default MiCuentaView;
