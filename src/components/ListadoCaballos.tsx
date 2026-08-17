import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Center,
  Collapse,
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
  IconAdjustmentsHorizontal,
  IconArrowsSort,
  IconSearch,
  IconStar,
  IconStarFilled,
  IconX,
} from '@tabler/icons-react';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import ItemLista, { Lista } from './ItemLista';
import { LABEL_CATEGORIA, LABEL_ESTADO } from '../formato';
import {
  CRITERIOS_VACIOS,
  LABEL_ORDEN,
  contarFiltros,
  hayAlgoAplicado,
  opcionesDeGeneracion,
  opcionesDePotrero,
} from '../busqueda';
import type { CriteriosBusqueda, Orden } from '../busqueda';
import { CATEGORIAS } from '../validaciones';
import { ESTADOS_INACTIVOS, colorEstado } from '../types';
import type { Caballo, CategoriaCaballo, EstadoCaballo, SexoCaballo } from '../types';

/**
 * Cuánto ancho se lleva cada campo de la fila.
 *
 * NO es un espacio fijo entre campos: son proporciones de columna. Los cuatro
 * se reparten TODO el ancho disponible, así que el potrero queda al final,
 * pegado a la estrella, y no amontonado contra el microchip.
 *
 * El efecto de fondo es que las columnas se alinean ENTRE filas: la lista se
 * lee de arriba abajo como una tabla en vez de como cuatro textos sueltos por
 * animal. Por eso los campos vacíos igual ocupan su lugar — si se cayeran,
 * cada fila arrancaría sus columnas en otro lado.
 *
 * Los pesos salen del largo típico de cada dato: el microchip son quince
 * dígitos y el potrero suele ser una palabra corta. Se van a ir regulando
 * mirando datos reales.
 */
const ANCHO_CAMPO = {
  nombre: 1.4,
  microchip: 1.6,
  tipo: 1.3,
  estado: 1,
  potrero: 1,
} as const;

/** Lo que se lleva el detalle: todo menos el nombre. */
const ANCHO_DETALLE = ANCHO_CAMPO.microchip + ANCHO_CAMPO.tipo
  + ANCHO_CAMPO.estado + ANCHO_CAMPO.potrero;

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
 * El cuadrado que ordena la lista y filtra por favoritos.
 *
 * Está extraído porque vive en DOS lugares según el ancho: al final de la
 * fila de filtros en escritorio, y junto al buscador en el celular. Con el
 * markup duplicado, cualquier cambio habría que hacerlo dos veces y las dos
 * versiones se irían separando.
 */
