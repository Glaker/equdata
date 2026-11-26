import { useState } from 'react';
import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Center,
  Checkbox,
  Collapse,
  Grid,
  Group,
  Loader,
  Menu,
  Paper,
  Select,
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
import {
  LABEL_CATEGORIA,
  textoCategoria,
  LABEL_CONDICION,
  LABEL_ESTADO_REPRODUCTIVO,
  LABEL_ESTADO,
  badgesDeEstado,
  microchipCorto,
} from '../formato';
import {
  CRITERIOS_VACIOS,
  SIN_NOVEDAD,
  SIN_REGISTRO,
  LABEL_ORDEN,
  ORDEN_POR_DEFECTO,
  contarFiltros,
  hayAlgoAplicado,
  opcionesDeGeneracion,
  opcionesDePotrero,
} from '../busqueda';
import type { CriteriosBusqueda, Orden } from '../busqueda';
import { CATEGORIAS, CONDICIONES, ESTADOS_REPRODUCTIVOS } from '../validaciones';
import { CALIFICACIONES, ESTADOS_INACTIVOS } from '../types';
import type {
  Caballo, Calificacion, CategoriaCaballo, CondicionCaballo, EstadoCaballo,
  EstadoReproductivo, SexoCaballo,
} from '../types';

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
 * Los pesos salen del largo típico de cada dato: el potrero suele ser una
 * palabra corta. Se van a ir regulando mirando datos reales.
 *
 * El microchip pasó de 1.6 a 1 cuando se lo empezó a mostrar abreviado: en la
 * fila son cinco caracteres ("…6789"), no quince dígitos, y dejarle el ancho
 * de antes era reservar la columna más grande de la hacienda para el dato más
 * corto. Lo que se liberó fue al nombre, que es la identidad del animal y el
 * único campo que se corta cuando es largo.
 */
const ANCHO_CAMPO = {
  nombre: 1.8,
  microchip: 1,
  tipo: 1.2,
  // Puede llevar DOS badges ("Preñada" + "Enferma"), no uno: es la columna que
  // más creció cuando las condiciones pasaron a ser varias por animal.
  estado: 1.8,
  // Un código corto y acotado ("P-24"): se lleva menos que las de texto libre,
  // igual que en la grilla de filtros.
  generacion: 0.8,
  // El nombre del grupo lo pone el usuario y no está acotado, pero en la
  // práctica es corto ("Potrancas 24"). Mismo peso que el potrero, que es el
  // otro dato de agrupación de la fila.
  lote: 1,
  potrero: 1,
} as const;

/**
 * Cuánto ancho se lleva cada filtro, en columnas de `COLUMNAS_FILTROS`.
 *
 * NO son todos iguales, y ése es el punto: con cinco columnas idénticas los
 * cinco filtros no entraban en una línea, porque el ancho lo fijaba el más
 * largo ("Yegua receptora") y los más cortos se lo llevaban igual.
 *
 * Los pesos salen del largo real de lo que muestran: `Sexo` sólo dice "Macho" o
 * "Hembra", `Generación` un código de cuatro caracteres ("P-24") y
 * `Calificación` una letra, así que se achican; `Categoría` y `Estado
 * reproductivo` ("En servicio") necesitan más. `Potrero` queda en el medio — el
 * nombre lo pone el usuario y es corto en la práctica, pero no está acotado
 * como los otros.
 *
 * El ORDEN de las claves es el orden en pantalla: categoría · condición ·
 * estado reproductivo · potrero · calificación · sexo · generación. En el
 * historial de bajas, "motivo de baja" ocupa el lugar de "condición": las dos
 * son el filtro de en qué estado está el animal, y ninguna vista muestra las
 * dos.
 *
 * ⚠️ Desde la migración 016 son SIETE y ya no entran en una línea a `md`: ahora
 * se reparten de a tres y los anchos finos arrancan en `lg`. El estado
 * reproductivo se ofrece también en el historial de bajas, a diferencia de la
 * condición: es el último estado conocido de la yegua y sigue siendo un dato
 * real después de la venta — además de que sacarlo ahí correría todos los
 * filtros de lugar al cambiar de sección, que es lo que esta grilla evita.
 */
const ANCHO_FILTRO = {
  categoria: 5,
  condicion: 4,
  reproductivo: 5,
  potrero: 4,
  calificacion: 3,
  sexo: 3,
  generacion: 3,
} as const;

/** Total de las de arriba. La `Grid` se configura con esto, no con un 12 fijo. */
const COLUMNAS_FILTROS = 27;

/**
 * El `span` responsive de un filtro: uno por fila en el celular, dos desde
 * `xs`, y su ancho fino desde `md`.
 *
 * Los anchos de `ANCHO_FILTRO` sólo tienen sentido cuando los SIETE entran en
 * una línea, y eso ahora recién pasa en `lg`. Más abajo no entran por angostos
 * que se los haga, y aplicarlos igual dejaría un "Sexo" de 60px al lado de un
 * "Categoría" de 100 en varios renglones, que se lee peor que columnas parejas:
 * de a tres desde `xs`, de a uno en el celular.
 */
