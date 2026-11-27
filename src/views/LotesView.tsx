import ModalFormulario from '../components/ModalFormulario';
import { useEffect, useState } from 'react';
import {
  Button, Group, Modal, Stack, Text, TextInput, Textarea,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { useCaballos } from '../hooks/useCaballos';
import { useLotes } from '../hooks/useLotes';
import { useActividad } from '../hooks/useActividad';
import VistaFichaLote from '../components/Lotes/VistaFichaLote';
import VistaLotesActivos from '../components/Lotes/VistaLotesActivos';
import { caballosDeLote, erroresLote } from '../lotes';
import { esquemaLote, sinError, validar } from '../validaciones';
import type { ErroresCampo } from '../validaciones';
import type { Lote } from '../types';

const FORM_VACIO = { nombre: '', descripcion: '' };

interface Props {
  campoId: string;
  onVerFicha: (id: string) => void;
  /** Lleva un grupo entero a Eventos Masivos, ya marcado. */
  onLlevarAMasivos: (ids: string[]) => void;
  /** Llegada desde la guía de Inicio ("Crear un lote"): el formulario ya abierto. */
  abrirNuevo?: boolean;
}

/**
 * Shell de Lotes: la lista y la ficha, igual que Potreros.
 *
 * Los hooks se consumen ACÁ y no en cada pantalla, por lo mismo que en
 * Potreros: las dos miran los mismos lotes y los mismos animales, y con un
 * fetch por pantalla se desincronizan — sacar un animal desde la ficha dejaría
 * a la lista mostrando el conteo viejo al volver.
 *
 * El lote abierto se resuelve POR ID contra la lista fresca y no guardando el
 * objeto en el estado: con una copia guardada, editarle el nombre deja la ficha
 * mostrando el viejo hasta salir y volver a entrar.
 */
function LotesView({ campoId, onVerFicha, onLlevarAMasivos, abrirNuevo }: Props) {
  const {
    lotes, loading, fetchLotes, addLote, updateLote, deleteLote, asignarLote,
  } = useLotes();
  const { caballos, loading: cargandoCaballos, fetchCaballos } = useCaballos();
  // Los eventos del campo, para el "último evento" de cada tarjeta: un lote
  // no tiene eventos propios, el último del lote es el último de sus animales.
  // Sólo los EVENTOS: un alta o un movimiento de caja no es trabajar el grupo.
  const { items: actividad, fetchActividad } = useActividad();

  const [abiertoId, setAbiertoId] = useState<string | null>(null);
  const [editando, setEditando] = useState<Lote | null>(null);
  const [aBorrar, setABorrar] = useState<Lote | null>(null);
  const [form, setForm] = useState(FORM_VACIO);
  const [errores, setErrores] = useState<ErroresCampo>({});
  const [guardando, setGuardando] = useState(false);
  // Llegando desde la guía de Inicio arranca ya abierto. Como estado inicial
  // y no con un efecto: el formulario vacío ya es el de un alta.
  const [formAbierto, { open: abrirForm, close: cerrarForm }] = useDisclosure(abrirNuevo ?? false);

  useEffect(() => {
    void fetchLotes(campoId);
    void fetchCaballos(campoId);
    void fetchActividad(campoId);
  }, [campoId]);

  const eventos = actividad.filter((i) => i.categoria === 'EVENTO');

  const abierto = lotes.find((l) => l.id === abiertoId) ?? null;

  const nuevo = () => {
    setEditando(null);
    setForm(FORM_VACIO);
    setErrores({});
    abrirForm();
  };

  const editar = (l: Lote) => {
    setEditando(l);
    setForm({ nombre: l.nombre, descripcion: l.descripcion ?? '' });
    setErrores({});
    abrirForm();
  };

  const guardar = async () => {
    const r = validar(esquemaLote, form);
    // El nombre repetido necesita los OTROS lotes del campo, así que no puede
    // vivir en el esquema: se fusiona acá, mismo patrón que los duplicados del
    // animal. `editando?.id` es lo que evita que un lote choque consigo mismo.
    const duplicado = erroresLote(form.nombre, lotes, editando?.id);
    if (!r.ok || Object.keys(duplicado).length > 0) {
      setErrores({ ...(r.ok ? {} : r.errores), ...duplicado });
      return;
    }

    setGuardando(true);
    const ok = editando
      ? await updateLote(editando.id, r.datos)
      : !!(await addLote(campoId, r.datos));
    setGuardando(false);
    if (!ok) return;

    notifications.show({
      message: editando ? 'Lote actualizado' : `Lote "${r.datos.nombre}" creado`,
      color: 'verde',
    });
    cerrarForm();
    setForm(FORM_VACIO);
    void fetchLotes(campoId);
  };

  const confirmarBorrado = async () => {
    if (!aBorrar) return;
    setGuardando(true);
    const ok = await deleteLote(aBorrar.id);
    setGuardando(false);
    if (!ok) return;

    notifications.show({ message: `Lote "${aBorrar.nombre}" borrado`, color: 'verde' });
    if (abiertoId === aBorrar.id) setAbiertoId(null);
    setABorrar(null);
    void fetchLotes(campoId);
    // Los animales quedaron sin lote (la FK es SET NULL): sin este refresco, la
    // lista seguiría contándolos adentro del lote que ya no existe.
    void fetchCaballos(campoId);
  };

  const asignar = async (ids: string[], loteId: string | null) => {
    const ok = await asignarLote(ids, loteId);
    if (!ok) return false;

    notifications.show({
      message: loteId
        ? `${ids.length === 1 ? '1 animal agregado' : `${ids.length} animales agregados`} al lote`
        : `${ids.length === 1 ? '1 animal sacado' : `${ids.length} animales sacados`} del lote`,
      color: 'verde',
    });
    await fetchCaballos(campoId);
    return true;
  };

  const setCampo = (campo: keyof typeof FORM_VACIO, valor: string) => {
    setForm((p) => ({ ...p, [campo]: valor }));
    setErrores((p) => sinError(p, campo));
  };

  return (
    <>
      {abierto ? (
        <VistaFichaLote
          lote={abierto}
          caballos={caballos}
          loading={cargandoCaballos}
          onVolver={() => setAbiertoId(null)}
          onVerFicha={onVerFicha}
          onAsignar={asignar}
          onLlevarAMasivos={onLlevarAMasivos}
          onEditar={editar}
          onBorrar={setABorrar}
        />
      ) : (
        <VistaLotesActivos
          lotes={lotes}
          caballos={caballos}
          eventos={eventos}
          loading={loading}
          onAbrir={setAbiertoId}
          onNuevo={nuevo}
        />
      )}

      <ModalFormulario
        opened={formAbierto}
        onClose={cerrarForm}
        title={editando ? 'Editar lote' : 'Nuevo lote'}
      >
        <Stack gap="sm">
          <TextInput
            label="Nombre"
            required
            placeholder="Potrancas 2026"
            value={form.nombre}
            onChange={(e) => setCampo('nombre', e.currentTarget.value)}
            error={errores.nombre}
          />
          <Textarea
            label="Descripción"
            placeholder="Para qué se armó este grupo..."
            minRows={2}
            autosize
            value={form.descripcion}
            onChange={(e) => setCampo('descripcion', e.currentTarget.value)}
            error={errores.descripcion}
          />
          <Group justify="flex-end" mt="xs">
            <Button variant="default" onClick={cerrarForm} disabled={guardando}>
              Cancelar
            </Button>
            <Button loading={guardando} onClick={guardar}>
              {editando ? 'Guardar cambios' : 'Crear lote'}
            </Button>
          </Group>
        </Stack>
      </ModalFormulario>

      <Modal
        opened={aBorrar !== null}
        onClose={() => setABorrar(null)}
        title="Borrar el lote"
        centered
      >
        <Stack gap="sm">
          <Text>
            Vas a borrar el lote <strong>{aBorrar?.nombre}</strong>.
          </Text>
          {/* Lo que pasa con los animales se dice ANTES, no después: es lo
              primero que se pregunta el que aprieta, y la FK es SET NULL
              justamente para poder prometerlo. */}
          <Text size="sm" c="gray.7">
            {aBorrar && caballosDeLote(caballos, aBorrar.id).length > 0
              ? `Sus ${caballosDeLote(caballos, aBorrar.id).length} animales quedan sin lote. No se borra ninguno, no se mueven de potrero y no pierden nada de su historial.`
              : 'No tiene animales adentro.'}
          </Text>
          <Group justify="flex-end" mt="xs">
            <Button variant="default" onClick={() => setABorrar(null)} disabled={guardando}>
              Cancelar
            </Button>
            <Button color="red.6" loading={guardando} onClick={confirmarBorrado}>
              Borrar lote
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}

export default LotesView;