function BotonOrden({
  orden, onOrden, criterios, setCriterio, conFavoritos,
}: {
  orden: Orden;
  onOrden: (orden: Orden) => void;
  criterios: CriteriosBusqueda;
  setCriterio: <K extends keyof CriteriosBusqueda>(k: K, v: CriteriosBusqueda[K]) => void;
  conFavoritos: boolean;
}) {
  return (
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
  );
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

  // El corte es el mismo del AppShell: donde la app pasa a barra inferior,
  // también cambia cómo se buscan y se leen los animales.
  // `getInitialValueInEffect: false` evalúa el ancho en el primer render y no
  // después. Con el valor por defecto, en un celular se pinta una vez el
  // renglón de escritorio y recién ahí cambia a tarjeta: un parpadeo en toda
  // la lista cada vez que se entra a Hacienda. La app no tiene SSR, así que
  // medir de entrada no puede desincronizarse con nada.
  const enCelular = useMediaQuery('(max-width: 48em)', false, { getInitialValueInEffect: false });
  const [filtrosAbiertos, { toggle: alternarFiltros }] = useDisclosure(false);

  const algoAplicado = hayAlgoAplicado(criterios);
  const filtrosPuestos = contarFiltros(criterios);
  const conFavoritos = favoritos !== undefined && onAlternarFavorito !== undefined;

  const setCriterio = <K extends keyof CriteriosBusqueda>(
    key: K,
    val: CriteriosBusqueda[K],
  ) => onCriterios({ ...criterios, [key]: val });

  const limpiar = () => onCriterios(CRITERIOS_VACIOS);

  return (
    <>
      {/* EN ESCRITORIO los filtros están SIEMPRE a la vista: el estado de la
          búsqueda se lee de un vistazo en vez de deducirse de un número.

          EN CELULAR no entran. Cuatro selects se comen la pantalla entera
          antes de que aparezca el primer animal, así que ahí sí van detrás de
          un botón — pero el botón LLEVA EL CONTADOR de filtros puestos, que es
          justamente lo que hace tolerable esconderlos: un filtro activo que no
          se ve en ningún lado es cómo se termina mirando una lista recortada
          creyendo que es toda la hacienda. */}
      <Paper withBorder p={enCelular ? 'sm' : 'md'} radius="md">
        <Stack gap="sm">
          <Group gap="sm" wrap="nowrap" align="center">
            <Box style={{ flex: 1, minWidth: 0 }}>
              <TextInput
                placeholder={enCelular ? 'Buscar por nombre o chip' : 'Buscar por nombre o microchip'}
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
            </Box>

            {enCelular && (
              <Button
                variant={filtrosPuestos > 0 ? 'light' : 'default'}
                leftSection={<IconAdjustmentsHorizontal size={18} />}
                onClick={alternarFiltros}
                aria-expanded={filtrosAbiertos}
                style={{ flexShrink: 0 }}
                px="sm"
              >
                <Group gap={6} wrap="nowrap">
                  <span>Filtros</span>
                  {filtrosPuestos > 0 && (
                    <Badge size="sm" circle variant="filled">{filtrosPuestos}</Badge>
                  )}
                </Group>
              </Button>
            )}

            {/* El botón de ordenar acompaña al buscador en el celular: los tres
                controles de la búsqueda quedan en la misma línea, que es lo
                único que entra sin empujar la lista fuera de pantalla. */}
            {enCelular && orden !== undefined && onOrden !== undefined && (
              <BotonOrden
                orden={orden}
                onOrden={onOrden}
                criterios={criterios}
                setCriterio={setCriterio}
                conFavoritos={conFavoritos}
              />
            )}
          </Group>

          {/* En el celular los filtros viven adentro del desplegable; en
              escritorio se muestran siempre y el Collapse queda abierto de
              forma permanente, sin animación ni botón que lo gobierne. */}
          <Collapse in={!enCelular || filtrosAbiertos}>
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
                  {/* El nombre del filtro va DENTRO, como placeholder, y no
                      arriba en una etiqueta: la fila baja de dos alturas a una y
                      los cuatro filtros quedan alineados con el buscador.

                      Cada uno lleva `aria-label` con el mismo texto porque el
                      placeholder desaparece en cuanto se elige un valor: sin eso,
                      un lector de pantalla anuncia "Yegua" sin decir nunca de qué
                      filtro se trata. */}
                  <Select
                    placeholder="Categoría"
                    aria-label="Filtrar por categoría"
                    clearable
                    data={CATEGORIAS.map((c) => ({ value: c, label: LABEL_CATEGORIA[c] }))}
                    value={criterios.categoria}
                    onChange={(v) => setCriterio('categoria', v as CategoriaCaballo | null)}
                  />
                  <Select
                    placeholder="Sexo"
                    aria-label="Filtrar por sexo"
                    clearable
                    data={[
                      { value: 'MACHO', label: 'Macho' },
                      { value: 'HEMBRA', label: 'Hembra' },
                    ]}
                    value={criterios.sexo}
                    onChange={(v) => setCriterio('sexo', v as SexoCaballo | null)}
                  />
                  <Select
                    placeholder="Potrero"
                    aria-label="Filtrar por potrero"
                    clearable
                    disabled={potreros.length === 0}
                    data={potreros}
                    value={criterios.potreroId}
                    onChange={(v) => setCriterio('potreroId', v)}
                  />
                  <Select
                    placeholder="Generación"
                    aria-label="Filtrar por generación"
                    clearable
                    disabled={generaciones.length === 0}
                    data={generaciones}
                    value={criterios.generacion}
                    onChange={(v) => setCriterio('generacion', v)}
                  />

                  {conMotivoBaja && (
                    <Select
                      placeholder="Motivo de baja"
                      aria-label="Filtrar por motivo de baja"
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

              {/* En escritorio el botón de orden queda al final de la fila de
                  filtros, pegado al borde: es de otra naturaleza —no recorta la
                  lista, la reacomoda— y mezclarlo entre los selects lo haría
                  leer como un filtro más. En el celular sube junto al buscador. */}
              {!enCelular && orden !== undefined && onOrden !== undefined && (
                <BotonOrden
                  orden={orden}
                  onOrden={onOrden}
                  criterios={criterios}
                  setCriterio={setCriterio}
                  conFavoritos={conFavoritos}
                />
              )}
            </Group>
          </Collapse>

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
          {/* Lo esencial de un vistazo: el nombre en negrita arriba y, debajo,
              microchip / tipo / estado / potrero repartidos a lo ancho como
              columnas. Genealogía y generación viven en la ficha.

              Sin punto medio entre campos: con el ancho repartido, lo que
              separa una columna de la siguiente es el espacio, y un separador
              dibujado sólo agregaría ruido. */}
          {visibles.map((c) => {
            const favorito = favoritos?.includes(c.id) ?? false;

            // Un campo sin valor deja su columna VACÍA en vez de desaparecer:
            // si se cayera, las columnas de esa fila arrancarían corridas
            // respecto de las de arriba y se perdería la lectura de tabla.
            // Pasa de verdad: el microchip es obligatorio en las altas nuevas,
            // pero los animales cargados antes de esa regla pueden no tenerlo.
            const campos = [
              { peso: ANCHO_CAMPO.microchip, nodo: c.microchip ?? null },
              { peso: ANCHO_CAMPO.tipo, nodo: LABEL_CATEGORIA[c.categoria] },
              {
                peso: ANCHO_CAMPO.estado,
                nodo: (
                  <Badge color={colorEstado(c.estado)} variant="light">
                    {LABEL_ESTADO[c.estado]}
                  </Badge>
                ),
              },
              { peso: ANCHO_CAMPO.potrero, nodo: c.potrero?.nombre ?? null },
            ];

            // `derecha` y no `fin`: la estrella es una acción, no un dato de
            // la fila, y tocarla NO tiene que abrir la ficha.
            const estrella = conFavoritos ? (
              <ActionIcon
                variant="subtle"
                // Más grande en el celular: es el único blanco chico de la
                // tarjeta y tiene que aceptar un dedo, no un puntero.
                size={enCelular ? 'lg' : 'md'}
                color={favorito ? 'dorado.6' : 'gray'}
                onClick={() => onAlternarFavorito!(c.id)}
                aria-label={favorito
                  ? `Quitar a ${c.nombre} de favoritos`
                  : `Fijar a ${c.nombre} arriba`}
                aria-pressed={favorito}
              >
                {favorito
                  ? <IconStarFilled size={enCelular ? 22 : 20} />
                  : <IconStar size={enCelular ? 22 : 20} stroke={1.8} />}
              </ActionIcon>
            ) : undefined;

            // EN CELULAR los mismos datos van en las cuatro esquinas de una
            // tarjeta: nombre y tipo arriba, microchip y potrero abajo, y el
            // estado en el medio. En un renglón de cinco columnas cada una
            // queda en ~60px y el microchip —que son quince dígitos— se corta
            // justo cuando más se lo necesita, buscando un animal a campo.
            if (enCelular) {
              return (
                <ItemLista
                  key={c.id}
                  enTarjeta
                  primario={c.nombre}
                  fin={(
                    <Text size="sm" c="dimmed">{LABEL_CATEGORIA[c.categoria]}</Text>
                  )}
                  derecha={estrella}
                  badges={(
                    <Badge color={colorEstado(c.estado)} variant="light" size="sm">
                      {LABEL_ESTADO[c.estado]}
                    </Badge>
                  )}
                  secundario={c.microchip ?? undefined}
                  terciario={c.potrero?.nombre
                    ? <Badge color="marino" variant="outline" size="sm">{c.potrero.nombre}</Badge>
                    : undefined}
                  onClick={() => onVerFicha(c.id)}
                />
              );
            }

            return (
              <ItemLista
                key={c.id}
                primario={c.nombre}
                enLinea
                anchoPrimario={ANCHO_CAMPO.nombre}
                anchoSecundario={ANCHO_DETALLE}
                secundario={(
                  <Group gap="sm" wrap="nowrap" align="center" w="100%">
                    {campos.map(({ peso, nodo }, i) => (
                      <Box
                        key={i}
                        // `minWidth: 0` es lo que permite que una columna se
                        // achique en un celular; sin eso, flex respeta el ancho
                        // del contenido y la fila se desborda.
                        style={{ flex: peso, minWidth: 0 }}
                      >
                        {typeof nodo === 'string'
                          ? <Text size="sm" c="dimmed" truncate>{nodo}</Text>
                          : nodo}
                      </Box>
                    ))}
                  </Group>
                )}
                onClick={() => onVerFicha(c.id)}
                derecha={estrella}
              />
            );
          })}
        </Lista>
      )}
    </>
  );
}

export default ListadoCaballos;
