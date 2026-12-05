import EncabezadoVista from '../components/EncabezadoVista';
import ModalFormulario from '../components/ModalFormulario';
import { useState } from 'react';
import {
  Badge,
  Button,
  Center,
  Group,
  List,
  Loader,
  Modal,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconEdit, IconKey, IconPlus, IconTrash } from '@tabler/icons-react';
import CamposEstablecimiento from '../components/CamposEstablecimiento';
import EntrarConCodigo from '../components/EntrarConCodigo';
import type { FormEstablecimiento } from '../components/CamposEstablecimiento';
import { useEstablecimientos } from '../hooks/useEstablecimientos';
import type { DependenciasCampo, ResultadoEntrarConCodigo } from '../hooks/useEstablecimientos';
import { useSuscripcion } from '../hooks/useSuscripcion';
import { LABEL_ROL } from '../formato';
import { colorRol } from '../types';
import type { Establecimiento, RolCampo } from '../types';
import { esquemaEstablecimiento, validar } from '../validaciones';
import type { ErroresCampo } from '../validaciones';

interface Props {
  userId: string;
  establecimientos: Establecimiento[];
  rolesPorCampo: Record<string, RolCampo>;
  /** Recarga la lista del hook global de App (y reacomoda el campo activo). */
  onCambios: () => void | Promise<void>;
  /** Sumarse al campo de otro con su código (el `entrarConCodigo` de App). */
  onEntrarConCodigo: (codigo: string) => Promise<ResultadoEntrarConCodigo>;
}

