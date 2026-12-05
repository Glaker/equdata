import Cargando from '../components/Cargando';
import ModalFormulario from '../components/ModalFormulario';
import { useEffect, useState } from 'react';
import {
  Button,
  ColorSwatch,
  Group,
  Modal,
  NumberInput,
  Stack,
  Text,
  TextInput,
  Tooltip,
  Box,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconCheck } from '@tabler/icons-react';
import VistaPotreros from '../components/Potreros/VistaPotreros';
import VistaFichaPotrero from '../components/Potreros/VistaFichaPotrero';
import VistaMapaCampo, { type ModoMapa } from '../components/Potreros/VistaMapaCampo';
import { usePotreros } from '../hooks/usePotreros';
import { useCaballos } from '../hooks/useCaballos';
import { useLabores } from '../hooks/useLabores';
import { useParcelas, type DatosParcela } from '../hooks/useParcelas';
import { useAuth } from '../hooks/useAuth';
import {
  COLORES_POTRERO,
  colorSugerido,
  esPoligonoValido,
  type PoligonoPotrero,
} from '../geo';
import { formatoARS, nombreParaMostrar } from '../formato';
import { LABEL_ACTIVIDAD, gastoDeLabores } from '../potrero';
import type { Labor, LaborPayload, Parcela, Potrero, RolCampo } from '../types';
import { esAdminDelCampo } from '../types';
import { esquemaPotrero, sinError, validar } from '../validaciones';
import type { ErroresCampo } from '../validaciones';

interface Props {
  campoId: string;
  onVerFicha?: (id: string) => void;
  /** Llegada desde la guía de Inicio ("Crear un potrero"): el formulario ya abierto. */
  abrirNuevo?: boolean;
  /** El rol en el campo activo: decide quién edita y borra labores y quién ve costos. */
  rol: RolCampo | null;
}

/** En qué pantalla de la sección está parado el usuario. */
type Pantalla = 'lista' | 'ficha' | 'mapa';

/**
 * Shell de navegación de Potreros.
 *
 * Su único trabajo es el que `App.tsx` hace para toda la app: consumir los
 * hooks, decidir qué pantalla se ve y pasarle a cada una lo que necesita. Todo
 * lo que ES una pantalla vive en `components/Potreros/`.
 *
 * Los hooks se consumen ACÁ y no adentro de las vistas por la misma razón de
 * siempre: la lista, la ficha y el mapa miran los mismos potreros, y con un
 * fetch por pantalla se desincronizan — se registra una labor en la ficha y la
 * lista sigue mostrando "sin labores hace 40 días" al volver.
 */
