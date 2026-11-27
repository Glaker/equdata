import { useState } from 'react';
import {
  Button, Group, Menu, Modal, Paper, Stack, Text, Title,
} from '@mantine/core';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import {
  IconArrowLeft, IconChevronDown, IconClipboardPlus, IconMapPin, IconPencil,
  IconPlus, IconTag, IconTrash, IconUnlink, IconUsersGroup,
} from '@tabler/icons-react';
import ListadoCaballos from '../ListadoCaballos';
import {
  CRITERIOS_VACIOS, ORDEN_POR_DEFECTO, filtrarCaballos, ordenarCaballos,
} from '../../busqueda';
import type { CriteriosBusqueda, Orden } from '../../busqueda';
import {
  caballosDeLote, caballosSinLote, resumenDeLote, textoResumenLote, ubicacionDeLote,
} from '../../lotes';
import type { Caballo, Lote } from '../../types';

interface Props {
  lote: Lote;
  /** TODOS los del campo: de acá salen los del lote y los que se pueden sumar. */
  caballos: Caballo[];
  loading: boolean;
  onVolver: () => void;
  onVerFicha: (id: string) => void;
  /** Mete o saca animales del lote. Sale de `useLotes`. */
  onAsignar: (ids: string[], loteId: string | null) => Promise<boolean>;
  /** Lleva los ids a Eventos Masivos, ya marcados. */
  onLlevarAMasivos: (ids: string[]) => void;
  onEditar: (lote: Lote) => void;
  onBorrar: (lote: Lote) => void;
}

/**
 * La ficha del lote: SÓLO su hacienda.
 *
 * El encabezado es el de RodeoControl (pedido de Gero, 26/11/2026): volver,
 * el nombre con su etiqueta, dónde está, y las acciones del grupo. De sus tres
 * pestañas se adapta sólo la hacienda, y no es una etapa pendiente:
 *
 * · el "registro de eventos del lote" guarda allá una COPIA del evento en cada
 *   animal, y es la fuente de un problema abierto —corregir la copia la
 *   desincroniza del original—. Acá "Registrar evento" lleva el grupo a
 *   Masivos y el evento se escribe de verdad en el historial de cada animal,
 *   con su `batch_id` y su `previo`;
 * · el "rendimiento" son kilos y se apoya en PESAJE, que esta app no tiene.
 *
 * La lista es `ListadoCaballos`, el mismo de Hacienda: no hay una segunda
 * implementación de la fila ni de los filtros.
 */
