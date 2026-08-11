import { useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Center,
  Collapse,
  Group,
  Loader,
  Paper,
  SegmentedControl,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconFilter, IconPlus, IconSearch, IconX } from '@tabler/icons-react';
import { useCaballos } from '../hooks/useCaballos';
import ItemLista, { Lista } from '../components/ItemLista';
import { LABEL_CATEGORIA, LABEL_ESTADO } from '../formato';
import {
  CRITERIOS_VACIOS,
  contarFiltros,
  filtrarCaballos,
  hayAlgoAplicado,
  opcionesDeGeneracion,
  opcionesDePotrero,
} from '../busqueda';
import type { CriteriosBusqueda } from '../busqueda';
import { CATEGORIAS } from '../validaciones';
import { ESTADOS_INACTIVOS, colorEstado, esCaballoActivo } from '../types';
import type { CategoriaCaballo, EstadoCaballo, SexoCaballo } from '../types';

interface Props {
  campoId: string;
  onNuevo: () => void;
  onVerFicha: (id: string) => void;
}

type Listado = 'activos' | 'bajas';

function HaciendaView({ campoId, onNuevo, onVerFicha }: Props) {
  const { caballos, loading, fetchCaballos } = useCaballos();
  const [listado, setListado] = useState<Listado>('activos');
  const [criterios, setCriterios] = useState<CriteriosBusqueda>(CRITERIOS_VACIOS);
  const [filtrosAbiertos, { toggle: toggleFiltros }] = useDisclosure(false);

  useEffect(() => {
    void fetchCaballos(campoId);
  }, [campoId]);

  // Las métricas se calculan SIEMPRE sobre la hacienda activa completa, sin
  // importar el listado ni los filtros. Si al filtrar por "Yegua" el número
  // grande pasara de 42 a 12, el usuario ya no sabría cuántos animales tiene.
  const activos = caballos.filter(esCaballoActivo);
  const bajas = caballos.filter((c) => !esCaballoActivo(c));

  const delListado = listado === 'activos' ? activos : bajas;
  const visibles = filtrarCaballos(delListado, criterios);

  // Las opciones salen del listado que se está mirando: no tiene sentido
  // ofrecer un potrero que sólo tienen animales dados de baja mientras estás
  // en la hacienda activa.
  const potreros = opcionesDePotrero(delListado);
  const generaciones = opcionesDeGeneracion(delListado);

  const filtrosPuestos = contarFiltros(criterios);
  const algoAplicado = hayAlgoAplicado(criterios);

  const setCriterio = <K extends keyof CriteriosBusqueda>(
    key: K,
    val: CriteriosBusqueda[K],
  ) => setCriterios((prev) => ({ ...prev, [key]: val }));

  const limpiar = () => setCriterios(CRITERIOS_VACIOS);

  /**
   * Cambiar de listado limpia los filtros pero conserva lo escrito.
   *
   * No es capricho: las opciones de potrero y generación se derivan del
   * listado que se está mirando, y "Estado" sólo existe en bajas. Si los
   * criterios sobrevivieran al cambio, podías quedar con un potrero elegido
   * que en el otro listado no existe: el contador decía "Filtros (1)", el
   * Select se veía vacío y la lista no traía nada. Buscar un animal y no
   * encontrarlo por un filtro invisible es exactamente lo que este PR vino
   * a evitar.
   */
  const cambiarListado = (v: Listado) => {
    setListado(v);
    setCriterios((prev) => ({ ...CRITERIOS_VACIOS, texto: prev.texto }));
  };

  return (
    <Stack gap="md">
      <SimpleGrid cols={{ base: 2, sm: 3 }} spacing="sm">
        <Paper withBorder p="md" radius="md">
          <Text size="sm" c="dimmed">Hacienda activa</Text>
          <Title order={3}>{activos.length}</Title>
        </Paper>
        <Paper withBorder p="md" radius="md">
          <Text size="sm" c="dimmed">Machos</Text>
          <Title order={3}>{activos.filter((c) => c.sexo === 'MACHO').length}</Title>
        </Paper>
        <Paper withBorder p="md" radius="md">
          <Text size="sm" c="dimmed">Hembras</Text>
          <Title order={3}>{activos.filter((c) => c.sexo === 'HEMBRA').length}</Title>
        </Paper>
      </SimpleGrid>

      <Group justify="space-between" mb="sm">
        <Title order={4}>Animales</Title>
        <Button
          leftSection={<IconPlus size={18} />}
          onClick={onNuevo}
        >
          Nuevo animal
        </Button>
      </Group>

      <SegmentedControl
        value={listado}
        onChange={(v) => cambiarListado(v as Listado)}
        data={[
          { value: 'activos', label: `Hacienda activa (${activos.length})` },
          { value: 'bajas', label: `Historial de bajas (${bajas.length})` },
        ]}
        style={{ alignSelf: 'flex-start' }}
      />

      {/* El buscador queda SIEMPRE visible porque es el 80% del uso; los
          filtros se despliegan, que en un celular es la diferencia entre ver
          un animal o no ver ninguno sin scrollear. */}
      <Group gap="sm" wrap="nowrap" align="flex-start">
        <TextInput
          style={{ flex: 1 }}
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
        {/* El contador en el botón es lo que evita el bug clásico de este
            patrón: quedarse con un filtro puesto sin darse cuenta y creer
            que faltan animales. */}
        <Button
          variant={filtrosPuestos > 0 ? 'filled' : 'default'}
          leftSection={<IconFilter size={18} />}
          onClick={toggleFiltros}
          aria-expanded={filtrosAbiertos}
        >
          Filtros{filtrosPuestos > 0 ? ` (${filtrosPuestos})` : ''}
        </Button>
      </Group>

      <Collapse in={filtrosAbiertos}>
        <Paper withBorder p="md" radius="md">
          <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing="sm">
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

            {/* Sólo en bajas: en la hacienda activa todos están ACTIVO y el
                filtro no separaría nada. Acá sí importa, porque un animal
                vendido y uno muerto no se miran con el mismo ojo. */}
            {listado === 'bajas' && (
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
            <Button variant="subtle" mt="sm" onClick={limpiar}>
              Limpiar todo
            </Button>
          )}
        </Paper>
      </Collapse>

      {/* Sólo cuando hay algo aplicado: sin filtros, "42 de 42" es ruido. */}
      {algoAplicado && !loading && (
        <Text size="sm" c="dimmed">
          Mostrando {visibles.length} de {delListado.length}.
        </Text>
      )}

      {loading ? (
        <Center py="xl"><Loader /></Center>
      ) : visibles.length === 0 ? (
        <Center py="xl">
          <Stack align="center" gap="xs">
            {/* "No hay animales" y "ninguno coincide" NO son lo mismo: con el
                primer mensaje, alguien con un filtro puesto cree que perdió
                los datos. */}
            <Text c="dimmed" ta="center">
              {algoAplicado
                ? 'Ningún animal coincide con la búsqueda.'
                : listado === 'activos'
                  ? 'No hay animales registrados todavía.'
                  : 'No hay animales dados de baja.'}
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
    </Stack>
  );
}

export default HaciendaView;