const spanFiltro = (ancho: number, angosto: boolean) => (angosto
  // Con la lista en tarjetas los anchos finos no aplican aunque la VENTANA sea
  // `lg`: en Masivos la lista mide 7/12 de la pantalla y siete filtros en una
  // línea de 440px quedan en 60px cada uno. De a tres como máximo.
  ? { base: COLUMNAS_FILTROS, xs: COLUMNAS_FILTROS / 3 }
  : { base: COLUMNAS_FILTROS, xs: COLUMNAS_FILTROS / 3, lg: ancho });

/**
 * Cuántos badges de estado entran en un renglón de escritorio.
 *
 * Un animal puede estar preñado, enfermo y lesionado a la vez: tres badges no
 * entran en la columna sin romper el renglón único, y dejar que se corten
 * solos esconde justo el dato que hay que ver. Con el tope, los que no entran
 * se anuncian con un "+N" — la ficha los muestra todos.
 *
 * Van los DOS primeros y no dos cualesquiera porque `badgesDeEstado` devuelve
 * la lista ordenada por urgencia: lo que queda afuera es siempre lo menos
 * urgente.
 */
const MAX_BADGES_EN_FILA = 2;

/** Lo que se lleva el detalle: todo menos el nombre. */
const ANCHO_DETALLE = ANCHO_CAMPO.microchip + ANCHO_CAMPO.tipo
  + ANCHO_CAMPO.estado + ANCHO_CAMPO.generacion + ANCHO_CAMPO.lote
  + ANCHO_CAMPO.potrero;

/**
 * Rótulos de las columnas del renglón de escritorio.
 *
 * Salen de los MISMOS pesos que las celdas: si se toca `ANCHO_CAMPO`, el
 * encabezado se corre junto con el contenido. Con dos listas de pesos, los
 * títulos terminarían apuntando a la columna de al lado, que es peor que no
 * tener encabezado.
 *
 * "Estado" sirve para las dos vistas: en la hacienda activa dice ACTIVO y en
 * el historial de bajas dice el motivo.
 */
const ROTULOS_COLUMNA = [
  { peso: ANCHO_CAMPO.microchip, texto: 'Microchip' },
  { peso: ANCHO_CAMPO.tipo, texto: 'Categoría' },
  { peso: ANCHO_CAMPO.estado, texto: 'Estado' },
  { peso: ANCHO_CAMPO.generacion, texto: 'Generación' },
  // El LOTE es el grupo de manejo y va justo antes del potrero a propósito:
  // son las dos formas de agrupar al animal —para qué se lo trabaja y dónde
  // está—, y juntas se leen como lo que son, dos respuestas distintas.
  { peso: ANCHO_CAMPO.lote, texto: 'Lote' },
  { peso: ANCHO_CAMPO.potrero, texto: 'Potrero' },
] as const;

/** Versalitas espaciadas: es lo que distingue un rótulo de columna de un dato. */
const ROTULO = { letterSpacing: '0.04em' } as const;

/**
 * Anchos de los dos slots que van FUERA del reparto de columnas.
 *
 * El encabezado tiene que dejarles el mismo hueco que la fila, o los títulos
 * quedan corridos respecto de los datos. Son números y no clases porque el
 * encabezado no es un `ItemLista` —no tiene contenido que alinear, sólo aire—.
 *
 * La estrella son 44px porque es el `size="xl"` que el theme le da a todo
 * `ActionIcon`: el mínimo de área de toque de la app.
 */
const ANCHO_ESTRELLA = 44;
/** El checkbox de selección, en px y en rem para el prop `size` de Mantine. */
const ANCHO_CHECKBOX = 26;
const SIZE_CHECKBOX = '1.625rem';

/**
 * De a cuántos animales se pinta.
 *
 * Misma razón que el "Ver más" del Registro de actividad: la lista crece con el
 * campo y pintar cuatrocientos `Paper` con badges adentro se nota al scrollear
 * y en cada tecla del buscador, justo en el teléfono con el que se usa a campo.
 *
 * Es más alto que el paso del registro (10) a propósito: el registro se lee de
 * arriba hacia abajo y lo que importa es lo último, mientras que la hacienda se
 * recorre buscando un animal — cortar demasiado corto obliga a paginar para
 * algo que se resuelve mirando.
 */
