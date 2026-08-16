import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Center,
  Group,
  Loader,
  Menu,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import {
  IconArrowsSort,
  IconSearch,
  IconStar,
  IconStarFilled,
  IconX,
} from '@tabler/icons-react';
import ItemLista, { Lista } from './ItemLista';
import { LABEL_CATEGORIA, LABEL_ESTADO } from '../formato';
import {
  CRITERIOS_VACIOS,
  LABEL_ORDEN,
  hayAlgoAplicado,
  opcionesDeGeneracion,
  opcionesDePotrero,
} from '../busqueda';
import type { CriteriosBusqueda, Orden } from '../busqueda';
import { CATEGORIAS } from '../validaciones';
import { ESTADOS_INACTIVOS, colorEstado } from '../types';
import type { Caballo, CategoriaCaballo, EstadoCaballo, SexoCaballo } from '../types';

interface Props {
  /**
   * La lista YA acotada al listado que se muestra (hacienda activa o bajas),
   * SIN filtrar. Se usa para las opciones de los selects y para el "de N".
   */
  caballos: Caballo[];
  /**
   * Lo que efectivamente se dibuja: ya filtrado y ordenado por la vista.
   *
   * El pipeline vive en la vista y no acá porque el botón de informe necesita
   * exactamente esta lista: el PDF exporta lo que se está viendo, y si el
   * filtrado quedara encerrado en este componente la vista no tendría de dónde
   * sacarlo.
   */
  visibles: Caballo[];
  criterios: CriteriosBusqueda;
  onCriterios: (criterios: CriteriosBusqueda) => void;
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

  /** Con esto aparece el botón de ordenar. Sin esto, la lista va como llega. */
  orden?: Orden;
  onOrden?: (orden: Orden) => void;
  /**
   * Con esto aparece la estrella de favoritos en cada fila. No se ofrece en el
   * historial de bajas: fijar arriba un animal vendido no le sirve a nadie.
   */
  favoritos?: string[];
  onAlternarFavorito?: (caballoId: string) => void;
}

/**
 * Buscador + filtros + lista de animales, compartido por Hacienda Activa e
 * Historial de Bajas. Las dos vistas se ven igual a propósito: lo que cambia
 * es qué animales entran y qué hay arriba, no cómo se buscan.
 */
