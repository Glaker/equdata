import { Suspense, lazy, useEffect, useState } from 'react';
import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Center,
  ColorSwatch,
  Group,
  Loader,
  Modal,
  NumberInput,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Title,
  Tooltip,
} from '@mantine/core';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import {
  IconCheck,
  IconEdit,
  IconMapPin,
  IconPlus,
  IconTrash,
} from '@tabler/icons-react';
import ItemLista, { Lista } from '../components/ItemLista';
import { usePotreros } from '../hooks/usePotreros';
import { useCaballos } from '../hooks/useCaballos';
import {
  COLORES_POTRERO,
  colorSugerido,
  esPoligonoValido,
  hexDeColor,
  type PoligonoPotrero,
} from '../geo';
import { esCaballoActivo } from '../types';
import { badgesDeEstado } from '../formato';
import type { Potrero } from '../types';
import { esquemaPotrero, sinError, validar } from '../validaciones';
import type { ErroresCampo } from '../validaciones';

// El mapa se baja sólo cuando alguien entra a esta vista: Leaflet + Geoman
// pesan y la app se usa a campo con mala señal. Ver el encabezado de
// `MapaPotreros.tsx` — no convertir esto en un import estático.
const MapaPotreros = lazy(() => import('../components/MapaPotreros'));

interface Props {
  campoId: string;
  onVerFicha?: (id: string) => void;
}

type ModoMapa = 'ver' | 'dibujar' | 'editar';