const PASO = 25;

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

  /**
   * Los ids marcados para una acción en lote, o `undefined` si la vista no
   * ofrece selección.
   *
   * Vive en la VISTA y no acá por lo mismo que los criterios: la barra de
   * acciones y el modal de mover son de la vista, y la lista sólo dibuja los
   * checkboxes. El historial de bajas no lo pasa — mover de potrero a un animal
   * vendido no significa nada.
   *
   * Un array vacío NO es lo mismo que `undefined`: vacío es "estás en modo
   * selección y todavía no marcaste a nadie", que es cuando hay que mostrar los
   * checkboxes vacíos.
   */
  seleccion?: string[];
  onAlternarSeleccion?: (caballoId: string) => void;
  /**
   * Fuerza las TARJETAS aunque la pantalla sea ancha.
   *
   * Es para cuando la lista no tiene la pantalla para ella sola: en Masivos va
   * en una columna de 7/12 al lado del formulario, y ahí el renglón de siete
   * columnas quedaba en ~440px — el nombre cortado en "LAC eva…", el chip
   * partido en dos renglones y los badges reducidos a puntos. El ancho de la
   * VENTANA no lo sabe, el que monta la lista sí.
   */
  enTarjetas?: boolean;
}

/**
 * Los badges de estado de un animal, con tope opcional.
 *
 * Existe como componente y no como un `.map()` suelto porque lo usan el
 * renglón de escritorio y la tarjeta del celular con reglas distintas —uno
 * corta en dos, el otro los muestra todos— y son las dos únicas diferencias:
 * el color, el texto y el orden salen igual de `badgesDeEstado`.
 */
function BadgesEstado({
  caballo, tope, size,
}: {
  caballo: Caballo;
  /** Sin tope, van todos. */
  tope?: number;
  size?: 'sm';
}) {
  const todos = badgesDeEstado(caballo);
  const visibles = tope ? todos.slice(0, tope) : todos;
  const ocultos = todos.length - visibles.length;

  return (
    <Group gap={4} wrap="nowrap">
      {visibles.map((b) => (
        <Badge key={b.texto} color={b.color} variant="light" size={size}>
          {b.texto}
        </Badge>
      ))}
      {ocultos > 0 && (
        // Gris y sin color semántico: no es un estado más, es el aviso de que
        // faltan. El detalle está en la ficha.
        <Badge color="gray" variant="light" size={size} title="Ver la ficha para el detalle">
          {`+${ocultos}`}
        </Badge>
      )}
    </Group>
  );
}

/**
 * Encabezado de las columnas del renglón de escritorio.
 *
 * La lista ya se dibujaba como una tabla —columnas de ancho fijo que se alinean
 * entre filas— pero sin decir qué era cada una. Con un animal al que le falta
 * el microchip, la fila queda `[vacío] · Yegua · Activo · Norte` y hay que ir a
 * contar posiciones contra la fila de arriba para saber qué se está mirando.
 *
 * Va UNA vez arriba de la lista, como en el Registro de actividad, y no se
 * dibuja en el celular: ahí cada animal es una tarjeta y no hay columnas que
 * rotular.
 */