function PotrerosView({ campoId, onVerFicha, abrirNuevo, rol }: Props) {
  const {
    potreros,
    loading,
    fetchPotreros,
    addPotrero,
    updatePotrero,
    updateGeometria,
    deletePotrero,
  } = usePotreros();
  const { caballos, fetchCaballos, asignarParcela } = useCaballos();
  const {
    labores,
    fetchLabores,
    addLabor,
    updateLabor,
    deleteLabor,
    aplicarEfectoEnPotrero,
  } = useLabores();
  const { parcelas, fetchParcelas, addParcela, updateParcela, deleteParcela } = useParcelas();
  const { user, perfil } = useAuth();

  const [pantalla, setPantalla] = useState<Pantalla>('lista');
  const [potreroSelId, setPotreroSelId] = useState<string | null>(null);

  /**
   * El potrero abierto se resuelve por ID contra la lista fresca, y no se
   * guarda el objeto en el estado.
   *
   * Con una copia guardada, editar el nombre o registrar una siembra dejaba la
   * ficha mostrando los datos viejos hasta salir y volver a entrar: la lista se
   * refrescaba y la copia no. Resolviéndolo por ID, la ficha siempre lee lo
   * último que llegó de la base.
   */
  const potreroSel = potreros.find((p) => p.id === potreroSelId) ?? null;

  /**
   * Si ya llegaron los potreros de este campo.
   *
   * El mapa no se monta hasta que estén: Leaflet encuadra la vista cuando
   * arranca, así que montarlo con la lista vacía lo abre en el punto de
   * respaldo y después salta al campo cuando los datos llegan. Ese parpadeo se
   * ve en cada entrada.
   */
  const [potrerosListos, setPotrerosListos] = useState(false);

  useEffect(() => {
    // El `false` no se pone acá sino durante el render (más abajo, con el resto
    // del reseteo por cambio de campo): un setState síncrono adentro de un
    // efecto dispara un render en cascada y el usuario alcanza a ver un cuadro
    // del mapa viejo antes de que aparezca la espera.
    void fetchPotreros(campoId).then(() => setPotrerosListos(true));
    void fetchCaballos(campoId);
    void fetchLabores(campoId);
    void fetchParcelas(campoId);
  }, [campoId]);

  const recargarPotreros = () => void fetchPotreros(campoId);
  const recargarLabores = () => void fetchLabores(campoId);
  const recargarParcelas = () => void fetchParcelas(campoId);
  const recargarCaballos = () => void fetchCaballos(campoId);

  // -------------------------------------------------------------------------
  // Mapa
  // -------------------------------------------------------------------------
  const [modo, setModo] = useState<ModoMapa>('ver');
  /**
   * A quién le pertenece el trazo en curso.
   *
   * `null` mientras se dibuja un potrero NUEVO (todavía no existe en la base,
   * así que la forma queda esperando en `geometriaPendiente` hasta que el
   * usuario le ponga nombre). Con un potrero adentro, es uno que ya existe y al
   * que recién ahora se le está poniendo la forma: eso se guarda derecho, sin
   * pasar por ningún formulario.
   */
  const [dibujandoPara, setDibujandoPara] = useState<Potrero | null>(null);
  const [geometriaPendiente, setGeometriaPendiente] = useState<PoligonoPotrero | null>(null);

  // Cambiar de establecimiento cancela cualquier dibujo en curso y vuelve a la
  // lista. Sin esto, `dibujandoPara` sigue apuntando a un potrero del campo
  // ANTERIOR y el trazo que el usuario está haciendo sobre el campo nuevo
  // terminaría guardado en el viejo — un potrero con la forma de otro
  // establecimiento, y nadie entendería de dónde salió. (La vista no se remonta
  // al cambiar de campo: ocupa el mismo lugar del árbol y sólo le cambia la
  // prop.)
  //
  // Va durante el render y NO en un efecto: es el patrón de React para ajustar
  // estado cuando cambia una prop. En un efecto, el usuario alcanza a ver un
  // cuadro con el modo dibujo todavía activo sobre el campo nuevo.
  const [campoDelDibujo, setCampoDelDibujo] = useState(campoId);
  if (campoDelDibujo !== campoId) {
    setCampoDelDibujo(campoId);
    setModo('ver');
    setDibujandoPara(null);
    setGeometriaPendiente(null);
    setPotrerosListos(false);
    // Y de vuelta a la lista: la ficha abierta es de un potrero del campo
    // anterior, que en el nuevo no existe.
    setPantalla('lista');
    setPotreroSelId(null);
  }

  const abrirMapa = (para: Potrero | null, modoInicial: ModoMapa) => {
    setDibujandoPara(para);
    setModo(modoInicial);
    setPantalla('mapa');
  };

  const handleDibujado = async (geometria: PoligonoPotrero, hectareas: number) => {
    setModo('ver');

    // Le estábamos poniendo la forma a un potrero que ya existía.
    if (dibujandoPara) {
      const ok = await updateGeometria(dibujandoPara.id, geometria, hectareas);
      setDibujandoPara(null);
      if (ok) {
        notifications.show({ message: `${dibujandoPara.nombre}: ${hectareas} ha`, color: 'verde' });
        recargarPotreros();
      }
      return;
    }

    // Potrero nuevo: la forma espera a que le pongan nombre.
    setGeometriaPendiente(geometria);
    setEditando(null);
    setErrores({});
    setPForm({
      nombre: '',
      hectareas: String(hectareas),
      color: colorSugerido(potreros.length),
    });
    openModal();
  };

  const handleEditado = async (id: string, geometria: PoligonoPotrero, hectareas: number) => {
    const ok = await updateGeometria(id, geometria, hectareas);
    if (ok) {
      notifications.show({ message: `Forma actualizada: ${hectareas} ha`, color: 'verde' });
      recargarPotreros();
    }
  };

  // -------------------------------------------------------------------------
  // Alta y edición del potrero
  // -------------------------------------------------------------------------
  // Llegando desde la guía de Inicio el alta arranca ya abierta. Como estado
  // inicial y no con un efecto. El color sugerido es el del primero: la guía
  // sólo ofrece crear un potrero cuando el campo no tiene ninguno.
  const [modalOpened, { open: openModal, close: closeModal }] = useDisclosure(abrirNuevo ?? false);
  const [editando, setEditando] = useState<Potrero | null>(null);
  const [pForm, setPForm] = useState({ nombre: '', hectareas: '', color: abrirNuevo ? colorSugerido(0) : '' });
  const [errores, setErrores] = useState<ErroresCampo>({});
  const [pSaving, setPSaving] = useState(false);

  /** Editar un campo borra su error: dejar el rojo mientras se corrige confunde. */
  const limpiarError = (campo: string) => setErrores((e) => sinError(e, campo));

  const abrirCrear = () => {
    setEditando(null);
    setGeometriaPendiente(null);
    setErrores({});
    setPForm({ nombre: '', hectareas: '', color: colorSugerido(potreros.length) });
    openModal();
  };

  const abrirEditar = (p: Potrero) => {
    setEditando(p);
    setGeometriaPendiente(null);
    setErrores({});
    setPForm({
      nombre: p.nombre,
      hectareas: p.hectareas != null ? String(p.hectareas) : '',
      color: p.color ?? colorSugerido(potreros.indexOf(p)),
    });
    openModal();
  };

  const handleGuardarPotrero = async () => {
    const r = validar(esquemaPotrero, pForm);
    if (!r.ok) {
      setErrores(r.errores);
      notifications.show({ message: 'Revisá los campos marcados.', color: 'red' });
      return;
    }

    // Al editar desde el formulario NO se toca la forma: el modal no la puede
    // cambiar, y mandar null la borraría del mapa sin que nadie lo pida.
    const geometria = editando
      ? esPoligonoValido(editando.geometria)
        ? (editando.geometria as PoligonoPotrero)
        : null
      : geometriaPendiente;

    const datos = { ...r.datos, geometria };

    setPSaving(true);
    const ok = editando
      ? await updatePotrero(editando.id, datos)
      : await addPotrero(datos, campoId);
    setPSaving(false);

    if (ok) {
      notifications.show({
        message: editando ? 'Potrero actualizado' : 'Potrero creado',
        color: 'verde',
      });
      setGeometriaPendiente(null);
      closeModal();
      recargarPotreros();
    }
  };

  // -------------------------------------------------------------------------
  // Confirmaciones
  // -------------------------------------------------------------------------
  /**
   * Un solo modal de confirmación para las tres cosas que se borran.
   *
   * Uno por cada una era la otra opción y es la que se pudre: cada borrado
   * tiene su propio texto —lo que se lleva puesto es distinto en cada caso— y
   * lo que NO puede variar es la forma de confirmarlo.
   */
  const [confirmacion, setConfirmacion] = useState<{
    titulo: string;
    mensaje: React.ReactNode;
    onConfirmar: () => Promise<void>;
  } | null>(null);
  const [confirmando, setConfirmando] = useState(false);

  const pedirBorrarPotrero = (p: Potrero) => {
    const laboresDelPotrero = labores.filter((l) => l.potrero_id === p.id);
    const parcelasDelPotrero = parcelas.filter((x) => x.potrero_id === p.id);
    const animales = caballos.filter((c) => c.potrero_id === p.id).length;
    const gasto = gastoDeLabores(laboresDelPotrero);

    setConfirmacion({
      titulo: 'Eliminar potrero',
      // El texto dice lo que REALMENTE pasa, que sale de las FK: `labores` y
      // `parcelas` son CASCADE, `caballos.potrero_id` es SET NULL. Y nombra la
      // plata: con gastos cargados esto no es sólo borrar un nombre de la lista.
      mensaje: (
        <>
          Se va a borrar <b>{p.nombre}</b> con sus {laboresDelPotrero.length} labores y{' '}
          {parcelasDelPotrero.length} parcelas.
          {gasto > 0 && esAdminDelCampo(rol) && (
            <> Se van también {formatoARS(gasto)} de gastos, que desaparecen de Caja.</>
          )}
          {animales > 0 && (
            <> Los {animales} animales que están adentro no se borran: quedan sin potrero.</>
          )}
          {' '}No se puede deshacer.
        </>
      ),
      onConfirmar: async () => {
        const ok = await deletePotrero(p.id);
        if (!ok) return;
        notifications.show({ message: 'Potrero eliminado', color: 'verde' });
        // Volver a la lista: la ficha que estaba abierta ya no existe.
        setPantalla('lista');
        setPotreroSelId(null);
        recargarPotreros();
        recargarCaballos();
        recargarLabores();
        recargarParcelas();
      },
    });
  };

  const pedirBorrarLabor = (labor: Labor) => {
    const costo = Number(labor.costo) || 0;
    setConfirmacion({
      titulo: 'Borrar labor',
      mensaje:
        costo > 0 ? (
          <>
            Se va a borrar la labor <b>{LABEL_ACTIVIDAD[labor.actividad]}</b> del{' '}
            {labor.fecha.split('T')[0].split('-').reverse().join('/')} y su gasto de{' '}
            {formatoARS(costo)}, que también desaparece de Caja. No se puede deshacer.
          </>
        ) : (
          <>
            Se va a borrar la labor <b>{LABEL_ACTIVIDAD[labor.actividad]}</b> del{' '}
            {labor.fecha.split('T')[0].split('-').reverse().join('/')}. No se puede deshacer.
          </>
        ),
      onConfirmar: async () => {
        const ok = await deleteLabor(labor.id);
        if (!ok) return;
        notifications.show({ message: 'Labor borrada', color: 'verde' });
        recargarLabores();
      },
    });
  };

  const pedirBorrarParcela = (parcela: Parcela) => {
    const adentro = caballos.filter((c) => c.parcela_id === parcela.id).length;
    setConfirmacion({
      titulo: 'Borrar parcela',
      mensaje:
        adentro > 0 ? (
          <>
            Se va a borrar la parcela <b>{parcela.nombre}</b>. Los {adentro} animales que
            están adentro no se borran: quedan sueltos en el potrero.
          </>
        ) : (
          <>Se va a borrar la parcela <b>{parcela.nombre}</b>. No se puede deshacer.</>
        ),
      onConfirmar: async () => {
        const ok = await deleteParcela(parcela.id);
        if (!ok) return;
        notifications.show({ message: 'Parcela borrada', color: 'verde' });
        recargarParcelas();
        recargarCaballos();
      },
    });
  };

  const confirmar = async () => {
    if (!confirmacion) return;
    setConfirmando(true);
    await confirmacion.onConfirmar();
    setConfirmando(false);
    setConfirmacion(null);
  };

  // -------------------------------------------------------------------------
  // Labores y parcelas
  // -------------------------------------------------------------------------
  const guardarLabor = async (id: string | null, payload: LaborPayload): Promise<boolean> => {
    if (!potreroSel) return false;

    if (id) {
      const ok = await updateLabor(id, payload);
      if (!ok) return false;
      notifications.show({ message: 'Labor actualizada', color: 'verde' });
      recargarLabores();
      // Editar NO re-aplica el efecto sobre el estado del potrero: eso es
      // exclusivo del alta. Corregir la fecha de una siembra de hace dos
      // campañas no puede cambiar en qué estado está el potrero hoy.
      return true;
    }

    const ok = await addLabor(payload, potreroSel.id, campoId, {
      id: user?.id,
      nombre: user ? nombreParaMostrar(perfil, user.email) : null,
    });
    if (!ok) return false;

    const efecto = await aplicarEfectoEnPotrero(
      potreroSel.id,
      payload.actividad,
      payload.cultivo,
    );
    notifications.show({
      message: efecto
        ? `Labor registrada. El potrero queda ${efecto.estado === 'SEMBRADO' ? 'sembrado' : 'en descanso'}.`
        : 'Labor registrada',
      color: 'verde',
    });
    recargarLabores();
    if (efecto) recargarPotreros();
    return true;
  };

  const guardarParcela = async (id: string | null, datos: DatosParcela): Promise<boolean> => {
    if (!potreroSel) return false;
    const ok = id
      ? await updateParcela(id, datos)
      : await addParcela(datos, potreroSel.id, campoId);
    if (!ok) return false;
    notifications.show({
      message: id ? 'Parcela actualizada' : 'Parcela creada',
      color: 'verde',
    });
    recargarParcelas();
    return true;
  };

  const moverDeParcela = async (caballoId: string, parcelaId: string | null) => {
    const ok = await asignarParcela(caballoId, parcelaId);
    if (!ok) return;
    recargarCaballos();
  };

  // -------------------------------------------------------------------------
  if (loading && potreros.length === 0) {
    return <Cargando que="los potreros" />;
  }

  return (
    <>
      {pantalla === 'mapa' ? (
        <VistaMapaCampo
          campoId={campoId}
          potreros={potreros}
          potrerosListos={potrerosListos}
          modo={modo}
          dibujandoPara={dibujandoPara}
          onCambiarModo={(m) => {
            setModo(m);
            if (m === 'ver') setDibujandoPara(null);
          }}
          onDibujado={handleDibujado}
          onEditado={handleEditado}
          // Tocar un potrero en el mapa abre su ficha, que es donde están las
          // labores, las parcelas y la tropa. Antes abría un modal con la lista
          // de animales y nada más.
          onSeleccionar={(p) => {
            setPotreroSelId(p.id);
            setPantalla('ficha');
          }}
          onVolver={() => {
            setModo('ver');
            setDibujandoPara(null);
            setPantalla(potreroSelId ? 'ficha' : 'lista');
          }}
        />
      ) : pantalla === 'ficha' && potreroSel ? (
        <VistaFichaPotrero
          potrero={potreroSel}
          caballos={caballos}
          parcelas={parcelas}
          labores={labores}
          onVolver={() => {
            setPantalla('lista');
            setPotreroSelId(null);
          }}
          onEditarPotrero={() => abrirEditar(potreroSel)}
          onEliminarPotrero={() => pedirBorrarPotrero(potreroSel)}
          onDibujarEnMapa={() =>
            abrirMapa(potreroSel, esPoligonoValido(potreroSel.geometria) ? 'editar' : 'dibujar')
          }
          onGuardarLabor={guardarLabor}
          onBorrarLabor={pedirBorrarLabor}
          onGuardarParcela={guardarParcela}
          onBorrarParcela={pedirBorrarParcela}
          onAsignarParcela={moverDeParcela}
          onVerFicha={(id) => onVerFicha?.(id)}
          rol={rol}
          userId={user?.id ?? null}
        />
      ) : (
        <VistaPotreros
          potreros={potreros}
          caballos={caballos}
          labores={labores}
          onAbrirPotrero={(p) => {
            setPotreroSelId(p.id);
            setPantalla('ficha');
          }}
          onNuevoPotrero={abrirCrear}
          onVerMapa={() => abrirMapa(null, 'ver')}
        />
      )}

      {/* Alta y edición del potrero. Vive en el shell y no en cada pantalla:
          se abre desde la lista, desde el menú de la ficha y desde el trazo del
          mapa, y con tres copias se le agrega un campo a una y las otras quedan
          viejas. */}
      <ModalFormulario
        opened={modalOpened}
        onClose={closeModal}
        title={editando ? 'Editar potrero' : 'Nuevo potrero'}
      >
        <Stack gap="sm">
          {/* Cuando el potrero viene de un trazo en el mapa, decir de dónde
              salieron las hectáreas: si no, el número aparece solo en un campo
              que el usuario no llenó y no se sabe si es confiable. */}
          {geometriaPendiente && (
            <Box
              bg="verde.0"
              p="sm"
              style={{ borderLeft: '4px solid var(--mantine-color-verde-6)', borderRadius: 4 }}
            >
              <Text size="sm" c="gray.7">
                Superficie calculada del dibujo del mapa. Podés corregirla a mano si
                tenés la medida exacta.
              </Text>
            </Box>
          )}

          <TextInput
            label="Nombre"
            required
            placeholder="Potrero Norte"
            value={pForm.nombre}
            error={errores.nombre}
            onChange={(e) => {
              const nombre = e.currentTarget.value;
              limpiarError('nombre');
              setPForm((p) => ({ ...p, nombre }));
            }}
          />

          <NumberInput
            label="Hectáreas"
            placeholder="0"
            min={0}
            decimalScale={1}
            value={pForm.hectareas === '' ? '' : Number(pForm.hectareas)}
            error={errores.hectareas}
            onChange={(v) => {
              const hectareas = v === '' ? '' : String(v);
              limpiarError('hectareas');
              setPForm((p) => ({ ...p, hectareas }));
            }}
          />

          <div>
            <Text size="sm" fw={500} mb={6}>Color en el mapa</Text>
            <Group gap="xs">
              {COLORES_POTRERO.map((c) => (
                <Tooltip key={c.valor} label={c.label}>
                  <ColorSwatch
                    component="button"
                    type="button"
                    color={c.hex}
                    size={44}
                    aria-label={c.label}
                    onClick={() => setPForm((p) => ({ ...p, color: c.valor }))}
                    style={{ color: '#fff', cursor: 'pointer' }}
                  >
                    {pForm.color === c.valor && <IconCheck size={22} stroke={3} />}
                  </ColorSwatch>
                </Tooltip>
              ))}
            </Group>
          </div>

          <Group justify="flex-end" mt="xs">
            <Button variant="default" onClick={closeModal} disabled={pSaving}>
              Cancelar
            </Button>
            <Button loading={pSaving} onClick={handleGuardarPotrero}>{editando ? 'Guardar cambios' : 'Crear potrero'}</Button>
          </Group>
        </Stack>
      </ModalFormulario>

      <Modal
        opened={confirmacion !== null}
        onClose={() => setConfirmacion(null)}
        title={confirmacion?.titulo ?? ''}
        closeOnClickOutside={false}
      >
        <Stack gap="sm">
          <Text>{confirmacion?.mensaje}</Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setConfirmacion(null)} disabled={confirmando}>
              Cancelar
            </Button>
            <Button color="red.6" loading={confirmando} onClick={confirmar}>
              Sí, borrar
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}

export default PotrerosView;
