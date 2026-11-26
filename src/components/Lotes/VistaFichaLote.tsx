import { useState } from 'react';
import {
  Badge, Button, Group, Modal, Paper, Stack, Text, Title,
} from '@mantine/core';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import {
  IconArrowLeft, IconClipboardPlus, IconPlus, IconUnlink, IconX,
} from '@tabler/icons-react';
import ListadoCaballos from '../ListadoCaballos';
import {
  CRITERIOS_VACIOS, ORDEN_POR_DEFECTO, filtrarCaballos, ordenarCaballos,
} from '../../busqueda';
import type { CriteriosBusqueda, Orden } from '../../busqueda';
import { caballosDeLote, caballosSinLote, resumenDeLote, textoResumenLote } from '../../lotes';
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
}

/**
 * La ficha del lote: SÓLO su hacienda.
 *
 * De la versión de RodeoControl se adaptan los animales del lote y nada más.
 * Sus otros dos apartados quedan afuera a propósito y no son una etapa
 * pendiente:
 *
 * · el "registro de eventos del lote" guarda allá una COPIA del evento en cada
 *   animal, ligada al registro del lote, y es la fuente de un problema abierto:
 *   corregir la copia la desincroniza del original. Acá eso ya se resuelve
 *   mejor por otro lado — "Llevar a Masivos" registra el evento de verdad en
 *   cada animal, con su `batch_id` y su `previo`.
 * · el "rendimiento" son kilos, y se apoya en el evento PESAJE, que en esta app
 *   no existe: un haras no pesa los animales todas las semanas.
 *
 * La lista es `ListadoCaballos`, el mismo de Hacienda: no hay una segunda
 * implementación de la fila ni de los filtros.
 */
function VistaFichaLote({
  lote, caballos, loading, onVolver, onVerFicha, onAsignar, onLlevarAMasivos,
}: Props) {
  const [criterios, setCriterios] = useState<CriteriosBusqueda>(CRITERIOS_VACIOS);
  const [orden, setOrden] = useState<Orden>(ORDEN_POR_DEFECTO);

  // Mismo corte que el AppShell, medido en el primer render (ver
  // `ListadoCaballos`): en el celular las acciones del encabezado van una
  // debajo de la otra y a lo ancho.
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
    lote, que es destructivo, y lo marcado tiene que ser siempre un subconjunto
    de lo que se está viendo para poder contra-verificarlo antes de confirmar.
    En Masivos el grupo se arma A PROPÓSITO cruzando filtros, y ahí lo que
    protege es el "Ver sólo los marcados".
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

  const accionesLote = (
    <>
      {/*
        LA acción del lote, y el motivo por el que el "registro de
        eventos del lote" de RodeoControl no hace falta: en vez de
        guardar una copia del evento colgada del grupo, se lleva el
        grupo a Masivos y el evento se escribe de verdad en el historial
        de cada animal.
      */}
      <Button
        leftSection={<IconClipboardPlus size={18} />}
        disabled={propios.length === 0}
        onClick={() => onLlevarAMasivos(propios.map((c) => c.id))}
        fullWidth={enCelular}
      >
        Llevar a Masivos
      </Button>
      <Button
        variant="default"
        leftSection={<IconPlus size={18} />}
        onClick={abrirAgregar}
        fullWidth={enCelular}
      >
        Agregar animales
      </Button>
    </>
  );

  return (
    <>
      <Stack gap="md">
        <Button
          variant="subtle"
          leftSection={<IconArrowLeft size={18} />}
          onClick={onVolver}
          style={{ alignSelf: 'flex-start' }}
        >
          Volver a Lotes
        </Button>

        <Paper withBorder radius="md" p="md">
          <Group justify="space-between" align="flex-start" wrap="wrap" gap="sm">
            <div style={{ minWidth: 0 }}>
              <Title order={3}>{lote.nombre}</Title>
              {lote.descripcion && (
                <Text size="sm" c="dimmed">{lote.descripcion}</Text>
              )}
              <Badge mt="xs" variant="light" color="marino">
                {textoResumenLote(resumen)}
              </Badge>
            </div>

            {/*
              En el celular, una debajo de la otra y a lo ancho. Iban en un
              grupo que no se partía: "Llevar a Masivos" + "Agregar animales"
              miden ~360px, y en una pantalla de 360 "Agregar animales" quedaba
              afuera de la tarjeta y la página entera scrolleaba de costado.
              En escritorio se parten si no entran, en vez de desbordar.
            */}
            {enCelular
              ? <Stack gap="sm" w="100%">{accionesLote}</Stack>
              : <Group gap="sm" wrap="wrap">{accionesLote}</Group>}
          </Group>
        </Paper>

        {propios.length > 0 && (
          <Paper withBorder radius="md" p="sm">
            {sacando ? (
              <Group justify="space-between" wrap="wrap" gap="sm">
                <Text fw={700} c="marino.7">
                  {marcados.length === 0
                    ? 'Ninguno marcado'
                    : `${marcados.length} para sacar del lote`}
                </Text>
                {/* `wrap`: los dos juntos rozan los 300px y en 360 entran justo;
                    con letra agrandada del sistema, no. */}
                <Group gap="sm" wrap="wrap">
                  <Button
                    color="red"
                    leftSection={<IconUnlink size={18} />}
                    disabled={marcados.length === 0}
                    loading={guardando}
                    onClick={confirmarSacar}
                  >
                    Sacar del lote
                  </Button>
                  <Button
                    variant="default"
                    leftSection={<IconX size={18} />}
                    onClick={salirDeSacar}
                  >
                    Cancelar
                  </Button>
                </Group>
              </Group>
            ) : (
              <Group justify="space-between" wrap="wrap" gap="sm">
                <Text c="dimmed" size="sm">
                  Sacar un animal del lote no lo mueve de potrero ni le cambia nada más.
                </Text>
                <Button
                  variant="default"
                  leftSection={<IconUnlink size={18} />}
                  onClick={() => setSacando(true)}
                >
                  Sacar animales
                </Button>
              </Group>
            )}
          </Paper>
        )}

        <ListadoCaballos
          caballos={propios}
          visibles={visibles}
          criterios={criterios}
          onCriterios={cambiarCriterios}
          loading={loading}
          textoSinAnimales="Este lote todavía no tiene animales."
          onVerFicha={onVerFicha}
          orden={orden}
          onOrden={setOrden}
          seleccion={sacando ? marcados : undefined}
          onAlternarSeleccion={sacando
            ? (id) => alternar(id, marcados, setMarcados)
            : undefined}
        />
      </Stack>

      <Modal
        opened={agregando}
        onClose={cerrarAgregar}
        title={`Agregar animales a ${lote.nombre}`}
        size="xl"
      >
        <Stack gap="sm">
          {/* Sólo los que no están en ningún lote, y hay que decirlo: si no, el
              que busca a un animal que sí existe cree que la lista está rota. */}
          <Text size="sm" c="dimmed">
            Sólo aparecen los animales que no están en ningún lote. Para mover uno
            de otro grupo, primero hay que sacarlo del suyo.
          </Text>

          <Group justify="space-between">
            <Text fw={700} c="marino.7">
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
            textoSinAnimales="Todos los animales del campo ya están en algún lote."
            onVerFicha={() => {}}
            seleccion={aSumar}
            onAlternarSeleccion={(id) => alternar(id, aSumar, setASumar)}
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