function EncabezadoColumnas({
  conSeleccion, conEstrella,
}: {
  conSeleccion: boolean;
  conEstrella: boolean;
}) {
  return (
    // La banda es la MISMA que encabeza las planillas
    // (`components/Planilla.tsx`): marino, versalitas blancas y filo dorado
    // abajo. Con los rótulos en gris sobre el lienzo, la lista arrancaba en
    // blanco sobre blanco y no se leía dónde empezaba la tabla.
    <Group
      gap="sm"
      wrap="nowrap"
      align="center"
      bg="marino.6"
      py={8}
      mb={6}
      style={{
        // El +1px es el borde del `Paper` de la fila: sin él los títulos quedan
        // corridos un pixel respecto de los datos que rotulan.
        paddingInline: 'calc(var(--mantine-spacing-md) + 1px)',
        borderRadius: 'var(--mantine-radius-md)',
        // El mismo filo dorado que cierra el encabezado de las planillas.
        borderBottom: '2px solid var(--mantine-color-dorado-4)',
      }}
    >
      {conSeleccion && <Box w={ANCHO_CHECKBOX} style={{ flexShrink: 0 }} />}

      <Group gap="sm" wrap="nowrap" align="center" style={{ flex: 1, minWidth: 0 }}>
        <Box style={{ flex: ANCHO_CAMPO.nombre, minWidth: 0 }}>
          <Text size="xs" fw={700} c="white" tt="uppercase" style={ROTULO}>Nombre</Text>
        </Box>
        <Box style={{ flex: ANCHO_DETALLE, minWidth: 0 }}>
          <Group gap="sm" wrap="nowrap" align="center" w="100%">
            {ROTULOS_COLUMNA.map(({ peso, texto }) => (
              <Box key={texto} style={{ flex: peso, minWidth: 0 }}>
                <Text size="xs" fw={700} c="white" tt="uppercase" truncate style={ROTULO}>
                  {texto}
                </Text>
              </Box>
            ))}
          </Group>
        </Box>
      </Group>

      {conEstrella && <Box w={ANCHO_ESTRELLA} style={{ flexShrink: 0 }} />}
    </Group>
  );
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
  orden, onOrden, criterios, setCriterio, conFavoritos, enCelular,
}: {
  orden: Orden;
  onOrden: (orden: Orden) => void;
  criterios: CriteriosBusqueda;
  setCriterio: <K extends keyof CriteriosBusqueda>(k: K, v: CriteriosBusqueda[K]) => void;
  conFavoritos: boolean;
  enCelular: boolean;
}) {
  /*
    El botón se marca cuando la lista NO está como viene de fábrica, por
    cualquiera de los dos motivos que gobierna este menú.

    Con "Sólo favoritos" ya se marcaba (en dorado), y el razonamiento estaba
    escrito: un filtro que recorta la lista y no se ve en ningún lado es el
    problema por el que los filtros dejaron de estar detrás de un botón. Al
    orden le faltaba lo mismo — no recorta, pero decide qué animales ves
    primero, y alguien que dejó puesto "más jóvenes primero" y vuelve a la
    semana no tiene cómo enterarse de por qué su padrillo viejo no está arriba.
  */
  const ordenCambiado = orden !== ORDEN_POR_DEFECTO;
  const marcado = criterios.soloFavoritos || ordenCambiado;

  const etiqueta = criterios.soloFavoritos
    ? `Ordenar (${LABEL_ORDEN[orden]}) y mostrar. Sólo favoritos activo`
    : `Ordenar: ${LABEL_ORDEN[orden]}`;

  const icono = criterios.soloFavoritos
    ? <IconStarFilled size={20} />
    : <IconArrowsSort size={20} stroke={1.8} />;

  return (
    <Menu shadow="md" position="bottom-end" withArrow>
      <Menu.Target>
        {enCelular ? (
          /* En el celular no hay ancho para el label: el criterio activo se
             lee abriendo el menú, donde va en negrita. Lo que sí se ve de
             afuera es que la lista está tocada — sin eso, un orden puesto no
             tiene ninguna señal en pantalla.

             Sin `size`: el theme le da `xl` (44px) a todo `ActionIcon`, que es
             el mínimo de área de toque de la app. Antes estaba clavado en 36. */
          <ActionIcon
            variant={marcado ? 'light' : 'default'}
            color={criterios.soloFavoritos ? 'dorado.7' : undefined}
            aria-label={etiqueta}
          >
            {icono}
          </ActionIcon>
        ) : (
          /* En escritorio sobra el ancho, así que el orden activo se dice con
             todas las letras en vez de esconderse adentro del menú. */
          <Button
            variant={marcado ? 'light' : 'default'}
            color={criterios.soloFavoritos ? 'dorado.7' : undefined}
            leftSection={icono}
            aria-label={etiqueta}
            style={{ flexShrink: 0 }}
          >
            {LABEL_ORDEN[orden]}
          </Button>
        )}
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
            {/* Los favoritos se guardan en el navegador (`useFavoritos`), no en
                la base: son por DISPOSITIVO. Quien marca cinco animales desde
                el celular y después abre la compu no encuentra ninguno, y la
                lectura natural de eso es "se borraron", no "esto se guarda en
                cada aparato". Se dice acá porque es donde se toca el filtro, y
                también en el vacío de "todavía no marcaste ninguno". */}
            <Text size="xs" c="gray.7" px="sm" pb={6} maw={220}>
              Se guardan en este dispositivo.
            </Text>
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
  seleccion, onAlternarSeleccion, enTarjetas,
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
  // El `?? false` es sólo para el tipo: con un valor inicial y
  // `getInitialValueInEffect: false` el hook siempre devuelve un booleano, pero
  // su firma igual declara `boolean | undefined` y eso se contagia a cualquier
  // prop que lo reciba.
  const enCelular = useMediaQuery('(max-width: 48em)', false, { getInitialValueInEffect: false }) ?? false;
  /*
    Tarjeta o renglón NO es la misma pregunta que celular o escritorio.

    El renglón reparte siete columnas y necesita ~700px. Entre 48em y 62em la
    app ya está en modo escritorio (sidebar de 300px), así que a la lista le
    quedan 430-660px: los rótulos se cortaban en "M… C… EST…" y las columnas
    dejaban de leerse. Hasta 62em —el mismo corte que Inicio y Masivos usan para
    "no entran dos cosas al lado"— cada animal va en tarjeta, y la línea de
    controles (buscador · Filtros · orden) va en su forma compacta por el mismo
    motivo: en 430px, con "Filtros" y "Nombre (A-Z)" escritos, al buscador le
    quedaba lugar para "Buscar por".
  */
  const pantallaAngosta = useMediaQuery('(max-width: 62em)', false, { getInitialValueInEffect: false }) ?? false;
  const tarjetas = enCelular || pantallaAngosta || (enTarjetas ?? false);
  const [filtrosAbiertos, { toggle: alternarFiltros }] = useDisclosure(false);

  const algoAplicado = hayAlgoAplicado(criterios);
  const filtrosPuestos = contarFiltros(criterios);
  const conFavoritos = favoritos !== undefined && onAlternarFavorito !== undefined;
  const enSeleccion = seleccion !== undefined && onAlternarSeleccion !== undefined;

  /*
    Cuánto se está pintando. Vive acá y no en la vista porque es de la lista:
    las dos vistas que montan este componente lo necesitan igual y ninguna de
    las dos tiene por qué enterarse.

    Se reinicia cuando cambian los criterios, comparando el objeto contra el del
    render anterior. `setCriterio` arma uno nuevo en cada cambio, así que la
    comparación por identidad alcanza. Sin esto, alguien que abrió doscientos
    animales y después filtra por potrero se queda con el "Ver más" ya gastado y
    no entiende por qué la lista no crece.

    Va durante el render y no en un efecto: es el patrón de React para ajustar
    estado cuando cambia una prop, y en un efecto se ve un cuadro con la lista
    larga antes de que se recorte.
  */
  const [cuantas, setCuantas] = useState(PASO);
  const [criteriosPrevios, setCriteriosPrevios] = useState(criterios);
  if (criteriosPrevios !== criterios) {
    setCriteriosPrevios(criterios);
    setCuantas(PASO);
  }

  const enPantalla = visibles.slice(0, cuantas);
  const restantes = visibles.length - enPantalla.length;

  const setCriterio = <K extends keyof CriteriosBusqueda>(
    key: K,
    val: CriteriosBusqueda[K],
  ) => onCriterios({ ...criterios, [key]: val });

  const limpiar = () => onCriterios(CRITERIOS_VACIOS);

  return (
    <>
      {/* UNA sola línea de controles, igual en escritorio y en celular:
          buscador · Filtros · orden. Los filtros viven detrás del botón.

          ⚠️ Esto REVIERTE la decisión anterior de tenerlos siempre a la vista
          (pedido de Gero, 20/08/2026). El riesgo de esconderlos es concreto y
          conocido: un filtro puesto que no se ve en ningún lado es cómo se
          termina mirando una lista recortada creyendo que es toda la hacienda.
          Por eso NO alcanza con meterlos en un Collapse — las tres señales de
          abajo son parte del trato y no se pueden sacar:

            1. el botón LLEVA EL CONTADOR de filtros puestos;
            2. el botón se marca en color cuando hay alguno;
            3. debajo queda "N de M coinciden" + "Limpiar todo".

          Si alguna vez se saca una de las tres, hay que volver a mostrar los
          filtros. */}
      <Paper withBorder p={tarjetas ? 'sm' : 'md'} radius="md">
        <Stack gap="sm">
          <Group gap="sm" wrap="nowrap" align="center">
            <Box style={{ flex: 1, minWidth: 0 }}>
              <TextInput
                placeholder={tarjetas ? 'Buscar por nombre o chip' : 'Buscar por nombre o microchip'}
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

            {/* El contador y el color NO son decoración: son lo único que
                avisa de un filtro puesto mientras el panel está cerrado. Ver
                el comentario de arriba. */}
            <Button
              variant={filtrosPuestos > 0 ? 'light' : 'default'}
              leftSection={<IconAdjustmentsHorizontal size={18} />}
              onClick={alternarFiltros}
              aria-expanded={filtrosAbiertos}
              aria-label={filtrosPuestos > 0
                ? `Filtros (${filtrosPuestos} puestos)`
                : 'Filtros'}
              style={{ flexShrink: 0 }}
              px="sm"
            >
              <Group gap={6} wrap="nowrap">
                {/* En el celular el label se cae y queda sólo el ícono con el
                    contador: con "Filtros" escrito, los tres controles no
                    entran en la línea y el buscador se queda sin ancho. Es la
                    única excepción a "ningún ícono va solo" y se compensa con
                    el `aria-label` del botón. */}
                {!tarjetas && <span>Filtros</span>}
                {filtrosPuestos > 0 && (
                  <Badge size="sm" circle variant="filled">{filtrosPuestos}</Badge>
                )}
              </Group>
            </Button>

            {/* El orden va al final de la línea: es de otra naturaleza —no
                recorta la lista, la reacomoda— y ponerlo entre el buscador y
                los filtros lo haría leer como un filtro más. */}
            {orden !== undefined && onOrden !== undefined && (
              <BotonOrden
                orden={orden}
                onOrden={onOrden}
                criterios={criterios}
                setCriterio={setCriterio}
                conFavoritos={conFavoritos}
                enCelular={tarjetas}
              />
            )}
          </Group>

          {/* Los filtros, detrás del botón. El panel arranca cerrado y sólo lo
              gobierna "Filtros" — el orden ya no vive acá adentro, subió a la
              línea de arriba: escondido con los filtros, ordenar por edad
              obligaba a desplegar un panel que no tiene nada que ver. */}
          <Collapse in={filtrosAbiertos}>
            <Box pt="xs">
              {/* Grid con spans y no SimpleGrid: SimpleGrid reparte columnas
                  IGUALES, y con cinco iguales el ancho lo fijaba el filtro más
                  largo ("Yegua receptora") mientras Sexo y Generación se
                  llevaban lo mismo sin necesitarlo — por eso no entraban en una
                  línea. Los pesos salen de `ANCHO_FILTRO`.

                  Los anchos finos arrancan en `lg`: más abajo no hay ancho para
                  siete controles por angostos que se los haga, así que se apilan
                  de a tres (`xs`) y de a uno en el celular. */}
              <Grid columns={COLUMNAS_FILTROS} gutter="sm">
                {/* El nombre del filtro va DENTRO, como placeholder, y no
                    arriba en una etiqueta: la fila baja de dos alturas a una y
                    los cinco filtros quedan alineados con el buscador.

                    Cada uno lleva `aria-label` con el mismo texto porque el
                    placeholder desaparece en cuanto se elige un valor: sin eso,
                    un lector de pantalla anuncia "Yegua" sin decir nunca de qué
                    filtro se trata. */}
                <Grid.Col span={spanFiltro(ANCHO_FILTRO.categoria, tarjetas)}>
                  <Select
                    placeholder="Categoría"
                    aria-label="Filtrar por categoría"
                    clearable
                    data={CATEGORIAS.map((c) => ({ value: c, label: LABEL_CATEGORIA[c] }))}
                    value={criterios.categoria}
                    onChange={(v) => setCriterio('categoria', v as CategoriaCaballo | null)}
                  />
                </Grid.Col>

                {/* Condición y Motivo de baja comparten el lugar: las dos dicen
                    en qué estado está el animal y ninguna vista muestra las dos.
                    La condición sólo tiene sentido en la hacienda activa — en el
                    historial es de cuando el animal todavía estaba, y filtrar
                    por ella ahí no separa nada útil. El "Sin novedad" del final
                    es el complemento que hace útil al filtro: sin él se puede
                    pedir "los enfermos" pero no "los que están bien". */}
                <Grid.Col span={spanFiltro(ANCHO_FILTRO.condicion, tarjetas)}>
                  {conMotivoBaja ? (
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
                  ) : (
                    <Select
                      placeholder="Condición"
                      aria-label="Filtrar por condición"
                      clearable
                      data={[
                        ...CONDICIONES.map((c) => ({
                          value: c,
                          label: LABEL_CONDICION[c],
                        })),
                        { value: SIN_NOVEDAD, label: 'Sin novedad' },
                      ]}
                      value={criterios.condicion}
                      onChange={(v) => setCriterio(
                        'condicion',
                        v as CondicionCaballo | typeof SIN_NOVEDAD | null,
                      )}
                    />
                  )}
                </Grid.Col>

                {/* Estado reproductivo. El "Sin registro" del final es lo que
                    hace útil al filtro: "las yeguas que faltan revisar" es la
                    lista con la que se sale a trabajar, y sin esa opción no se
                    puede pedir de ninguna forma. Es el mismo papel que juega
                    "Sin novedad" en el filtro de condición, pero significa otra
                    cosa —allá el vacío es "está sana", acá es "nadie la
                    revisó"— y por eso se llama distinto. */}
                <Grid.Col span={spanFiltro(ANCHO_FILTRO.reproductivo, tarjetas)}>
                  <Select
                    placeholder="Estado reprod."
                    aria-label="Filtrar por estado reproductivo"
                    clearable
                    data={[
                      ...ESTADOS_REPRODUCTIVOS.map((e) => ({
                        value: e,
                        label: LABEL_ESTADO_REPRODUCTIVO[e],
                      })),
                      { value: SIN_REGISTRO, label: 'Sin registro' },
                    ]}
                    value={criterios.estadoReproductivo}
                    onChange={(v) => setCriterio(
                      'estadoReproductivo',
                      v as EstadoReproductivo | typeof SIN_REGISTRO | null,
                    )}
                  />
                </Grid.Col>

                <Grid.Col span={spanFiltro(ANCHO_FILTRO.potrero, tarjetas)}>
                  <Select
                    placeholder="Potrero"
                    aria-label="Filtrar por potrero"
                    clearable
                    disabled={potreros.length === 0}
                    data={potreros}
                    value={criterios.potreroId}
                    onChange={(v) => setCriterio('potreroId', v)}
                  />
                </Grid.Col>

                {/* Sólo la LETRA en las opciones, no "A — Muy buena": el
                    desplegable es el más angosto de la fila y la descripción
                    completa lo obligaría a ser el más ancho. La descripción vive
                    en el alta y en la ficha, que es donde se elige. */}
                <Grid.Col span={spanFiltro(ANCHO_FILTRO.calificacion, tarjetas)}>
                  <Select
                    placeholder="Calif."
                    aria-label="Filtrar por calificación"
                    clearable
                    data={[
                      ...CALIFICACIONES.map((c) => ({ value: c, label: c })),
                      { value: SIN_REGISTRO, label: 'Sin calificar' },
                    ]}
                    value={criterios.calificacion}
                    onChange={(v) => setCriterio(
                      'calificacion',
                      v as Calificacion | typeof SIN_REGISTRO | null,
                    )}
                  />
                </Grid.Col>

                <Grid.Col span={spanFiltro(ANCHO_FILTRO.sexo, tarjetas)}>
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
                </Grid.Col>

                <Grid.Col span={spanFiltro(ANCHO_FILTRO.generacion, tarjetas)}>
                  <Select
                    placeholder="Generación"
                    aria-label="Filtrar por generación"
                    clearable
                    disabled={generaciones.length === 0}
                    data={generaciones}
                    value={criterios.generacion}
                    onChange={(v) => setCriterio('generacion', v)}
                  />
                </Grid.Col>
              </Grid>
            </Box>
          </Collapse>

          {algoAplicado && (
            <Group justify="space-between" align="center">
              {/* Sólo cuando hay algo aplicado: sin filtros, "42 de 42" es
                  ruido.

                  Dice "coinciden" y ya no "Mostrando": desde que la lista pinta
                  de a `PASO`, cuántos coinciden con el filtro y cuántos están
                  dibujados son dos números distintos. El de abajo, al pie de la
                  lista, es el que habla de lo que se ve. */}
              <Text size="sm" c="dimmed">
                {loading ? '' : `${visibles.length} de ${caballos.length} coinciden.`}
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
            <Text c="dimmed" ta="center" maw={420}>
              {criterios.soloFavoritos && favoritos?.length === 0
                ? 'Todavía no marcaste ningún animal como favorito. Tocá la estrella de un animal para fijarlo arriba. Se guardan en este dispositivo.'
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
        <>
        {/* Los rótulos van sólo en escritorio, donde la fila es un renglón de
            columnas. En el celular cada animal es una tarjeta y no hay nada
            que rotular. */}
        {!tarjetas && (
          <EncabezadoColumnas conSeleccion={enSeleccion} conEstrella={conFavoritos} />
        )}
        {/* Compacta SÓLO en escritorio, donde la fila es un renglón de una
            planilla y el aire entre filas es lo único que sobra. En el celular
            cada animal es una tarjeta de varias líneas: pegadas se leen como un
            bloque solo y el dedo toca la equivocada. */}
        <Lista compacta={!tarjetas}>
          {/* Lo esencial de un vistazo: el nombre en negrita arriba y, debajo,
              microchip / categoría / estado / generación / lote / potrero
              repartidos a lo ancho como columnas. La genealogía vive en la
              ficha.

              Sin punto medio entre campos: con el ancho repartido, lo que
              separa una columna de la siguiente es el espacio, y un separador
              dibujado sólo agregaría ruido. */}
          {enPantalla.map((c) => {
            const favorito = favoritos?.includes(c.id) ?? false;
            const marcado = seleccion?.includes(c.id) ?? false;

            /*
              En modo selección el checkbox ocupa el lugar de la estrella como
              gesto principal de la fila: TODA la fila marca y desmarca, en vez
              de abrir la ficha.

              La estrella se esconde mientras dura la selección. Con las dos
              cosas juntas, la misma fila tendría dos acciones distintas a
              milímetros de distancia y el error costaría marcar como favorito a
              un animal que sólo querías mover.
            */
            const casilla = enSeleccion ? (
              <Checkbox
                size={SIZE_CHECKBOX}
                radius="sm"
                checked={marcado}
                onChange={() => onAlternarSeleccion!(c.id)}
                aria-label={marcado
                  ? `Quitar a ${c.nombre} de la selección`
                  : `Seleccionar a ${c.nombre}`}
              />
            ) : undefined;

            // Un campo sin valor deja su columna VACÍA en vez de desaparecer:
            // si se cayera, las columnas de esa fila arrancarían corridas
            // respecto de las de arriba y se perdería la lectura de tabla.
            // Pasa de verdad: el microchip es obligatorio en las altas nuevas,
            // pero los animales cargados antes de esa regla pueden no tenerlo.
            const campos = [
              {
                peso: ANCHO_CAMPO.microchip,
                // Sólo los últimos cuatro (ver `microchipCorto`). El `title`
                // deja el chip completo a un hover de distancia: recortarlo es
                // para que la fila se lea, no para esconder el dato.
                nodo: c.microchip
                  ? <span title={c.microchip}>{microchipCorto(c.microchip)}</span>
                  : null,
              },
              { peso: ANCHO_CAMPO.tipo, nodo: textoCategoria(c.categoria) },
              {
                peso: ANCHO_CAMPO.estado,
                // Muestra las CONDICIONES si el animal tiene (enfermo,
                // lesionado, preñada) y el estado si no. Ver `badgesDeEstado`.
                nodo: <BadgesEstado caballo={c} tope={MAX_BADGES_EN_FILA} />,
              },
              // Un código corto que el usuario tipea a mano ("P-24"): va tal
              // cual, sin etiqueta que traducir.
              { peso: ANCHO_CAMPO.generacion, nodo: c.generacion ?? null },
              // El nombre se resuelve contra la tabla (join), no se guarda
              // copiado: si al lote le corrigen el nombre, la fila lo dice bien
              // sola. Sin lote la columna queda VACÍA como cualquier otra —no
              // va "Sin lote", que sería ruido en la columna más repetida.
              { peso: ANCHO_CAMPO.lote, nodo: c.lote?.nombre ?? null },
              { peso: ANCHO_CAMPO.potrero, nodo: c.potrero?.nombre ?? null },
            ];

            /*
              `derecha` y no `fin`: la estrella es una acción, no un dato de la
              fila, y tocarla NO tiene que abrir la ficha.

              SIN `size`: el theme le da `xl` (44px) a todo `ActionIcon`, que es
              el piso de área de toque de la app. Antes estaba bajado a `md`
              (28px) en escritorio y `lg` (34px) en el celular — los dos por
              debajo del mínimo, y en el peor lugar posible: pegada al borde de
              una fila que entera abre la ficha, así que errarle no es "no pasó
              nada", es "se me abrió otra pantalla".
            */
            const estrella = conFavoritos && !enSeleccion ? (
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
                  ? <IconStarFilled size={tarjetas ? 22 : 20} />
                  : <IconStar size={tarjetas ? 22 : 20} stroke={1.8} />}
              </ActionIcon>
            ) : undefined;

            // EN CELULAR los mismos datos van en las cuatro esquinas de una
            // tarjeta: nombre y tipo arriba, microchip y potrero abajo, y el
            // estado en el medio. En un renglón de cinco columnas cada una
            // queda en ~60px y el microchip —que son quince dígitos— se corta
            // justo cuando más se lo necesita, buscando un animal a campo.
            // En modo selección la fila marca en vez de abrir la ficha: es UN
            // solo gesto por fila, el que corresponde al modo en el que estás.
            const alClic = enSeleccion
              ? () => onAlternarSeleccion!(c.id)
              : () => onVerFicha(c.id);

            if (tarjetas) {
              return (
                <ItemLista
                  key={c.id}
                  enTarjeta
                  primario={c.nombre}
                  izquierda={casilla}
                  fin={(
                    <Text size="sm" c="dimmed">{textoCategoria(c.categoria)}</Text>
                  )}
                  derecha={estrella}
                  badges={(
                    // Sin tope: la tarjeta apila y no hay renglón que romper.
                    <BadgesEstado caballo={c} size="sm" />
                  )}
                  secundario={microchipCorto(c.microchip) ?? undefined}
                  terciario={c.potrero?.nombre
                    ? <Badge color="marino" variant="outline" size="sm">{c.potrero.nombre}</Badge>
                    : undefined}
                  onClick={alClic}
                />
              );
            }

            return (
              <ItemLista
                key={c.id}
                primario={c.nombre}
                enLinea
                izquierda={casilla}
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
                onClick={alClic}
                derecha={estrella}
              />
            );
          })}
        </Lista>

        {/*
          Cuánto se está viendo, siempre que haya más de una tanda. Sin ese
          número, una lista cortada se lee como toda la hacienda — que es
          exactamente lo que la vista se cuida de no decir con el conteo grande
          de arriba.

          Mismos dos botones que el Registro de actividad: el de a pasos y el
          que abre todo de una, diciendo cuántos son ANTES de abrirlos.
        */}
        {visibles.length > PASO && (
          <Stack align="center" gap="xs" pt="xs">
            <Text size="sm" c="dimmed">
              Mostrando {enPantalla.length} de {visibles.length} animales
            </Text>
            {restantes > 0 && (
              <Group gap="sm" justify="center" w={tarjetas ? '100%' : undefined}>
                <Button
                  variant="default"
                  style={tarjetas ? { flex: 1 } : undefined}
                  onClick={() => setCuantas((n) => n + PASO)}
                >
                  Ver {Math.min(PASO, restantes)} más
                </Button>
                <Button
                  variant="light"
                  style={tarjetas ? { flex: 1 } : undefined}
                  onClick={() => setCuantas(visibles.length)}
                >
                  Ver todos ({visibles.length})
                </Button>
              </Group>
            )}
          </Stack>
        )}
        </>
      )}
    </>
  );
}

export default ListadoCaballos;
