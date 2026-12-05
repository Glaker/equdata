import { useState } from 'react';
import type { ChangeEvent } from 'react';
import {
  Box,
  Button,
  Flex,
  Group,
  Paper,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import {
  IconArrowLeft,
  IconCalendarEvent,
  IconCash,
  IconClipboardPlus,
  IconHorse,
  IconKey,
  IconMap,
  IconReportAnalytics,
  IconUser,
  IconUsersGroup,
} from '@tabler/icons-react';
import CampoTelefono from '../components/CampoTelefono';
import CamposEstablecimiento from '../components/CamposEstablecimiento';
import EntrarConCodigo from '../components/EntrarConCodigo';
import type { FormEstablecimiento } from '../components/CamposEstablecimiento';
import LogoCabalData from '../components/LogoCabalData';
import { useEstablecimientos } from '../hooks/useEstablecimientos';
import { faltanDatosPersonales } from '../bienvenida';
import { mensajeDeError } from '../errores';
import { leerTelefonoGuardado, paisDelAparato } from '../telefono';
import type { TelefonoEntrada } from '../telefono';
import { LIENZO } from '../theme';
import { esquemaDatosBienvenida, esquemaEstablecimiento, sinError, validar } from '../validaciones';
import type { ErroresCampo } from '../validaciones';
import type { PerfilUsuario } from '../types';
import type { ResultadoEntrarConCodigo } from '../hooks/useEstablecimientos';

interface Props {
  userId: string;
  perfil: PerfilUsuario;
  actualizarPerfil: (perfil: PerfilUsuario) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  /** Recarga los campos de App: recién ahí se sale de la bienvenida. */
  onTerminar: () => void;
  /**
   * Entrar al campo de OTRO con el código de 6 números (migración 023). Es el
   * `entrarConCodigo` de App: si entra, App recarga los campos y la bienvenida
   * se va sola, porque el gate es el dato.
   */
  onEntrarConCodigo: (codigo: string) => Promise<ResultadoEntrarConCodigo>;
}

/**
 * `codigo` es la alternativa al paso 2: quien no es dueño de nada sino que
 * trabaja en el campo de otro (el peón, el veterinario) no tiene que crear un
 * campo vacío para poder entrar al que le corresponde.
 */
type Paso = 'datos' | 'campo' | 'codigo' | 'listo';

/**
 * Lo que tiene la app, con el nombre EXACTO del menú: es lo que después va a
 * buscar ahí. Seis y no todas: Mis establecimientos y Mi plan se encuentran
 * solos, y una lista de nueve ya no se lee en diez segundos.
 */
const QUE_TIENE = [
  { icono: IconHorse, nombre: 'Hacienda', que: 'Tus animales, cada uno con su ficha.' },
  { icono: IconClipboardPlus, nombre: 'Eventos Masivos', que: 'Vacunar o desparasitar a muchos de una vez.' },
  { icono: IconUsersGroup, nombre: 'Lotes / Grupos', que: 'Animales que se manejan juntos.' },
  { icono: IconCalendarEvent, nombre: 'Agenda', que: 'Lo que hay que hacer, con aviso antes.' },
  { icono: IconMap, nombre: 'Potreros y Mapa', que: 'Tus potreros, dibujados sobre el satelital.' },
  { icono: IconCash, nombre: 'Caja', que: 'Ingresos y gastos del campo.' },
  { icono: IconReportAnalytics, nombre: 'Registro de Actividad', que: 'Todo lo que se cargó, con informe.' },
];

/**
 * Bienvenida del DUEÑO nuevo, en tres pantallas: tus datos → tu campo → qué
 * tiene la app. Adaptada del onboarding de RodeoControl.
 *
 * Se muestra mientras el usuario no tiene NINGÚN campo (el gate es el dato,
 * en App.tsx), así que no hay forma de saltearla ni de que vuelva a aparecer
 * en otro dispositivo una vez creado el campo.
 *
 * Los pasos 1 y 2 dicen "Paso N de 2" y no tienen salida salvo cerrar sesión:
 * sin campo no hay app a la que entrar. El 3 ya no lleva número —el campo ya
 * existe— y está porque soltarle la mano de golpe lo perdía: del alta del
 * campo pasaba a un Inicio vacío sin saber qué más tenía la app. Lo que se
 * hace primero NO se elige acá: está en la tarjeta "¿Qué querés hacer?" de
 * Inicio, que se queda hasta que el campo está armado. Una sola lista de
 * primeras tareas, en el lugar al que se vuelve todos los días.
 *
 * El campo se crea al terminar el paso 2 con el hook de esta vista, y App
 * recién se entera en `onTerminar`: es lo que mantiene montada la pantalla 3
 * (con el campo creado, el gate de App dejaría de mostrar la bienvenida).
 * Si cierra la pestaña en el paso 3, la próxima vez entra directo a Inicio,
 * que es lo correcto — el campo ya está.
 */
function BienvenidaView({ userId, perfil, actualizarPerfil, signOut, onTerminar, onEntrarConCodigo }: Props) {
  const { crearEstablecimiento } = useEstablecimientos();

  // Quien ya cargó sus datos y cerró antes de crear el campo arranca en el
  // paso 2: pedirle de nuevo lo que ya dio es lo que hace sentir que la app
  // no guardó nada.
  const [paso, setPaso] = useState<Paso>(() => (faltanDatosPersonales(perfil) ? 'datos' : 'campo'));
  const [datos, setDatos] = useState({
    nombre: perfil.nombre ?? '',
    apellido: perfil.apellido ?? '',
  });
  // Aparte de `datos`: es un par país + número, no un texto. El país arranca
  // en el del aparato si todavía no hay nada cargado.
  const [telefono, setTelefono] = useState<TelefonoEntrada>(
    () => leerTelefonoGuardado(perfil.telefono, paisDelAparato()),
  );
  const [campo, setCampo] = useState<FormEstablecimiento>({ nombre: '', renspa: '' });
  const [nombreCampo, setNombreCampo] = useState('');
  const [errores, setErrores] = useState<ErroresCampo>({});
  const [guardando, setGuardando] = useState(false);

  /** El valor se lee ANTES del updater: React limpia `currentTarget` al
   *  terminar el handler (mismo bug que ya se vio en Mi cuenta). */
  const editar = (clave: keyof typeof datos) => (e: ChangeEvent<HTMLInputElement>) => {
    const { value } = e.currentTarget;
    setDatos((d) => ({ ...d, [clave]: value }));
    setErrores((prev) => sinError(prev, clave));
  };

  const guardarDatos = async () => {
    const r = validar(esquemaDatosBienvenida, { ...datos, telefono });
    if (!r.ok) {
      setErrores(r.errores);
      return;
    }
    setErrores({});
    setGuardando(true);
    const { error } = await actualizarPerfil(r.datos);
    setGuardando(false);
    if (error) {
      notifications.show({ title: 'No se pudieron guardar tus datos', message: mensajeDeError(error), color: 'red' });
      return;
    }
    setPaso('campo');
  };

  const crearCampo = async () => {
    const r = validar(esquemaEstablecimiento, campo);
    if (!r.ok) {
      setErrores(r.errores);
      return;
    }
    setErrores({});
    setGuardando(true);
    // El error ya lo avisa el hook, traducido.
    const ok = await crearEstablecimiento(userId, r.datos);
    setGuardando(false);
    if (!ok) return;
    setNombreCampo(r.datos.nombre);
    setPaso('listo');
  };

  const enviar = () => {
    if (paso === 'datos') void guardarDatos();
    else if (paso === 'campo') void crearCampo();
    // El código tiene su propio botón y su Enter: acá no hay nada que mandar.
    else if (paso === 'listo') onTerminar();
  };

  const numeroDePaso = paso === 'datos' ? 1 : 2;

  return (
    <Flex mih="100dvh" align="center" justify="center" bg={LIENZO} p={{ base: 'md', sm: 'xl' }}>
      <Paper withBorder shadow="sm" radius="md" p={{ base: 'lg', sm: '2rem' }} w="100%" maw={520}>
        {/* Un <form> de verdad, como el login: Enter avanza desde cualquier campo. */}
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            enviar();
          }}
        >
          <Stack gap="lg">
            <Group gap="sm" wrap="nowrap">
              <LogoCabalData size={40} />
              <Text fw={700} size="lg" c="petroleo.6">CabalData</Text>
            </Group>

            {paso !== 'listo' && (
              <Box>
                {/* El número de paso va con palabras y con la barra: el color
                    solo no dice cuánto falta. */}
                <Text size="sm" fw={600} c="gray.7">Paso {numeroDePaso} de 2</Text>
                <Group gap={6} mt={6} grow aria-hidden>
                  {[1, 2].map((n) => (
                    <Box
                      key={n}
                      h={6}
                      style={{
                        borderRadius: 3,
                        background: n <= numeroDePaso
                          ? 'var(--mantine-color-petroleo-6)'
                          : 'var(--mantine-color-gray-3)',
                      }}
                    />
                  ))}
                </Group>
              </Box>
            )}

            {paso === 'datos' && (
              <>
                <Box>
                  <Title order={2} fz="1.75rem">¡Bienvenido a CabalData!</Title>
                  <Text c="dimmed" mt={4}>
                    Primero, contanos quién sos. Con tu teléfono te podemos ayudar
                    si algo de tu cuenta o de tu plan necesita una mano.
                  </Text>
                </Box>
                <TextInput
                  size="lg"
                  label="Nombre"
                  autoComplete="given-name"
                  leftSection={<IconUser size={20} stroke={1.6} />}
                  value={datos.nombre}
                  onChange={editar('nombre')}
                  error={errores.nombre}
                  required
                />
                <TextInput
                  size="lg"
                  label="Apellido"
                  autoComplete="family-name"
                  value={datos.apellido}
                  onChange={editar('apellido')}
                  error={errores.apellido}
                  required
                />
                <CampoTelefono
                  size="lg"
                  value={telefono}
                  onChange={(t) => {
                    setTelefono(t);
                    setErrores((prev) => sinError(prev, 'telefono'));
                  }}
                  error={errores.telefono}
                  required
                />
                <Button type="submit" size="lg" fullWidth loading={guardando}>
                  Seguir con mi campo
                </Button>
              </>
            )}

            {paso === 'campo' && (
              <>
                <Box>
                  <Title order={2} fz="1.75rem">Tu campo</Title>
                  <Text c="dimmed" mt={4}>
                    El haras, la cabaña o el campo donde están tus animales.
                    Si tenés más de uno, después podés sumar los otros.
                  </Text>
                </Box>
                <CamposEstablecimiento
                  size="lg"
                  valores={campo}
                  setValores={setCampo}
                  errores={errores}
                  setErrores={setErrores}
                />
                <Button type="submit" size="lg" fullWidth loading={guardando}>
                  Crear mi campo
                </Button>
                {/* Para corregir un dato del paso 1 sin perder lo escrito acá. */}
                <Button
                  type="button"
                  variant="subtle"
                  leftSection={<IconArrowLeft size={18} />}
                  onClick={() => { setErrores({}); setPaso('datos'); }}
                  style={{ alignSelf: 'center' }}
                >
                  Volver a mis datos
                </Button>

                {/* La otra puerta: quien trabaja en el campo de otra persona.
                    Abajo y en gris a propósito: el que llega solo a la app es
                    casi siempre un dueño, y la acción principal es la suya. */}
                <Paper radius="md" p="sm" bg="gray.0">
                  <Stack gap="xs">
                    <Text size="sm" c="gray.8">
                      ¿Trabajás en el campo de otra persona? No crees uno: pedile el
                      código del campo al dueño.
                    </Text>
                    <Button
                      type="button"
                      variant="default"
                      leftSection={<IconKey size={18} />}
                      onClick={() => { setErrores({}); setPaso('codigo'); }}
                    >
                      Tengo un código del campo
                    </Button>
                  </Stack>
                </Paper>
              </>
            )}

            {paso === 'codigo' && (
              <>
                <Box>
                  <Title order={2} fz="1.75rem">Entrá al campo donde trabajás</Title>
                  <Text c="dimmed" mt={4}>
                    El dueño o el administrador del campo lo saca en <b>Equipo</b> y
                    te lo pasa. Sirve 48 horas y para una sola persona.
                  </Text>
                </Box>
                <EntrarConCodigo onEntrar={onEntrarConCodigo} />
                <Button
                  type="button"
                  variant="subtle"
                  leftSection={<IconArrowLeft size={18} />}
                  onClick={() => setPaso('campo')}
                  style={{ alignSelf: 'center' }}
                >
                  Volver: quiero crear mi campo
                </Button>
              </>
            )}

            {paso === 'listo' && (
              <>
                <Box>
                  <Title order={2} fz="1.75rem">
                    ¡Listo{datos.nombre.trim() ? `, ${datos.nombre.trim()}` : ''}!
                  </Title>
                  <Text c="dimmed" mt={4}>
                    <b>{nombreCampo}</b> ya está creado. Esto es lo que vas a encontrar en el menú:
                  </Text>
                </Box>

                {/* Renglones para LEER, sin borde ni flecha: es un pantallazo
                    de diez segundos, no un menú. Lo que se toca está en Inicio. */}
                <Stack gap={10}>
                  {QUE_TIENE.map(({ icono: Icono, nombre, que }) => (
                    <Group key={nombre} gap="sm" wrap="nowrap">
                      <ThemeIcon size={36} radius="md" variant="light" color="petroleo" style={{ flexShrink: 0 }} aria-hidden>
                        <Icono size={20} stroke={1.7} />
                      </ThemeIcon>
                      <Box style={{ minWidth: 0 }}>
                        <Text fw={700} size="sm" lh={1.3}>{nombre}</Text>
                        <Text size="sm" c="gray.7" lh={1.35}>{que}</Text>
                      </Box>
                    </Group>
                  ))}
                </Stack>

                <Paper radius="md" p="sm" bg="petroleo.0" style={{ borderLeft: '4px solid var(--mantine-color-petroleo-6)' }}>
                  <Text size="sm" c="gray.8">
                    En <b>Inicio</b> te vamos a ir mostrando qué conviene hacer
                    primero. Cada paso desaparece cuando lo hacés.
                  </Text>
                </Paper>

                <Button type="submit" size="lg" fullWidth>
                  Entrar a mi campo
                </Button>
              </>
            )}

            {/* La única salida de los pasos 1 y 2: sin campo no hay app a la
                que entrar, y quedar trabado sin poder cerrar sesión (otra
                cuenta, un email mal escrito) es peor que no tener la guía. */}
            {paso !== 'listo' && (
              <Button type="button" variant="subtle" color="gray" onClick={() => void signOut()} style={{ alignSelf: 'center' }}>
                Cerrar sesión
              </Button>
            )}
          </Stack>
        </form>
      </Paper>
    </Flex>
  );
}

export default BienvenidaView;
