import { useState } from 'react';
import {
  Badge,
  Button,
  Center,
  Group,
  Loader,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { IconSearch, IconX } from '@tabler/icons-react';
import ItemLista, { Lista } from './ItemLista';
import { LABEL_CATEGORIA, LABEL_ESTADO } from '../formato';
import {
  CRITERIOS_VACIOS,
  filtrarCaballos,
  hayAlgoAplicado,
  opcionesDeGeneracion,
  opcionesDePotrero,
} from '../busqueda';
import type { CriteriosBusqueda } from '../busqueda';
import { CATEGORIAS } from '../validaciones';
import { ESTADOS_INACTIVOS, colorEstado } from '../types';
import type { Caballo, CategoriaCaballo, EstadoCaballo, SexoCaballo } from '../types';

interface Props {
  /**
   * La lista YA acotada al listado que se muestra (hacienda activa o bajas).
   * Quién separa activos de bajas es la vista, no este componente: acá sólo
   * se busca y se filtra sobre lo que llega.
   */
  caballos: Caballo[];
  loading: boolean;
  /**
   * Suma el filtro de motivo de baja. Sólo tiene sentido en el historial: en
   * la hacienda activa todos están ACTIVO y no separaría nada.
   */
  conMotivoBaja?: boolean;
  /**
   * Qué decir cuando no hay NINGÚN animal en el listado. No se comparte con
   * el vacío de búsqueda: "no hay animales" y "ninguno coincide" son cosas
   * distintas y confundirlas hace creer que se perdieron los datos.
   */
  textoSinAnimales: string;
  onVerFicha: (id: string) => void;
}

/**
 * Buscador + filtros + lista de animales, compartido por Hacienda Activa e
 * Historial de Bajas. Las dos vistas se ven igual a propósito: lo que cambia
 * es qué animales entran y qué hay arriba, no cómo se buscan.
 *
 * Los criterios viven acá adentro porque ninguna vista los necesita para otra
 * cosa (no hay export a PDF de la hacienda todavía). Como cada vista se monta
 * por separado, cambiar de sección arranca sin filtros puestos.
 */
function ListadoCaballos({
  caballos, loading, conMotivoBaja, textoSinAnimales, onVerFicha,
}: Props) {
  const [criterios, setCriterios] = useState<CriteriosBusqueda>(CRITERIOS_VACIOS);

  const visibles = filtrarCaballos(caballos, criterios);

  // Las opciones salen de los animales que se están mirando: no tiene sentido
  // ofrecer un potrero que sólo tienen animales dados de baja mientras estás
  // en la hacienda activa, ni una generación que devolvería cero.
  const potreros = opcionesDePotrero(caballos);
  const generaciones = opcionesDeGeneracion(caballos);

  const algoAplicado = hayAlgoAplicado(criterios);

  const setCriterio = <K extends keyof CriteriosBusqueda>(
    key: K,
    val: CriteriosBusqueda[K],
  ) => setCriterios((prev) => ({ ...prev, [key]: val }));

  const limpiar = () => setCriterios(CRITERIOS_VACIOS);

  return (
    <>
      {/* Buscador y filtros siempre a la vista, en una sola tarjeta. Antes los
          filtros vivían detrás de un botón con un contador: el contador estaba
          justamente para avisar de un filtro que no se veía. Mostrándolos, el
          problema desaparece de raíz — el estado de la búsqueda se lee de un
          vistazo en vez de deducirse de un número. */}
      <Paper withBorder p="md" radius="md">
        <Stack gap="sm">
          <TextInput
            placeholder="Buscar por nombre o microchip"
            aria-label="Buscar animal por nombre o microchip"
            leftSection={<IconSearch size={18} />}
            value={criterios.texto}
            onChange={(e) => setCriterio('texto', e.currentTarget.value)}
            rightSection={criterios.texto !== '' ? (
              <IconX
                size={18}
                role="button"
                aria-label="Borrar búsqueda"
                style={{ cursor: 'pointer' }}
                onClick={() => setCriterio('texto', '')}
              />
            ) : undefined}
          />

          {/* En pantalla ancha entran todos en una línea; abajo se apilan de a
              dos y de a uno, que en un celular es la única forma de que el
              label y el valor se sigan leyendo. */}
          <SimpleGrid
            cols={{ base: 1, xs: 2, md: 3, lg: conMotivoBaja ? 5 : 4 }}
            spacing="sm"
          >
            <Select
              label="Categoría"
              placeholder="Todas"
              clearable
              data={CATEGORIAS.map((c) => ({ value: c, label: LABEL_CATEGORIA[c] }))}
              value={criterios.categoria}
              onChange={(v) => setCriterio('categoria', v as CategoriaCaballo | null)}
            />
            <Select
              label="Sexo"
              placeholder="Todos"
              clearable
              data={[
                { value: 'MACHO', label: 'Macho' },
                { value: 'HEMBRA', label: 'Hembra' },
              ]}
              value={criterios.sexo}
              onChange={(v) => setCriterio('sexo', v as SexoCaballo | null)}
            />
            <Select
              label="Potrero"
              placeholder="Todos"
              clearable
              disabled={potreros.length === 0}
              data={potreros}
              value={criterios.potreroId}
              onChange={(v) => setCriterio('potreroId', v)}
            />
            <Select
              label="Generación"
              placeholder="Todas"
              clearable
              disabled={generaciones.length === 0}
              data={generaciones}
              value={criterios.generacion}
              onChange={(v) => setCriterio('generacion', v)}
            />

            {conMotivoBaja && (
              <Select
                label="Motivo de baja"
                placeholder="Todos"
                clearable
                data={ESTADOS_INACTIVOS.map((e) => ({
                  value: e,
                  label: LABEL_ESTADO[e],
                }))}
                value={criterios.estado}
                onChange={(v) => setCriterio('estado', v as EstadoCaballo | null)}
              />
            )}
          </SimpleGrid>

          {algoAplicado && (
            <Group justify="space-between" align="center">
              {/* Sólo cuando hay algo aplicado: sin filtros, "42 de 42" es
                  ruido. */}
              <Text size="sm" c="dimmed">
                {loading ? '' : `Mostrando ${visibles.length} de ${caballos.length}.`}
              </Text>
              <Button variant="subtle" onClick={limpiar}>
                Limpiar todo
              </Button>
            </Group>
          )}
        </Stack>
      </Paper>

      {loading ? (
        <Center py="xl"><Loader /></Center>
      ) : visibles.length === 0 ? (
        <Center py="xl">
          <Stack align="center" gap="xs">
            <Text c="dimmed" ta="center">
              {algoAplicado
                ? 'Ningún animal coincide con la búsqueda.'
                : textoSinAnimales}
            </Text>
            {algoAplicado && (
              <Button variant="light" onClick={limpiar}>
                Limpiar búsqueda
              </Button>
            )}
          </Stack>
        </Center>
      ) : (
        <Lista>
          {/* Lo esencial de un vistazo: nombre, categoría y estado.
              Genealogía y generación viven en la ficha. */}
          {visibles.map((c) => (
            <ItemLista
              key={c.id}
              primario={c.nombre}
              badges={
                <Badge color={colorEstado(c.estado)} variant="light">
                  {LABEL_ESTADO[c.estado]}
                </Badge>
              }
              secundario={LABEL_CATEGORIA[c.categoria]}
              terciario={c.potrero?.nombre ? `Potrero: ${c.potrero.nombre}` : undefined}
              onClick={() => onVerFicha(c.id)}
            />
          ))}
        </Lista>
      )}
    </>
  );
}

export default ListadoCaballos;