function PotrerosView({ campoId, onVerFicha }: Props) {
  const {
    potreros,
    loading,
    fetchPotreros,
    addPotrero,
    updatePotrero,
    updateGeometria,
    deletePotrero,
  } = usePotreros();
  const { caballos, fetchCaballos } = useCaballos();

  // Mismo corte que el resto de la app: abajo de 62em el sidebar ya se comió
  // el ancho y el mapa necesita ser más bajo para que abajo se siga viendo
  // que hay contenido.
  const esAngosto = useMediaQuery('(max-width: 62em)');

  /**
   * Si ya llegaron los potreros de este campo.
   *
   * El mapa no se monta hasta que estén: Leaflet encuadra la vista cuando
   * arranca, así que montarlo con la lista todavía vacía lo abre en el punto de
   * respaldo y después salta al campo cuando los datos llegan. Ese parpadeo —de
   * 25 de Mayo al campo del usuario— se ve en cada entrada a la vista. Esperar
   * un instante y abrir directo donde corresponde es más prolijo que corregir a
   * la vista del usuario.
   */
  const [potrerosListos, setPotrerosListos] = useState(false);

  useEffect(() => {
    // El `false` no se pone acá sino durante el render (más abajo, junto con el
    // resto del reseteo por cambio de campo): un setState síncrono adentro de un
    // efecto dispara un render en cascada, y el usuario alcanza a ver un cuadro
    // del mapa viejo antes de que aparezca la espera.
    void fetchPotreros(campoId).then(() => setPotrerosListos(true));
  }, [campoId]);

  useEffect(() => {
    void fetchCaballos(campoId);
  }, [campoId]);

  // Conteo de la card: solo hacienda activa (no cambia).
  const conteoPorPotrero = (potreroId: string) =>
    caballos.filter((c) => esCaballoActivo(c) && c.potrero_id === potreroId).length;

  // Detalle del potrero: todos los asignados, incluidos los dados de
  // baja que siguen apuntando al potrero en la base.
  const animalesDePotrero = (potreroId: string) =>
    caballos.filter((c) => c.potrero_id === potreroId);

  const [verAnimalesDe, setVerAnimalesDe] = useState<Potrero | null>(null);
  const animalesDetalle = verAnimalesDe ? animalesDePotrero(verAnimalesDe.id) : [];
  const inactivosDetalle = animalesDetalle.filter((c) => !esCaballoActivo(c)).length;

  // -------------------------------------------------------------------------
  // Mapa
  // -------------------------------------------------------------------------
  const [modo, setModo] = useState<ModoMapa>('ver');
  /**
   * A quién le pertenece el trazo en curso.
   *
   * `null` mientras se dibuja un potrero NUEVO (todavía no existe en la base,
   * así que la forma queda esperando en `geometriaPendiente` hasta que el
   * usuario le ponga nombre). Con un potrero adentro, es uno que ya existe y
   * al que recién ahora se le está poniendo la forma: eso se guarda derecho,
   * sin pasar por ningún formulario.
   */
  const [dibujandoPara, setDibujandoPara] = useState<Potrero | null>(null);
  const [geometriaPendiente, setGeometriaPendiente] = useState<PoligonoPotrero | null>(null);

  // Cambiar de establecimiento cancela cualquier dibujo en curso. Sin esto,
  // `dibujandoPara` sigue apuntando a un potrero del campo ANTERIOR y el trazo
  // que el usuario está haciendo sobre el campo nuevo terminaría guardado en el
  // viejo — un potrero con la forma de otro establecimiento, y nadie entendería
  // de dónde salió. (La vista no se remonta al cambiar de campo: ocupa el mismo
  // lugar del árbol y sólo le cambia la prop.)
  //
  // Va durante el render y NO en un efecto: es el patrón de React para ajustar
  // estado cuando cambia una prop. En un efecto, el usuario alcanza a ver un
  // cuadro con el modo dibujo todavía activo sobre el campo nuevo, y el linter
  // lo marca como render en cascada.
  const [campoDelDibujo, setCampoDelDibujo] = useState(campoId);
  if (campoDelDibujo !== campoId) {
    setCampoDelDibujo(campoId);
    setModo('ver');
    setDibujandoPara(null);
    setGeometriaPendiente(null);
    // Y el mapa vuelve a esperar: los potreros del campo nuevo todavía no
    // llegaron, y montarlo con los del anterior lo encuadraría sobre el campo
    // equivocado antes de corregirse.
    setPotrerosListos(false);
  }

  const sinDibujar = potreros.filter((p) => !esPoligonoValido(p.geometria)).length;

  const iniciarDibujo = (para: Potrero | null) => {
    setDibujandoPara(para);
    setModo('dibujar');
  };

  const cancelarModoMapa = () => {
    setModo('ver');
    setDibujandoPara(null);
  };

  const handleDibujado = async (geometria: PoligonoPotrero, hectareas: number) => {
    setModo('ver');

    // Le estábamos poniendo la forma a un potrero que ya existía.
    if (dibujandoPara) {
      const ok = await updateGeometria(dibujandoPara.id, geometria, hectareas);
      setDibujandoPara(null);
      if (ok) {
        notifications.show({
          message: `${dibujandoPara.nombre}: ${hectareas} ha`,
          color: 'verde',
        });
        void fetchPotreros(campoId);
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

  const handleEditado = async (
    id: string,
    geometria: PoligonoPotrero,
    hectareas: number,
  ) => {
    const ok = await updateGeometria(id, geometria, hectareas);
    if (ok) {
      notifications.show({ message: `Forma actualizada: ${hectareas} ha`, color: 'verde' });
      void fetchPotreros(campoId);
    }
  };

  // -------------------------------------------------------------------------
  // Alta y edición
  // -------------------------------------------------------------------------
  const [modalOpened, { open: openModal, close: closeModal }] = useDisclosure();
  const [editando, setEditando] = useState<Potrero | null>(null);
  const [pForm, setPForm] = useState({ nombre: '', hectareas: '', color: '' });
  const [errores, setErrores] = useState<ErroresCampo>({});
  const [pSaving, setPSaving] = useState(false);

  /** Editar un campo borra su error: dejar el rojo mientras se corrige confunde. */
  const limpiarError = (campo: string) =>
    setErrores((e) => sinError(e, campo));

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
      ? (esPoligonoValido(editando.geometria) ? (editando.geometria as PoligonoPotrero) : null)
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
      void fetchPotreros(campoId);
    }
  };

  const [aEliminar, setAEliminar] = useState<Potrero | null>(null);

  const handleConfirmarEliminar = async () => {
    if (!aEliminar) return;
    const ok = await deletePotrero(aEliminar.id);
    if (ok) {
      notifications.show({ message: 'Potrero eliminado', color: 'verde' });
      setAEliminar(null);
      void fetchPotreros(campoId);
      void fetchCaballos(campoId);
    }
  };

  const altoMapa = esAngosto ? 320 : 460;

  const cargandoMapa = (
    <Center h={altoMapa} bg="gray.1" style={{ borderRadius: 8 }}>
      <Stack align="center" gap="xs">
        <Loader />
        <Text size="sm" c="dimmed">Cargando el mapa…</Text>
      </Stack>
    </Center>
  );

  return (
    <>
      <Stack gap="md">
        <Group justify="space-between">
          <Title order={4}>Potreros</Title>
          <Button leftSection={<IconPlus size={18} />} onClick={abrirCrear}>
            Nuevo potrero
          </Button>
        </Group>

        {/* ------------------------------------------------------------------
            Mapa del campo
            ------------------------------------------------------------------ */}
        <Paper withBorder p="md" radius="md">
          <Stack gap="sm">
            <Group justify="space-between" wrap="wrap" gap="sm">
              <div>
                <Text fw={700} size="lg">Mapa del campo</Text>
                <Text size="sm" c="dimmed">
                  {sinDibujar > 0
                    ? `${sinDibujar} potrero${sinDibujar === 1 ? '' : 's'} sin dibujar todavía`
                    : 'Tocá un potrero para ver los animales que tiene'}
                </Text>
              </div>

              {modo === 'ver' ? (
                <Button
                  variant="light"
                  leftSection={<IconMapPin size={18} />}
                  onClick={() => iniciarDibujo(null)}
                >
                  Dibujar potrero
                </Button>
              ) : (
                <Button
                  variant="default"
                  leftSection={<IconCheck size={18} />}
                  onClick={cancelarModoMapa}
                >
                  {modo === 'editar' ? 'Listo' : 'Cancelar'}
                </Button>
              )}
            </Group>

            {/* Instrucciones. El fondo teñido no es decoración: marca que la
                pantalla está esperando una acción del usuario (naranja), igual
                que el resto de los estados semánticos de la app. */}
            {modo === 'dibujar' && (
              <Box
                bg="orange.0"
                p="sm"
                style={{ borderLeft: '4px solid var(--mantine-color-orange-6)', borderRadius: 4 }}
              >
                <Text size="sm" c="gray.7">
                  {dibujandoPara
                    ? <>Dibujando <b>{dibujandoPara.nombre}</b>. </>
                    : null}
                  Tocá una por una las esquinas del potrero siguiendo el alambrado.
                  Entre toque y toque podés mover el mapa y acercarlo. Para terminar,
                  tocá de nuevo el primer punto.
                </Text>
              </Box>
            )}

            {modo === 'editar' && (
              <Box
                bg="orange.0"
                p="sm"
                style={{ borderLeft: '4px solid var(--mantine-color-orange-6)', borderRadius: 4 }}
              >
                <Text size="sm" c="gray.7">
                  Arrastrá los puntos para corregir la forma. Cada cambio se guarda
                  solo. Cuando termines, tocá <b>Listo</b>.
                </Text>
              </Box>
            )}

            {/* Dos esperas distintas con la misma cara, y está bien que así
                sea: primero llegan los potreros (para que el mapa abra ya
                encuadrado en el campo), después baja el chunk de Leaflet. Al
                usuario le da igual cuál de las dos está corriendo. */}
            {!potrerosListos ? (
              cargandoMapa
            ) : (
            <Suspense fallback={cargandoMapa}>
              <MapaPotreros
                // El `key` con el campo NO es adorno: sin él, cambiar de
                // establecimiento en el selector no remonta esta vista (ocupa
                // el mismo lugar del árbol), el mapa se queda encuadrado sobre
                // el campo anterior y los potreros del nuevo aparecen fuera de
                // pantalla. Con dos campos a 100 km, se ve satelital vacío y
                // parece que el campo nuevo no tiene nada dibujado.
                key={campoId}
                potreros={potreros}
                modo={modo}
                potreroEditandoId={dibujandoPara?.id ?? null}
                onDibujado={handleDibujado}
                onEditado={handleEditado}
                onSeleccionar={setVerAnimalesDe}
                alto={altoMapa}
              />
            </Suspense>
            )}
          </Stack>
        </Paper>

        {/* ------------------------------------------------------------------
            Listado
            ------------------------------------------------------------------ */}
        {loading ? (
          <Center py="xl"><Loader /></Center>
        ) : potreros.length === 0 ? (
          <Center py="xl">
            <Text c="dimmed">No hay potreros registrados todavía.</Text>
          </Center>
        ) : (
          <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="sm">
            {potreros.map((p) => {
              const dibujado = esPoligonoValido(p.geometria);
              return (
                <Paper
                  withBorder p="md" radius="md" key={p.id}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setVerAnimalesDe(p)}
                >
                  <Group justify="space-between" mb={4} wrap="nowrap">
                    <Group gap="xs" wrap="nowrap" style={{ minWidth: 0 }}>
                      {/* El mismo color con el que se pinta en el mapa: es lo
                          que ata la card al polígono de arriba. */}
                      <ColorSwatch color={hexDeColor(p.color)} size={16} withShadow={false} />
                      <Text fw={700} size="lg" truncate>{p.nombre}</Text>
                    </Group>
                    <Group gap={4} wrap="nowrap">
                      <Tooltip label="Editar nombre y hectáreas">
                        <ActionIcon
                          variant="subtle"
                          onClick={(e) => { e.stopPropagation(); abrirEditar(p); }}
                          aria-label={`Editar ${p.nombre}`}
                        >
                          <IconEdit size={20} />
                        </ActionIcon>
                      </Tooltip>
                      <Tooltip label="Eliminar potrero">
                        <ActionIcon
                          variant="subtle"
                          color="red"
                          onClick={(e) => { e.stopPropagation(); setAEliminar(p); }}
                          aria-label={`Eliminar ${p.nombre}`}
                        >
                          <IconTrash size={20} />
                        </ActionIcon>
                      </Tooltip>
                    </Group>
                  </Group>

                  <Text c="dimmed">
                    {p.hectareas != null ? `${p.hectareas} ha` : 'Sin hectáreas registradas'}
                  </Text>

                  <Group gap="xs" mt="sm">
                    <Badge color="marino" variant="light">
                      {conteoPorPotrero(p.id)} animales
                    </Badge>
                    {/* Estado honesto: "sin dibujar" no es un error ni un dato
                        faltante grave, es un potrero que todavía no pasó por el
                        mapa. Por eso es un badge neutro y no una alerta. */}
                    {!dibujado && (
                      <Badge color="gray" variant="light">Sin dibujar</Badge>
                    )}
                  </Group>

                  <Button
                    variant="light"
                    fullWidth
                    mt="sm"
                    leftSection={<IconMapPin size={18} />}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (dibujado) {
                        setDibujandoPara(p);
                        setModo('editar');
                      } else {
                        iniciarDibujo(p);
                      }
                    }}
                  >
                    {dibujado ? 'Corregir forma' : 'Dibujar en el mapa'}
                  </Button>
                </Paper>
              );
            })}
          </SimpleGrid>
        )}
      </Stack>

      <Modal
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
                Superficie calculada del dibujo del mapa. Podés corregirla a mano
                si tenés la medida exacta.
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
            <Button loading={pSaving} onClick={handleGuardarPotrero}>
              Guardar
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Modal
        opened={verAnimalesDe !== null}
        onClose={() => setVerAnimalesDe(null)}
        title={verAnimalesDe ? `Animales en ${verAnimalesDe.nombre}` : ''}
      >
        {animalesDetalle.length === 0 ? (
          <Text c="dimmed" py="sm">
            No hay animales asignados a este potrero.
          </Text>
        ) : (
          <Stack gap="xs">
            {inactivosDetalle > 0 && (
              <Text size="sm" c="dimmed">
                Incluye {inactivosDetalle} animal{inactivosDetalle === 1 ? '' : 'es'} dado
                {inactivosDetalle === 1 ? '' : 's'} de baja que sigue
                {inactivosDetalle === 1 ? '' : 'n'} asignado
                {inactivosDetalle === 1 ? '' : 's'} al potrero.
              </Text>
            )}
            <Lista>
              {animalesDetalle.map((c) => (
                <ItemLista
                  key={c.id}
                  primario={c.nombre}
                  secundario={c.categoria}
                  // El valor legible, no el crudo del enum: acá decía
                  // "ACTIVO" tal cual sale de la base. Puede haber más de uno
                  // (preñada + enferma), así que se mapean todos.
                  badges={badgesDeEstado(c).map((b) => (
                    <Badge key={b.texto} color={b.color} variant="light">
                      {b.texto}
                    </Badge>
                  ))}
                  onClick={onVerFicha
                    ? () => { setVerAnimalesDe(null); onVerFicha(c.id); }
                    : undefined}
                />
              ))}
            </Lista>
          </Stack>
        )}
      </Modal>

      <Modal opened={aEliminar !== null} onClose={() => setAEliminar(null)} title="Eliminar potrero">
        <Stack gap="sm">
          <Text>
            ¿Eliminar <b>{aEliminar?.nombre}</b>?
            {aEliminar && conteoPorPotrero(aEliminar.id) > 0 && (
              <> Hay {conteoPorPotrero(aEliminar.id)} animales asignados — quedarán sin potrero.</>
            )}
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setAEliminar(null)}>Cancelar</Button>
            <Button color="red" onClick={handleConfirmarEliminar}>Eliminar</Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}

export default PotrerosView;