function MisEstablecimientosView({
  userId, establecimientos, rolesPorCampo, onCambios, onEntrarConCodigo,
}: Props) {
  const {
    crearEstablecimiento, updateEstablecimiento,
    contarDependencias, eliminarEstablecimiento,
  } = useEstablecimientos();
  const { verificarLimiteEstablecimientos } = useSuscripcion();
  const [codigoAbierto, { open: abrirCodigo, close: cerrarCodigo }] = useDisclosure();

  // --- Alta y edición (mismo modal, mismos campos) -------------------------
  const [modalOpened, { open: openModal, close: closeModal }] = useDisclosure();
  const [editando, setEditando] = useState<Establecimiento | null>(null);
  const [form, setForm] = useState<FormEstablecimiento>({ nombre: '', renspa: '' });
  const [errores, setErrores] = useState<ErroresCampo>({});
  const [guardando, setGuardando] = useState(false);

  const abrirCrear = async () => {
    // Se verifica ANTES de abrir el formulario: hacer llenar los campos para
    // después decir que no se puede es peor que decirlo de entrada.
    const limite = await verificarLimiteEstablecimientos(userId);
    if (!limite.permitido) {
      notifications.show({
        title: 'Llegaste al límite de tu plan',
        message: `Tu plan permite ${limite.limite} establecimiento${limite.limite === 1 ? '' : 's'} `
          + `y ya tenés ${limite.actual}. Para agregar otro hay que ampliar el plan.`,
        color: 'orange',
        autoClose: 8000,
      });
      return;
    }

    setEditando(null);
    setForm({ nombre: '', renspa: '' });
    setErrores({});
    openModal();
  };

  const abrirEditar = (e: Establecimiento) => {
    setEditando(e);
    setForm({ nombre: e.nombre, renspa: e.renspa ?? '' });
    setErrores({});
    openModal();
  };

  const handleGuardar = async () => {
    const resultado = validar(esquemaEstablecimiento, form);
    if (!resultado.ok) {
      setErrores(resultado.errores);
      notifications.show({ message: 'Revisá los campos marcados.', color: 'red' });
      return;
    }

    setErrores({});
    setGuardando(true);
    const ok = editando
      ? await updateEstablecimiento(editando.id, resultado.datos)
      : await crearEstablecimiento(userId, resultado.datos);
    setGuardando(false);

    if (!ok) return;

    notifications.show({
      message: editando ? 'Establecimiento actualizado' : 'Establecimiento creado',
      color: 'verde',
    });
    closeModal();
    await onCambios();
  };

  // --- Borrado -------------------------------------------------------------
  const [aEliminar, setAEliminar] = useState<Establecimiento | null>(null);
  const [dependencias, setDependencias] = useState<DependenciasCampo | null>(null);
  const [confirmacion, setConfirmacion] = useState('');
  const [borrando, setBorrando] = useState(false);

  const abrirEliminar = async (e: Establecimiento) => {
    setAEliminar(e);
    setDependencias(null);
    setConfirmacion('');
    setDependencias(await contarDependencias(e.id));
  };

  const cerrarEliminar = () => {
    setAEliminar(null);
    setDependencias(null);
    setConfirmacion('');
  };

  // Confirmación por nombre exacto, como GitHub o Vercel para borrar un repo:
  // un "¿estás seguro? Sí/No" se contesta que sí de memoria, escribir el
  // nombre no. Sin recortar más que los espacios de los extremos: la fricción
  // es justamente el punto.
  const puedeBorrar =
    aEliminar != null && confirmacion.trim() === aEliminar.nombre.trim();

  const handleEliminar = async () => {
    if (!aEliminar || !puedeBorrar) return;

    setBorrando(true);
    const ok = await eliminarEstablecimiento(aEliminar.id);
    setBorrando(false);

    if (!ok) return;

    notifications.show({
      message: `"${aEliminar.nombre}" y todos sus datos fueron eliminados`,
      color: 'verde',
    });
    cerrarEliminar();
    // Recargar deja campoId apuntando a un campo que existe; si era el único,
    // App cae solo en el flujo de "usuario sin establecimientos".
    await onCambios();
  };

  return (
    <>
      <Stack gap="md">
        <EncabezadoVista
          titulo="Mis Establecimientos"
          cifra={establecimientos.length > 0 ? establecimientos.length : undefined}
          acciones={(
            <>
              {/* Sumarse al campo de otro en cualquier momento, no sólo la
                  primera vez: el veterinario que atiende varios haras entra
                  a cada uno con su código. Secundario: lo principal de esta
                  pantalla sigue siendo administrar los propios. */}
              <Button variant="default" leftSection={<IconKey size={18} />} onClick={abrirCodigo}>
                Entrar a otro campo
              </Button>
              <Button leftSection={<IconPlus size={18} />} onClick={() => void abrirCrear()}>
                Crear nuevo establecimiento
              </Button>
            </>
          )}
        />

        {establecimientos.length === 0 ? (
          <Center py="xl">
            <Text c="dimmed">Todavía no tenés establecimientos.</Text>
          </Center>
        ) : (
          <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="sm">
            {establecimientos.map((e) => {
              // Gateo por ownership directo y NO por `esAdminDelCampo`: editar
              // y borrar el campo es lo ESTRUCTURAL, y eso queda del dueño
              // aunque un administrador tenga su misma mano en todo lo demás.
              // La RLS de `establecimientos` dice lo mismo. Se ocultan, no se
              // deshabilitan.
              const esPropio = e.user_id === userId;
              const rol = rolesPorCampo[e.id];

              return (
                <Paper withBorder p="md" radius="md" key={e.id}>
                  <Stack gap="xs" h="100%" justify="space-between">
                    <Stack gap={4}>
                      <Text fw={700} size="lg">{e.nombre}</Text>
                      <Text c="dimmed">
                        {e.renspa ? `RENSPA ${e.renspa}` : 'Sin RENSPA cargado'}
                      </Text>
                      {rol && (
                        <Group>
                          <Badge color={colorRol(rol)} variant="light">
                            {LABEL_ROL[rol]}
                          </Badge>
                        </Group>
                      )}
                    </Stack>

                    {esPropio && (
                      <Group gap="xs">
                        <Button
                          variant="light"
                          leftSection={<IconEdit size={18} />}
                          onClick={() => abrirEditar(e)}
                        >
                          Editar
                        </Button>
                        <Button
                          variant="light"
                          color="red"
                          leftSection={<IconTrash size={18} />}
                          onClick={() => void abrirEliminar(e)}
                        >
                          Eliminar
                        </Button>
                      </Group>
                    )}
                  </Stack>
                </Paper>
              );
            })}
          </SimpleGrid>
        )}
      </Stack>

      <ModalFormulario
        opened={modalOpened}
        onClose={closeModal}
        title={editando ? 'Editar establecimiento' : 'Nuevo establecimiento'}
      >
        <Stack gap="sm">
          <CamposEstablecimiento
            valores={form}
            setValores={setForm}
            errores={errores}
            setErrores={setErrores}
          />
          <Group justify="flex-end" mt="xs">
            <Button variant="default" onClick={closeModal} disabled={guardando}>
              Cancelar
            </Button>
            <Button loading={guardando} onClick={() => void handleGuardar()}>
              {editando ? 'Guardar cambios' : 'Crear establecimiento'}
            </Button>
          </Group>
        </Stack>
      </ModalFormulario>

      <ModalFormulario
        opened={codigoAbierto}
        onClose={cerrarCodigo}
        sucio={false}
        title="Entrar a otro campo"
      >
        <Stack gap="md">
          <Text c="gray.7">
            Pedile el código al dueño o al administrador de ese campo: lo saca
            en <b>Equipo</b>. Sirve 48 horas y para una sola persona.
          </Text>
          <EntrarConCodigo onEntrar={onEntrarConCodigo} dentroDeLaApp />
        </Stack>
      </ModalFormulario>

      <Modal
        opened={aEliminar !== null}
        onClose={cerrarEliminar}
        title="Eliminar establecimiento"
      >
        <Stack gap="sm">
          <Text>
            Vas a eliminar <b>{aEliminar?.nombre}</b> y todo lo que tiene cargado.
            Esto no se puede deshacer.
          </Text>

          {/* Fondo teñido con significado: rojo = requiere acción del usuario
              y no hay vuelta atrás. */}
          <Paper
            p="sm" radius="md" bg="red.0"
            style={{ borderLeft: '4px solid var(--mantine-color-red-6)' }}
          >
            {dependencias === null ? (
              <Group gap="xs">
                <Loader size="sm" />
                <Text c="gray.7">Calculando qué se va a borrar…</Text>
              </Group>
            ) : (
              <Stack gap={4}>
                <Text fw={700} c="gray.7">Se van a borrar definitivamente:</Text>
                <List size="sm" c="gray.7">
                  <List.Item>
                    {dependencias.caballos} animal{dependencias.caballos === 1 ? '' : 'es'}
                    {' '}(incluidos los dados de baja)
                  </List.Item>
                  <List.Item>
                    {dependencias.eventos} evento{dependencias.eventos === 1 ? '' : 's'} del historial
                  </List.Item>
                  <List.Item>
                    {dependencias.movimientos} movimiento
                    {dependencias.movimientos === 1 ? '' : 's'} de caja
                  </List.Item>
                  <List.Item>
                    {dependencias.potreros} potrero{dependencias.potreros === 1 ? '' : 's'}
                  </List.Item>
                  <List.Item>
                    {dependencias.tareas} tarea{dependencias.tareas === 1 ? '' : 's'} de agenda
                  </List.Item>
                </List>
              </Stack>
            )}
          </Paper>

          <TextInput
            label={`Para confirmar, escribí: ${aEliminar?.nombre ?? ''}`}
            placeholder={aEliminar?.nombre ?? ''}
            value={confirmacion}
            onChange={(ev) => setConfirmacion(ev.currentTarget.value)}
            autoComplete="off"
          />

          <Group justify="flex-end" mt="xs">
            <Button variant="default" onClick={cerrarEliminar} disabled={borrando}>
              Cancelar
            </Button>
            <Button
              color="red"
              disabled={!puedeBorrar}
              loading={borrando}
              onClick={() => void handleEliminar()}
            >
              Sí, borrar todo
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}

export default MisEstablecimientosView;