function ListadoCaballos({
  caballos, visibles, criterios, onCriterios, loading, conMotivoBaja,
  textoSinAnimales, onVerFicha, orden, onOrden, favoritos, onAlternarFavorito,
}: Props) {
  // Las opciones salen de los animales que se están mirando: no tiene sentido
  // ofrecer un potrero que sólo tienen animales dados de baja mientras estás
  // en la hacienda activa, ni una generación que devolvería cero.
  const potreros = opcionesDePotrero(caballos);
  const generaciones = opcionesDeGeneracion(caballos);

  const algoAplicado = hayAlgoAplicado(criterios);
  const conFavoritos = favoritos !== undefined && onAlternarFavorito !== undefined;

  const setCriterio = <K extends keyof CriteriosBusqueda>(
    key: K,
    val: CriteriosBusqueda[K],
  ) => onCriterios({ ...criterios, [key]: val });

  const limpiar = () => onCriterios(CRITERIOS_VACIOS);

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

          {/* Los filtros ocupan el ancho y el botón de orden queda al final,
              pegado al borde: es de otra naturaleza —no recorta la lista, la
              reacomoda— y mezclarlo entre los selects lo haría leer como un
              filtro más. */}
          <Group align="flex-end" gap="sm" wrap="nowrap">
            <Box style={{ flex: 1, minWidth: 0 }}>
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
            </Box>

            {orden !== undefined && onOrden !== undefined && (
              <Menu shadow="md" position="bottom-end" withArrow>
                <Menu.Target>
                  {/* Con "Sólo favoritos" puesto el botón se marca en dorado.
                      Si quedara igual, habría un filtro activo que recorta la
                      lista y no se ve en ningún lado — que es exactamente el
                      problema por el que los filtros dejaron de estar
                      escondidos detrás de un botón. */}
                  <ActionIcon
                    variant={criterios.soloFavoritos ? 'light' : 'default'}
                    color={criterios.soloFavoritos ? 'dorado.7' : undefined}
                    size={36}
                    aria-label={criterios.soloFavoritos
                      ? `Ordenar (${LABEL_ORDEN[orden]}) y mostrar. Sólo favoritos activo`
                      : `Ordenar: ${LABEL_ORDEN[orden]}`}
                  >
                    {criterios.soloFavoritos
                      ? <IconStarFilled size={20} />
                      : <IconArrowsSort size={20} stroke={1.8} />}
                  </ActionIcon>
                </Menu.Target>
                <Menu.Dropdown>
                  <Menu.Label>Ordenar por</Menu.Label>
                  {(Object.keys(LABEL_ORDEN) as Orden[]).map((o) => (
                    <Menu.Item
                      key={o}
                      onClick={() => onOrden(o)}
                      fw={o === orden ? 700 : undefined}
                    >
                      {LABEL_ORDEN[o]}
                    </Menu.Item>
                  ))}

                  {/* Separado del orden y bajo su propio título: éste SÍ
                      recorta la lista, y mezclarlo con los tres de arriba lo
                      haría leer como una cuarta forma de ordenar. */}
                  {conFavoritos && (
                    <>
                      <Menu.Divider />
                      <Menu.Label>Mostrar</Menu.Label>
                      <Menu.Item
                        closeMenuOnClick={false}
                        leftSection={criterios.soloFavoritos
                          ? <IconStarFilled size={16} />
                          : <IconStar size={16} stroke={1.8} />}
                        color={criterios.soloFavoritos ? 'dorado.7' : undefined}
                        fw={criterios.soloFavoritos ? 700 : undefined}
                        onClick={() => setCriterio('soloFavoritos', !criterios.soloFavoritos)}
                        aria-pressed={criterios.soloFavoritos}
                      >
                        Sólo favoritos
                      </Menu.Item>
                    </>
                  )}
                </Menu.Dropdown>
              </Menu>
            )}
          </Group>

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
            {/* Tres vacíos distintos, no uno. "Ninguno coincide" cuando ya
                tenés favoritos marcados es correcto pero inútil: la primera
                vez que alguien toca "Sólo favoritos" no marcó ninguno todavía,
                y hay que decirle cómo se marcan en vez de dejarlo pensando que
                se rompió el filtro. */}
            <Text c="dimmed" ta="center">
              {criterios.soloFavoritos && favoritos?.length === 0
                ? 'Todavía no marcaste ningún animal como favorito. Tocá la estrella de un animal para fijarlo arriba.'
                : algoAplicado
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
          {/* Lo esencial de un vistazo: nombre y estado arriba, y debajo
              categoría • microchip • potrero en un solo renglón. Van juntos y
              sin etiquetas para que la fila no crezca a tres líneas: en el
              celular, con tres renglones por animal entran cuatro caballos en
              pantalla. Genealogía y generación viven en la ficha. */}
          {visibles.map((c) => {
            const favorito = favoritos?.includes(c.id) ?? false;

            // Categoría • microchip • potrero, en un solo renglón bajo el
            // nombre. Los vacíos se caen en vez de dejar un "• •" colgando:
            // el microchip es obligatorio en las altas nuevas, pero los
            // animales cargados antes de esa regla pueden no tenerlo, y hay
            // caballos sin potrero asignado.
            const detalle = [
              LABEL_CATEGORIA[c.categoria],
              c.microchip,
              c.potrero?.nombre,
            ].filter((v) => v != null && v !== '').join(' • ');

            return (
              <ItemLista
                key={c.id}
                primario={c.nombre}
                badges={
                  <Badge color={colorEstado(c.estado)} variant="light">
                    {LABEL_ESTADO[c.estado]}
                  </Badge>
                }
                secundario={detalle}
                onClick={() => onVerFicha(c.id)}
                // `derecha` y no `fin`: la estrella es una acción, no un dato
                // de la fila, y tocarla NO tiene que abrir la ficha.
                derecha={conFavoritos ? (
                  <ActionIcon
                    variant="subtle"
                    color={favorito ? 'dorado.6' : 'gray'}
                    onClick={() => onAlternarFavorito!(c.id)}
                    aria-label={favorito
                      ? `Quitar a ${c.nombre} de favoritos`
                      : `Fijar a ${c.nombre} arriba`}
                    aria-pressed={favorito}
                  >
                    {favorito
                      ? <IconStarFilled size={20} />
                      : <IconStar size={20} stroke={1.8} />}
                  </ActionIcon>
                ) : undefined}
              />
            );
          })}
        </Lista>
      )}
    </>
  );
}

export default ListadoCaballos;