function VistaFichaLote({
  lote, caballos, loading, onVolver, onVerFicha, onAsignar, onLlevarAMasivos,
  onEditar, onBorrar,
}: Props) {
  const [criterios, setCriterios] = useState<CriteriosBusqueda>(CRITERIOS_VACIOS);
  const [orden, setOrden] = useState<Orden>(ORDEN_POR_DEFECTO);

  // Mismo corte que el AppShell, medido en el primer render (ver
  // `ListadoCaballos`).
  const enCelular = useMediaQuery('(max-width: 48em)', false, { getInitialValueInEffect: false });

  // Modo explícito para sacar del lote, encendido por un botón, igual que la
  // selección de Hacienda: con las casillas siempre puestas, cada toque en la
  // lista pasa a ser ambiguo entre abrir la ficha y marcar.
  const [sacando, setSacando] = useState(false);
  const [marcados, setMarcados] = useState<string[]>([]);
  const [guardando, setGuardando] = useState(false);

  const [agregando, { open: abrirAgregar, close: cerrarAgregar }] = useDisclosure();
  const [aSumar, setASumar] = useState<string[]>([]);
  const [criteriosSumar, setCriteriosSumar] = useState<CriteriosBusqueda>(CRITERIOS_VACIOS);

  const propios = caballosDeLote(caballos, lote.id);
  const visibles = ordenarCaballos(filtrarCaballos(propios, criterios, []), orden);
  const resumen = resumenDeLote(caballos, lote.id);
  const ubicacion = ubicacionDeLote(propios);

  // Sólo los que NO están en ningún lote: un animal pertenece a un lote y no a
  // varios, así que ofrecer los de otro grupo sería ofrecer robárselo sin
  // decirlo. Para moverlo, primero se lo saca del suyo.
  const disponibles = caballosSinLote(caballos);
  const visiblesSumar = filtrarCaballos(disponibles, criteriosSumar, []);

  const alternar = (id: string, lista: string[], set: (v: string[]) => void) =>
    set(lista.includes(id) ? lista.filter((o) => o !== id) : [...lista, id]);

  const salirDeSacar = () => { setSacando(false); setMarcados([]); };

  /*
    Cambiar el recorte VACÍA lo marcado, igual que en Hacienda y al revés que en
    Masivos. La diferencia es qué se está por hacer: acá se sacan animales del
    lote, y lo marcado tiene que ser siempre un subconjunto de lo que se está
    viendo para poder contra-verificarlo antes de confirmar.
  */
  const cambiarCriterios = (nuevos: CriteriosBusqueda) => {
    setCriterios(nuevos);
    setMarcados([]);
  };

  const confirmarSacar = async () => {
    setGuardando(true);
    const ok = await onAsignar(marcados, null);
    setGuardando(false);
    if (ok) salirDeSacar();
  };

  const confirmarSumar = async () => {
    setGuardando(true);
    const ok = await onAsignar(aSumar, lote.id);
    setGuardando(false);
    if (!ok) return;
    setASumar([]);
    setCriteriosSumar(CRITERIOS_VACIOS);
    cerrarAgregar();
  };

  /*
    LA acción del lote, y el motivo por el que el "registro de eventos del
    lote" de RodeoControl no hace falta: en vez de guardar una copia del evento
    colgada del grupo, se lleva el grupo a Masivos y el evento se escribe de
    verdad en el historial de cada animal. El nombre dice lo que se va a hacer
    —registrar un evento—, no a qué pantalla se va.
  */
  const botonEvento = (
    <Button
      size="md"
      leftSection={<IconClipboardPlus size={20} />}
      disabled={propios.length === 0}
      onClick={() => onLlevarAMasivos(propios.map((c) => c.id))}
      fullWidth={enCelular}
    >
      Registrar evento al lote
    </Button>
  );

  /*
    Editar y borrar, en un menú con nombre —como la tuerca de RodeoControl,
    pero con texto (ningún ícono de acción va solo)—. Se usan poco, y sueltos
    al lado de "Registrar evento" competían con la acción que sí se usa.
  */
  const menuOpciones = (
    <Menu shadow="md" position="bottom-end" withArrow>
      <Menu.Target>
        <Button
          size="md"
          variant="default"
          rightSection={<IconChevronDown size={18} />}
          fullWidth={enCelular}
        >
          Opciones
        </Button>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item leftSection={<IconPencil size={18} />} onClick={() => onEditar(lote)}>
          Cambiar nombre o descripción
        </Menu.Item>
        <Menu.Divider />
        <Menu.Item color="red" leftSection={<IconTrash size={18} />} onClick={() => onBorrar(lote)}>
          Borrar el lote
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );

  return (
    <>
      <Stack gap="md">
        {/* La flecha sola no dice "volver" a quien no tiene el modelo mental
            del navegador: va con las palabras al lado. */}
        <Button
          variant="light"
          color="gray"
          leftSection={<IconArrowLeft size={18} />}
          onClick={onVolver}
          style={{ alignSelf: 'flex-start' }}
        >
          Volver a Lotes
        </Button>

        <Group justify="space-between" align="flex-start" wrap="wrap" gap="sm">
          <Stack gap={4} style={{ minWidth: 0 }}>
            <Group gap="xs" wrap="nowrap" align="center">
              <IconTag size={28} color="var(--mantine-color-grape-6)" style={{ flexShrink: 0 }} />
              <Title order={2} fz={{ base: '1.6rem', md: '2rem' }} lh={1.1} style={{ overflowWrap: 'anywhere' }}>
                {lote.nombre}
              </Title>
            </Group>
            {/* Dónde está, en verde como el badge de potrero de la hacienda. Y
                el resumen completo debajo: "repartidos en 3 potreros" es lo que
                hace visible que un lote no es un potrero. */}
            {propios.length > 0 && (
              <Group gap={4} wrap="nowrap">
                <IconMapPin size={18} color="var(--mantine-color-verde-7)" style={{ flexShrink: 0 }} />
                <Text fw={700} c="verde.7">{ubicacion ?? 'Sin potrero'}</Text>
              </Group>
            )}
            <Text size="sm" c="dimmed">{textoResumenLote(resumen)}</Text>
            {lote.descripcion && <Text size="sm" c="gray.7">{lote.descripcion}</Text>}
          </Stack>

          {/* En el celular las dos acciones van a lo ancho, una debajo de la
              otra, con la que se usa primero. */}
          {enCelular
            ? <Stack gap="xs" w="100%">{botonEvento}{menuOpciones}</Stack>
            : <Group gap="sm" wrap="wrap">{menuOpciones}{botonEvento}</Group>}
        </Group>

        {/* Los animales del lote. El título dice cuántos, y al lado las dos
            acciones que cambian quién está adentro. */}
        <Paper withBorder radius="md" p="md">
          <Stack gap="sm">
            <Group justify="space-between" align="center" wrap="wrap" gap="sm">
              <Group gap="xs" wrap="nowrap">
                <IconUsersGroup size={22} color="var(--mantine-color-grape-6)" />
                <Text fw={700} size="lg">Animales del lote ({propios.length})</Text>
              </Group>
              {!sacando && (
                <Group gap="sm" wrap="wrap" w={enCelular ? '100%' : undefined} grow={enCelular}>
                  {propios.length > 0 && (
                    <Button
                      variant="default"
                      leftSection={<IconUnlink size={18} />}
                      onClick={() => setSacando(true)}
                      px={enCelular ? 'xs' : undefined}
                    >
                      {enCelular ? 'Quitar' : 'Quitar animales del lote'}
                    </Button>
                  )}
                  <Button
                    variant="light"
                    color="grape"
                    leftSection={<IconPlus size={18} />}
                    onClick={abrirAgregar}
                    px={enCelular ? 'xs' : undefined}
                  >
                    {enCelular ? 'Agregar' : 'Agregar animales al lote'}
                  </Button>
                </Group>
              )}
            </Group>

            {/* La barra del modo "quitar" queda arriba de la lista, en rojo
                claro: lo que se está por hacer es sacar, y tiene que leerse
                así. Dice qué hacer en vez de mostrar un "Ninguno marcado". */}
            {sacando && (
              <Paper withBorder radius="md" p="sm" bg="red.0" style={{ borderColor: 'var(--mantine-color-red-3)' }}>
                <Text size="sm" fw={600} mb="xs">
                  {marcados.length === 0
                    ? 'Tocá los animales que querés sacar del lote.'
                    : `${marcados.length === 1 ? '1 marcado' : `${marcados.length} marcados`}. Sacarlos del lote no los mueve de potrero ni les cambia nada más.`}
                </Text>
                <Group gap="xs" wrap="nowrap">
                  <Button variant="default" style={{ flex: 1 }} onClick={salirDeSacar} disabled={guardando}>
                    Cancelar
                  </Button>
                  <Button
                    color="red.6"
                    style={{ flex: 2 }}
                    leftSection={<IconUnlink size={18} />}
                    disabled={marcados.length === 0}
                    loading={guardando}
                    onClick={confirmarSacar}
                  >
                    {marcados.length === 0 ? 'Sacar del lote' : `Sacar ${marcados.length} del lote`}
                  </Button>
                </Group>
              </Paper>
            )}

            <ListadoCaballos
              caballos={propios}
              visibles={visibles}
              criterios={criterios}
              onCriterios={cambiarCriterios}
              loading={loading}
              vacio={{
                titulo: 'Este lote todavía no tiene animales',
                texto: 'Sumale los animales que querés trabajar juntos. Un animal está en un lote o en ninguno.',
                icono: <IconUsersGroup size={36} />,
                accion: (
                  <Button variant="light" color="grape" leftSection={<IconPlus size={18} />} onClick={abrirAgregar}>
                    Agregar animales al lote
                  </Button>
                ),
              }}
              onVerFicha={onVerFicha}
              orden={orden}
              onOrden={setOrden}
              seleccion={sacando ? marcados : undefined}
              onAlternarSeleccion={sacando
                ? (id) => alternar(id, marcados, setMarcados)
                : undefined}
            />
          </Stack>
        </Paper>
      </Stack>

      <Modal
        opened={agregando}
        onClose={cerrarAgregar}
        title={<Text fw={700} size="lg">Agregar animales a {lote.nombre}</Text>}
        size="xl"
        fullScreen={enCelular}
      >
        <Stack gap="sm">
          {/* Sólo los que no están en ningún lote, y hay que decirlo: si no, el
              que busca a un animal que sí existe cree que la lista está rota. */}
          <Text size="sm" c="gray.7">
            Sólo aparecen los animales que no están en ningún lote. Para mover uno
            de otro grupo, primero hay que sacarlo del suyo.
          </Text>

          <Group justify="space-between">
            <Text fw={700} c="petroleo.7">
              {aSumar.length === 0
                ? 'Ninguno marcado'
                : `${aSumar.length} para agregar`}
            </Text>
            {visiblesSumar.length > 0 && aSumar.length < visiblesSumar.length && (
              <Button
                variant="subtle"
                onClick={() => setASumar([...new Set([
                  ...aSumar, ...visiblesSumar.map((c) => c.id),
                ])])}
              >
                Marcar los {visiblesSumar.length} de la lista
              </Button>
            )}
          </Group>

          <ListadoCaballos
            caballos={disponibles}
            visibles={visiblesSumar}
            criterios={criteriosSumar}
            onCriterios={setCriteriosSumar}
            loading={false}
            vacio={{ titulo: 'Todos los animales del campo ya están en algún lote' }}
            onVerFicha={() => {}}
            seleccion={aSumar}
            onAlternarSeleccion={(id) => alternar(id, aSumar, setASumar)}
            // Adentro de una ventana la lista no tiene la pantalla entera.
            enTarjetas
          />

          <Group justify="flex-end" mt="xs">
            <Button variant="default" onClick={cerrarAgregar} disabled={guardando}>
              Cancelar
            </Button>
            <Button
              loading={guardando}
              disabled={aSumar.length === 0}
              onClick={confirmarSumar}
            >
              Agregar {aSumar.length === 1 ? 'el animal' : `los ${aSumar.length}`}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}

export default VistaFichaLote;
