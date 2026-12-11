import Cargando from './Cargando';
import { useState } from 'react';
import type { ReactNode } from 'react';
import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Checkbox,
  Divider,
  Group,
  Menu,
  Modal,
  MultiSelect,
  Paper,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  ThemeIcon,
} from '@mantine/core';
import {
  IconAdjustmentsHorizontal,
  IconArrowsSort,
  IconChevronDown,
  IconChevronUp,
  IconFilterOff,
  IconMapPin,
  IconSearch,
  IconStar,
  IconStarFilled,
  IconTag,
  IconX,
} from '@tabler/icons-react';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import { DatePickerInput } from '@mantine/dates';
import dayjs from 'dayjs';
import ItemLista, { Lista } from './ItemLista';
import Planilla from './Planilla';
import {
  LABEL_CATEGORIA,
  textoCategoria,
  textoTipo,
  LABEL_CONDICION,
  LABEL_ESTADO_REPRODUCTIVO,
  LABEL_ESTADO,
  badgesDeEstado,
  sinNovedad,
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
  opcionesDeLote,
  opcionesDePotrero,
  opcionesDeVinculo,
} from '../busqueda';
import type { CriteriosBusqueda, Orden } from '../busqueda';
import { CATEGORIAS, CONDICIONES, ESTADOS_REPRODUCTIVOS } from '../validaciones';
import { CALIFICACIONES, ESTADOS_INACTIVOS } from '../types';
import type {
  Caballo, Calificacion, CategoriaCaballo, CondicionCaballo, EstadoCaballo,
  EstadoReproductivo, SexoCaballo,
} from '../types';

/**
 * Cuántos badges de estado entran en una celda de la tabla.
 *
 * Un animal puede estar preñado, enfermo y lesionado a la vez: tres badges no
 * entran en la columna sin estirar la tabla, y dejar que se corten solos
 * esconde justo el dato que hay que ver. Con el tope, los que no entran se
 * anuncian con un "+N" — la tarjeta y la ficha los muestran todos.
 *
 * Van los DOS primeros y no dos cualesquiera porque `badgesDeEstado` devuelve
 * la lista ordenada por urgencia: lo que queda afuera es siempre lo menos
 * urgente.
 */
const MAX_BADGES_EN_FILA = 2;

/**
 * El checkbox de selección. 26px de cuadrito: la fila entera (o la tarjeta)
 * también marca, así que el área de toque real es la fila, no el cuadrito.
 */
const SIZE_CHECKBOX = '1.625rem';

/**
 * De a cuántos animales se pinta.
 *
 * Misma razón que el "Ver más" del Registro de actividad: la lista crece con el
 * campo y pintar cuatrocientas filas con badges adentro se nota al scrollear y
 * en cada tecla del buscador, justo en el teléfono con el que se usa a campo.
 *
 * Es más alto que el paso del registro (10) a propósito: el registro se lee de
 * arriba hacia abajo y lo que importa es lo último, mientras que la hacienda se
 * recorre buscando un animal — cortar demasiado corto obliga a paginar para
 * algo que se resuelve mirando.
 */
const PASO = 25;

/**
 * Por debajo de este ancho la tabla scrollea de costado ADENTRO de su tarjeta.
 * Es el ancho al que entran las ocho columnas sin cortar los badges.
 */
const ANCHO_MINIMO_TABLA = 900;

/** Qué decir cuando no hay NINGÚN animal en el listado (sin filtros). */
export interface VacioListado {
  titulo: string;
  texto?: string;
  icono?: ReactNode;
  /** El camino para salir del vacío: "Cargar un animal", "Agregar animales". */
  accion?: ReactNode;
}

interface Props {
  /**
   * La lista YA acotada al listado que se muestra (hacienda activa o
   * archivados), SIN filtrar. Se usa para las opciones de los selects y para
   * el "de N".
   */
  caballos: Caballo[];
  /**
   * Lo que efectivamente se dibuja: ya filtrado y ordenado por la vista.
   *
   * El pipeline vive en la vista y no acá porque el botón de informe necesita
   * exactamente esta lista: el Excel exporta lo que se está viendo, y si el
   * filtrado quedara encerrado en este componente la vista no tendría de dónde
   * sacarlo.
   */
  visibles: Caballo[];
  criterios: CriteriosBusqueda;
  onCriterios: (criterios: CriteriosBusqueda) => void;
  loading: boolean;
  /**
   * Es el ARCHIVO (los dados de baja): suma el filtro de motivo de baja en el
   * lugar del de condición, y la tabla cambia lote y potrero —que de un
   * animal vendido ya no dicen nada— por el detalle de la baja.
   */
  conMotivoBaja?: boolean;
  /**
   * Qué decir cuando no hay NINGÚN animal en el listado. No se comparte con
   * el vacío de búsqueda: "no hay animales" y "ninguno coincide" son cosas
   * distintas y confundirlas hace creer que se perdieron los datos.
   */
  vacio: VacioListado;
  onVerFicha: (id: string) => void;

  /** Con esto aparece el botón de ordenar. Sin esto, la lista va como llega. */
  orden?: Orden;
  onOrden?: (orden: Orden) => void;
  /**
   * Con esto aparece la estrella de favoritos en cada fila. No se ofrece en el
   * archivo: fijar arriba un animal vendido no le sirve a nadie.
   */
  favoritos?: string[];
  onAlternarFavorito?: (caballoId: string) => void;

  /**
   * Los ids marcados para una acción en lote, o `undefined` si la vista no
   * ofrece selección.
   *
   * Vive en la VISTA y no acá por lo mismo que los criterios: la barra de
   * acciones y el modal de mover son de la vista, y la lista sólo dibuja los
   * checkboxes.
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
   * en una columna de 7/12 al lado del formulario, y ahí la tabla de ocho
   * columnas quedaba en ~440px. El ancho de la VENTANA no lo sabe, el que
   * monta la lista sí.
   */
  enTarjetas?: boolean;
}

/**
 * Los badges de estado de un animal, con tope opcional.
 *
 * Existe como componente y no como un `.map()` suelto porque lo usan la fila
 * de la tabla y la tarjeta del celular con reglas distintas —una corta en dos,
 * la otra los muestra todos— y son las dos únicas diferencias: el color, el
 * texto y el orden salen igual de `badgesDeEstado`.
 */
function BadgesEstado({
  caballo, tope, size,
}: {
  caballo: Caballo;
  /** Sin tope, van todos. */
  tope?: number;
  size?: 'sm';
}) {
  // Sin nada que decir, texto gris y no el badge "Activo" (ver `sinNovedad`).
  if (sinNovedad(caballo)) {
    return <Text size="sm" c="dimmed" style={{ whiteSpace: 'nowrap' }}>Sin novedad</Text>;
  }
  const todos = badgesDeEstado(caballo);
  const visibles = tope ? todos.slice(0, tope) : todos;
  const ocultos = todos.length - visibles.length;

  return (
    <Group gap={4} wrap={tope ? 'nowrap' : 'wrap'}>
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
 * Dónde está el animal y en qué grupo, como badges con ícono.
 *
 * Igual que en RodeoControl: el potrero en VERDE con el pin, el lote en UVA
 * con la etiqueta. Los dos colores son exclusivos de estos dos datos —ningún
 * badge de estado va en contorno verde ni en uva—, así el ojo los encuentra en
 * la misma vertical sin leer, y nunca se confunden con un estado del animal.
 * Sin mayúsculas forzadas: es un nombre que puso el usuario, no un estado.
 */
function BadgePotrero({ nombre, size }: { nombre: string; size?: 'sm' }) {
  return (
    <Badge
      variant="outline"
      color="verde.7"
      size={size}
      leftSection={<IconMapPin size={12} />}
      style={{ textTransform: 'none' }}
    >
      {nombre}
    </Badge>
  );
}

function BadgeLote({ nombre, size }: { nombre: string; size?: 'sm' }) {
  return (
    <Badge
      variant="outline"
      color="grape"
      size={size}
      leftSection={<IconTag size={12} />}
      style={{ textTransform: 'none' }}
    >
      {nombre}
    </Badge>
  );
}

/**
 * El botón que ordena la lista y filtra por favoritos.
 *
 * Está extraído porque cambia de forma según el ancho: en escritorio lleva el
 * orden activo escrito, y en el celular es un cuadrado de 44px que se marca
 * cuando la lista no está como viene de fábrica.
 */
function BotonOrden({
  orden, onOrden, criterios, setCriterio, conFavoritos, compacto,
}: {
  orden: Orden;
  onOrden: (orden: Orden) => void;
  criterios: CriteriosBusqueda;
  setCriterio: <K extends keyof CriteriosBusqueda>(k: K, v: CriteriosBusqueda[K]) => void;
  conFavoritos: boolean;
  compacto: boolean;
}) {
  /*
    El botón se marca cuando la lista NO está como viene de fábrica, por
    cualquiera de los dos motivos que gobierna este menú: el orden no recorta,
    pero decide qué animales ves primero, y alguien que dejó puesto "más
    jóvenes primero" y vuelve a la semana no tiene cómo enterarse de por qué su
    padrillo viejo no está arriba.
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
        {compacto ? (
          /* Ícono sin texto, a propósito (como la campana y la cuenta del
             header): en el celular el buscador y "Filtros" se llevan la
             línea. Lo que dice el texto lo dice el estado: se marca cuando el
             orden no es el de siempre y pasa a estrella dorada con "Sólo
             favoritos". */
          <ActionIcon
            variant={marcado ? 'light' : 'default'}
            color={criterios.soloFavoritos ? 'dorado.7' : undefined}
            aria-label={etiqueta}
          >
            {icono}
          </ActionIcon>
        ) : (
          /* Con la flecha de un desplegable: abre una lista de opciones,
             igual que los Select de al lado, y no hace nada por sí solo. */
          <Button
            variant={marcado ? 'light' : 'default'}
            color={criterios.soloFavoritos ? 'dorado.7' : undefined}
            leftSection={icono}
            rightSection={<IconChevronDown size={16} />}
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

        {/* Separado del orden y bajo su propio título: éste SÍ recorta la
            lista, y mezclarlo con los tres de arriba lo haría leer como una
            cuarta forma de ordenar. */}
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
                la base: son por DISPOSITIVO. Se dice acá porque es donde se
                toca el filtro, y también en el vacío de "todavía no marcaste
                ninguno". */}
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
 * Buscador + filtros + lista de animales. Lo comparten Hacienda Activa y su
 * archivo, la ficha del lote y Eventos Masivos: el mismo animal se busca igual
 * en todas.
 *
 * El formato es el de la Hacienda de RodeoControl (pedido de Gero, 26/11/2026):
 *
 *   · en ESCRITORIO, los filtros a la vista y con su rótulo, en una caja gris
 *     arriba de una TABLA;
 *   · en el CELULAR (y donde la lista no tiene ancho), el buscador y un botón
 *     "Filtros" que abre los filtros en una ventana, arriba de TARJETAS.
 */
function ListadoCaballos({
  caballos, visibles, criterios, onCriterios, loading, conMotivoBaja,
  vacio, onVerFicha, orden, onOrden, favoritos, onAlternarFavorito,
  seleccion, onAlternarSeleccion, enTarjetas,
}: Props) {
  // Las opciones salen de los animales que se están mirando: no tiene sentido
  // ofrecer un potrero que sólo tienen animales dados de baja mientras estás
  // en la hacienda activa, ni una generación que devolvería cero.
  const potreros = opcionesDePotrero(caballos);
  const lotes = opcionesDeLote(caballos);
  const generaciones = opcionesDeGeneracion(caballos);
  const padres = opcionesDeVinculo(caballos, 'padre');
  const madres = opcionesDeVinculo(caballos, 'madre');

  /*
    Tabla o tarjetas.

    La tabla tiene ocho columnas y necesita ~900px para que los badges no se
    corten. Arriba de 48em la app ya muestra el sidebar (300px), así que recién
    desde ~75em de ventana le queda ese ancho a la lista: hasta ahí, tarjetas.
    `getInitialValueInEffect: false` mide en el primer render: con el valor por
    defecto se pinta una vez la tabla y después salta a tarjetas, un parpadeo en
    toda la lista cada vez que se entra. La app no tiene SSR, así que medir de
    entrada no puede desincronizarse con nada.
  */
  const pantallaAngosta = useMediaQuery('(max-width: 75em)', false, { getInitialValueInEffect: false }) ?? false;
  const tarjetas = pantallaAngosta || (enTarjetas ?? false);
  const [filtrosAbiertos, { open: abrirFiltros, close: cerrarFiltros }] = useDisclosure(false);

  const algoAplicado = hayAlgoAplicado(criterios);
  // Sin "Sólo favoritos": ése vive en el menú de orden, no en la ventana de
  // filtros, y contarlo acá haría que el botón diga "Filtros (1)" y adentro no
  // haya ninguno puesto. Ya tiene su propia señal: el botón de orden en dorado.
  const filtrosPuestos = contarFiltros(criterios) - (criterios.soloFavoritos ? 1 : 0);
  // Los filtros del segundo renglón de escritorio que están puestos.
  const extrasPuestos = [
    criterios.estadoReproductivo, criterios.loteId, criterios.calificacion,
    criterios.sexo, criterios.padre, criterios.madre,
  ].filter((v) => v !== null).length
    + (criterios.generaciones.length > 0 ? 1 : 0)
    + (criterios.nacidoDesde || criterios.nacidoHasta ? 1 : 0);
  // Arranca abierto si ya hay alguno puesto: plegado, lo primero que se ve de
  // la lista sería un recorte sin el filtro que lo explica.
  const [masFiltros, setMasFiltros] = useState(extrasPuestos > 0);
  const conFavoritos = favoritos !== undefined && onAlternarFavorito !== undefined;
  const enSeleccion = seleccion !== undefined && onAlternarSeleccion !== undefined;

  /*
    Cuánto se está pintando. Se reinicia cuando cambian los criterios,
    comparando el objeto contra el del render anterior: sin esto, alguien que
    abrió doscientos animales y después filtra por potrero se queda con el "Ver
    más" ya gastado y no entiende por qué la lista no crece.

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
  /** Saca los filtros pero deja lo escrito en el buscador. */
  const limpiarFiltros = () => onCriterios({ ...CRITERIOS_VACIOS, texto: criterios.texto });

  /*
    Los doce filtros, UNA sola vez. Se dibujan en dos lugares —la grilla de
    escritorio y la ventana del celular— y con el markup duplicado cualquier
    cambio habría que hacerlo dos veces y las dos versiones se irían separando.

    Cada uno lleva su `label` arriba, como en RodeoControl: con un valor elegido
    el placeholder desaparece, y "Hembra" o "Norte" solos no dicen qué filtro
    es. El orden es categoría · condición · potrero · estado reproductivo ·
    lote · calificación · sexo · generación · padre · madre · nacidos entre.
    En el archivo, "Motivo de baja"
    ocupa el lugar de la condición: las dos dicen en qué estado está el animal
    y ninguna vista muestra las dos.

    Van partidos en dos: los tres primeros comparten el renglón del buscador
    en escritorio y los otros ocho quedan PLEGADOS ("Más filtros"), en dos
    renglones de cuatro. El potrero va arriba (10/12/2026): es la pregunta que
    más se hace parado en el campo. En la ventana del celular van todos
    seguidos.
  */
  const filtrosPrincipales = (
    <>
      <Select
        label="Categoría"
        placeholder="Todas"
        clearable
        data={CATEGORIAS.map((c) => ({ value: c, label: LABEL_CATEGORIA[c] }))}
        value={criterios.categoria}
        onChange={(v) => setCriterio('categoria', v as CategoriaCaballo | null)}
      />
      {conMotivoBaja ? (
        <Select
          label="Motivo de baja"
          placeholder="Todos"
          clearable
          data={ESTADOS_INACTIVOS.map((e) => ({ value: e, label: LABEL_ESTADO[e] }))}
          value={criterios.estado}
          onChange={(v) => setCriterio('estado', v as EstadoCaballo | null)}
        />
      ) : (
        // El "Sin novedad" del final es el complemento que hace útil al
        // filtro: sin él se puede pedir "los enfermos" pero no "los que están
        // bien".
        <Select
          label="Condición"
          placeholder="Todas"
          clearable
          data={[
            ...CONDICIONES.map((c) => ({ value: c, label: LABEL_CONDICION[c] })),
            { value: SIN_NOVEDAD, label: 'Sin novedad' },
          ]}
          value={criterios.condicion}
          onChange={(v) => setCriterio(
            'condicion',
            v as CondicionCaballo | typeof SIN_NOVEDAD | null,
          )}
        />
      )}
      <Select
        label="Potrero"
        placeholder="Todos"
        clearable
        disabled={potreros.length === 0}
        data={potreros}
        value={criterios.potreroId}
        onChange={(v) => setCriterio('potreroId', v)}
      />
    </>
  );

  /* Los otros ocho: en escritorio van plegados, en dos renglones de cuatro. */
  const filtrosExtra = (
    <>
      {/* "Sin registro" es lo que hace útil al filtro: "las yeguas que faltan
          revisar" es la lista con la que se sale a trabajar. Se ofrece también
          en el archivo: es el último estado conocido de la yegua. */}
      <Select
        label="Estado reproductivo"
        placeholder="Todos"
        clearable
        data={[
          ...ESTADOS_REPRODUCTIVOS.map((e) => ({ value: e, label: LABEL_ESTADO_REPRODUCTIVO[e] })),
          { value: SIN_REGISTRO, label: 'Sin registro' },
        ]}
        value={criterios.estadoReproductivo}
        onChange={(v) => setCriterio(
          'estadoReproductivo',
          v as EstadoReproductivo | typeof SIN_REGISTRO | null,
        )}
      />
      {/* El lote es la otra columna de "dónde/con quién anda": la tabla lo
          muestra y hasta el 10/12/2026 no había cómo pedir "las yeguas de
          cría" sin ir a Lotes. */}
      <Select
        label="Lote"
        placeholder="Todos"
        clearable
        disabled={lotes.length === 0}
        data={lotes}
        value={criterios.loteId}
        onChange={(v) => setCriterio('loteId', v)}
      />
      <Select
        label="Calificación"
        placeholder="Todas"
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
      {/* Varias a la vez (11/12/2026): "los hijos de Suspiro nacidos en el
          23, 24 y 25" es la consulta tipo del relevamiento. El placeholder
          se va con la primera elegida: las elegidas ya dicen el filtro. */}
      <MultiSelect
        label="Generación"
        placeholder={criterios.generaciones.length === 0 ? 'Todas' : undefined}
        clearable
        disabled={generaciones.length === 0}
        data={generaciones}
        value={criterios.generaciones}
        onChange={(v) => setCriterio('generaciones', v)}
      />
      {/* Padre y madre: los que tienen hijos a la vista, del campo o de
          afuera ("(otro campo)"). Con buscador: un haras puede tener
          decenas de padrillos usados. */}
      <Select
        label="Padre"
        placeholder="Todos"
        clearable
        searchable
        nothingFoundMessage="Ningún padre con ese nombre"
        disabled={padres.length === 0}
        data={padres}
        value={criterios.padre}
        onChange={(v) => setCriterio('padre', v)}
      />
      <Select
        label="Madre"
        placeholder="Todas"
        clearable
        searchable
        nothingFoundMessage="Ninguna madre con ese nombre"
        disabled={madres.length === 0}
        data={madres}
        value={criterios.madre}
        onChange={(v) => setCriterio('madre', v)}
      />
      {/* UN control para las dos puntas: con dos campos sueltos el segundo
          renglón pasaba de cuatro y se desarmaba la grilla. Elegir sólo el
          primer día es "nacidos desde". Los que no tienen fecha de
          nacimiento no entran: no se sabe si nacieron en el rango. */}
      <DatePickerInput
        type="range"
        label="Nacidos entre"
        placeholder="Cualquier fecha"
        clearable
        allowSingleDateInRange
        valueFormat="DD/MM/YYYY"
        maxDate={new Date()}
        value={[
          criterios.nacidoDesde ? dayjs(criterios.nacidoDesde).toDate() : null,
          criterios.nacidoHasta ? dayjs(criterios.nacidoHasta).toDate() : null,
        ]}
        onChange={([desde, hasta]) => onCriterios({
          ...criterios,
          nacidoDesde: desde ? dayjs(desde).format('YYYY-MM-DD') : null,
          nacidoHasta: hasta ? dayjs(hasta).format('YYYY-MM-DD') : null,
        })}
      />
    </>
  );

  const buscador = (conRotulo: boolean) => (
    <TextInput
      label={conRotulo ? 'Buscar' : undefined}
      // En el celular el buscador comparte la línea con "Filtros" y el orden y
      // le quedan ~110px: cualquier frase se corta a la mitad ("Nombre o ch").
      // "Buscar" entra entero, y qué se busca lo dice el `aria-label`.
      placeholder={conRotulo ? 'Nombre o microchip' : 'Buscar'}
      aria-label="Buscar animal por nombre o microchip"
      leftSection={<IconSearch size={18} />}
      value={criterios.texto}
      onChange={(e) => setCriterio('texto', e.currentTarget.value)}
      style={conRotulo ? undefined : { flex: 1, minWidth: 0 }}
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
  );

  const botonOrden = orden !== undefined && onOrden !== undefined ? (
    <BotonOrden
      orden={orden}
      onOrden={onOrden}
      criterios={criterios}
      setCriterio={setCriterio}
      conFavoritos={conFavoritos}
      compacto={tarjetas}
    />
  ) : null;

  /** Qué pasa al tocar una fila o una tarjeta, según el modo. */
  const alClic = (c: Caballo) => (enSeleccion
    ? () => onAlternarSeleccion!(c.id)
    : () => onVerFicha(c.id));

  const casilla = (c: Caballo) => {
    if (!enSeleccion) return undefined;
    const marcado = seleccion!.includes(c.id);
    return (
      <Checkbox
        size={SIZE_CHECKBOX}
        radius="sm"
        checked={marcado}
        onChange={() => onAlternarSeleccion!(c.id)}
        aria-label={marcado
          ? `Quitar a ${c.nombre} de la selección`
          : `Seleccionar a ${c.nombre}`}
      />
    );
  };

  /*
    La estrella se esconde mientras dura la selección: con las dos cosas
    juntas, la misma fila tendría dos acciones distintas a milímetros y el
    error costaría marcar como favorito a un animal que sólo querías mover.

    SIN `size`: el theme le da `xl` (44px) a todo `ActionIcon`, que es el piso
    de área de toque de la app.
  */
  const estrella = (c: Caballo) => {
    if (!conFavoritos || enSeleccion) return undefined;
    const favorito = favoritos!.includes(c.id);
    return (
      <ActionIcon
        variant="subtle"
        color={favorito ? 'dorado.6' : 'gray'}
        onClick={(e) => { e.stopPropagation(); onAlternarFavorito!(c.id); }}
        aria-label={favorito ? `Quitar a ${c.nombre} de favoritos` : `Fijar a ${c.nombre} arriba`}
        aria-pressed={favorito}
      >
        {favorito ? <IconStarFilled size={20} /> : <IconStar size={20} stroke={1.8} />}
      </ActionIcon>
    );
  };

  /** La celda sin dato lleva un guión: vacía se lee como que no cargó. */
  const sinDato = <Text size="sm" c="dimmed">—</Text>;

  const tabla = (
    <Planilla minWidth={ANCHO_MINIMO_TABLA}>
      <Table.Thead>
        <Table.Tr>
          {enSeleccion && <Table.Th w={52} aria-label="Selección" />}
          <Table.Th>Nombre</Table.Th>
          <Table.Th>Categoría</Table.Th>
          <Table.Th>Tipo</Table.Th>
          <Table.Th>{conMotivoBaja ? 'Motivo' : 'Estado'}</Table.Th>
          <Table.Th>Generación</Table.Th>
          {conMotivoBaja ? (
            <Table.Th>Detalle de la baja</Table.Th>
          ) : (
            <>
              <Table.Th>Lote</Table.Th>
              <Table.Th>Potrero</Table.Th>
            </>
          )}
          {conFavoritos && !enSeleccion && <Table.Th w={60} aria-label="Favorito" />}
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {enPantalla.map((c) => (
          <Table.Tr
            key={c.id}
            data-clickeable
            onClick={alClic(c)}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alClic(c)(); }
            }}
          >
            {enSeleccion && (
              <Table.Td onClick={(e) => e.stopPropagation()}>{casilla(c)}</Table.Td>
            )}
            {/* El nombre arriba y, debajo, los últimos cuatro del chip: el
                mismo armado que la caravana + EID de RodeoControl. La columna
                aparte del chip ocupaba ancho para cinco caracteres. El "…" no
                es decoración (ver `microchipCorto`) y el completo queda en el
                `title`. */}
            <Table.Td>
              <Text fw={700} style={{ whiteSpace: 'nowrap' }}>{c.nombre}</Text>
              {c.microchip && (
                <Text size="xs" c="dimmed" ff="monospace" lh={1.2} title={c.microchip}>
                  {microchipCorto(c.microchip)}
                </Text>
              )}
            </Table.Td>
            <Table.Td>
              <Text size="sm" style={{ whiteSpace: 'nowrap' }}>{textoCategoria(c.categoria)}</Text>
            </Table.Td>
            <Table.Td>
              <Text size="sm" style={{ whiteSpace: 'nowrap' }}>{textoTipo(c.tipo)}</Text>
            </Table.Td>
            <Table.Td>
              <BadgesEstado caballo={c} tope={MAX_BADGES_EN_FILA} />
            </Table.Td>
            <Table.Td>
              {c.generacion ? <Text size="sm">{c.generacion}</Text> : sinDato}
            </Table.Td>
            {conMotivoBaja ? (
              <Table.Td style={{ maxWidth: 260 }}>
                {c.detalle_baja
                  ? <Text size="sm" truncate title={c.detalle_baja}>{c.detalle_baja}</Text>
                  : sinDato}
              </Table.Td>
            ) : (
              <>
                <Table.Td>{c.lote?.nombre ? <BadgeLote nombre={c.lote.nombre} /> : sinDato}</Table.Td>
                <Table.Td>{c.potrero?.nombre ? <BadgePotrero nombre={c.potrero.nombre} /> : sinDato}</Table.Td>
              </>
            )}
            {conFavoritos && !enSeleccion && (
              <Table.Td ta="right" py={0}>{estrella(c)}</Table.Td>
            )}
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Planilla>
  );

  const listaTarjetas = (
    <Lista>
      {enPantalla.map((c) => {
        // A la derecha, DÓNDE está el animal: el potrero arriba y el lote
        // abajo, siempre en la misma vertical. Mezclados con los badges de
        // estado había que leerlos todos para encontrar el potrero.
        const ubicacion = !conMotivoBaja && (c.potrero?.nombre || c.lote?.nombre) ? (
          <Stack gap={4} align="flex-end">
            {c.potrero?.nombre && <BadgePotrero nombre={c.potrero.nombre} size="sm" />}
            {c.lote?.nombre && <BadgeLote nombre={c.lote.nombre} size="sm" />}
          </Stack>
        ) : undefined;

        return (
          <ItemLista
            key={c.id}
            enTarjeta
            primario={c.nombre}
            izquierda={casilla(c)}
            fin={<Text size="sm" c="dimmed">{textoCategoria(c.categoria)}</Text>}
            derecha={estrella(c)}
            // Sin tope: la tarjeta apila y no hay renglón que romper.
            badges={<BadgesEstado caballo={c} size="sm" />}
            secundario={microchipCorto(c.microchip) ?? undefined}
            terciario={ubicacion}
            onClick={alClic(c)}
          />
        );
      })}
    </Lista>
  );

  return (
    <Stack gap="xs">
      {/* Filtros y lista son UNA unidad visual: van en su propio Stack con gap
          chico, igual que en RodeoControl.

          Sin ningún animal en la lista no hay nada que buscar ni filtrar: ocho
          desplegables encima de "no hay animales" sólo empujan hacia abajo el
          botón que saca del vacío. */}
      {(loading || caballos.length > 0) && (
      <Paper withBorder p="sm" radius="md" bg="gray.0">
        {tarjetas ? (
          /*
            Celular: buscador · Filtros · orden, en una línea. Los filtros se
            abren en una ventana — siete desplegables en 360px se comen la
            pantalla antes del primer animal.

            Esconderlos sólo es aceptable con las tres señales puestas: el botón
            lleva el CONTADOR, se pinta LLENO cuando hay alguno, y debajo queda
            "N de M coinciden" + "Limpiar filtros". Un filtro puesto que no se ve
            en ningún lado es cómo se termina mirando una lista recortada
            creyendo que es toda la hacienda.
          */
          <Group gap="xs" wrap="nowrap">
            {buscador(false)}
            <Button
              variant={filtrosPuestos > 0 ? 'filled' : 'default'}
              leftSection={<IconAdjustmentsHorizontal size={18} />}
              onClick={abrirFiltros}
              px="sm"
              style={{ flexShrink: 0 }}
              aria-label={filtrosPuestos > 0 ? `Filtros (${filtrosPuestos} puestos)` : 'Filtros'}
            >
              {filtrosPuestos > 0 ? `Filtros (${filtrosPuestos})` : 'Filtros'}
            </Button>
            {botonOrden}
          </Group>
        ) : (
          /*
            Escritorio: el buscador y los tres primeros filtros A LA VISTA,
            con su rótulo, y los otros ocho en dos renglones plegados que se
            despliega con "Más filtros" (pedido de Gero, 26/11/2026). Es una
            grilla de cinco columnas —cuatro iguales y una para los botones—
            para que el segundo renglón quede alineado debajo del primero.

            Plegado, un filtro del segundo renglón no se ve: por eso el botón
            lleva el CONTADOR de los que hay puestos ahí y se pinta LLENO,
            las mismas señales que el botón "Filtros" del celular.
          */
          <Box
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr)) auto',
              gap: 'var(--mantine-spacing-xs)',
              alignItems: 'end',
            }}
          >
            {buscador(true)}
            {filtrosPrincipales}
            {/*
              Dos controles de naturaleza distinta, y tienen que VERSE
              distintos (pedido de Gero, 10/12/2026): el orden es otra
              pregunta, con su rótulo arriba como cualquier campo ("Ordenar
              por"), y "Más filtros" va sin recuadro, en petróleo, como un
              "ver más", separado por una línea y contra el borde derecho
              (pedido de Gero). Antes eran dos botones iguales uno al lado del
              otro y se leían como dos filtros más.
            */}
            <Group gap="sm" wrap="nowrap" align="flex-end">
              {botonOrden && (
                <>
                  <Stack gap={4}>
                    <Text size="sm" fw={500} lh={1.4}>Ordenar por</Text>
                    {botonOrden}
                  </Stack>
                  <Divider orientation="vertical" color="gray.3" />
                </>
              )}
              <Button
                variant={!masFiltros && extrasPuestos > 0 ? 'filled' : 'subtle'}
                leftSection={<IconAdjustmentsHorizontal size={18} />}
                rightSection={masFiltros ? <IconChevronUp size={18} /> : <IconChevronDown size={18} />}
                onClick={() => setMasFiltros((v) => !v)}
                aria-expanded={masFiltros}
                px="sm"
                // Ancho fijo: "Más filtros" y "Menos filtros" miden distinto, y
                // sin esto toda la grilla se corre al desplegar.
                miw={190}
              >
                {masFiltros
                  ? 'Menos filtros'
                  : extrasPuestos > 0 ? `Más filtros (${extrasPuestos})` : 'Más filtros'}
              </Button>
            </Group>
            {/* Su propia grilla de cuatro, debajo de las cuatro del primer
                renglón: son ocho —dos renglones justos—, y sueltos el quinto
                caía en la columna de los botones, más ancho que los demás. */}
            {masFiltros && (
              <Box
                style={{
                  gridColumn: '1 / 5',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                  gap: 'var(--mantine-spacing-xs)',
                }}
              >
                {filtrosExtra}
              </Box>
            )}
          </Box>
        )}
      </Paper>
      )}

      {algoAplicado && !loading && (
        <Group justify="space-between" align="center" px={4}>
          {/* "coinciden" y no "mostrando": cuántos pasan el filtro y cuántos
              están dibujados son dos números distintos, y el segundo vive al
              pie de la lista. */}
          <Text size="sm" c="dimmed">
            {visibles.length} de {caballos.length} coinciden.
          </Text>
          <Button variant="subtle" leftSection={<IconFilterOff size={16} />} onClick={limpiar}>
            Limpiar filtros
          </Button>
        </Group>
      )}

      {loading ? (
        <Cargando que="los animales" />
      ) : visibles.length === 0 ? (
        /*
          Tres vacíos distintos, porque son tres problemas distintos y el
          usuario tiene que hacer tres cosas distintas:
            · todavía no marcó ningún favorito → explicarle cómo se marcan;
            · hay filtros puestos → sacarlos. El botón es la salida;
            · no hay ningún animal → lo que diga la vista (`vacio`), con su
              camino para salir.
          Mismo patrón que los vacíos de RodeoControl: ícono grande, título en
          negrita y la explicación abajo.
        */
        <Paper radius="md" withBorder p="xl">
          <Stack align="center" gap="md" maw={520} mx="auto">
            {criterios.soloFavoritos && favoritos?.length === 0 ? (
              <>
                <ThemeIcon size={72} radius="100%" variant="light" color="dorado">
                  <IconStar size={36} />
                </ThemeIcon>
                <Stack align="center" gap={4}>
                  <Text fw={700} size="lg" ta="center">Todavía no marcaste ningún favorito</Text>
                  <Text c="gray.7" size="sm" ta="center">
                    Tocá la estrella de un animal para fijarlo arriba. Se guardan en este dispositivo.
                  </Text>
                </Stack>
                <Button variant="light" onClick={() => setCriterio('soloFavoritos', false)}>
                  Ver todos los animales
                </Button>
              </>
            ) : algoAplicado ? (
              <>
                <ThemeIcon size={72} radius="100%" variant="light" color="gray">
                  <IconFilterOff size={36} />
                </ThemeIcon>
                <Stack align="center" gap={4}>
                  <Text fw={700} size="lg" ta="center">Ningún animal coincide con los filtros</Text>
                  <Text c="gray.7" size="sm" ta="center">
                    {caballos.length === 1
                      ? 'Hay 1 animal en esta lista, pero no entra en lo que estás buscando.'
                      : `Hay ${caballos.length} animales en esta lista, pero ninguno entra en lo que estás buscando.`}
                  </Text>
                </Stack>
                {/* Limpia también la BÚSQUEDA: desde acá el usuario pide ver
                    todo de nuevo, y dejarle el nombre tipeado lo deja en el
                    mismo vacío después de apretar el botón que promete sacarlo. */}
                <Button variant="light" leftSection={<IconFilterOff size={18} />} onClick={limpiar}>
                  Ver todos los animales
                </Button>
              </>
            ) : (
              <>
                {vacio.icono && (
                  <ThemeIcon size={72} radius="100%" variant="light" color="petroleo">
                    {vacio.icono}
                  </ThemeIcon>
                )}
                <Stack align="center" gap={4}>
                  <Text fw={700} size="lg" ta="center">{vacio.titulo}</Text>
                  {vacio.texto && <Text c="gray.7" size="sm" ta="center">{vacio.texto}</Text>}
                </Stack>
                {vacio.accion}
              </>
            )}
          </Stack>
        </Paper>
      ) : (
        <>
          {tarjetas ? listaTarjetas : tabla}

          {/*
            Cuánto se está viendo, siempre que haya más de una tanda. Sin ese
            número, una lista cortada se lee como toda la hacienda. Los dos
            botones: el de a pasos y el que abre todo de una, diciendo cuántos
            son ANTES de abrirlos.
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

      {/* Los filtros del celular, en una ventana. El botón de abajo dice
          cuántos animales quedan ANTES de cerrarla: así se ve el efecto de
          cada filtro sin ir y volver. */}
      <Modal
        opened={filtrosAbiertos && tarjetas}
        onClose={cerrarFiltros}
        title={<Text fw={700} size="lg">Filtros</Text>}
        centered
      >
        <Stack gap="sm">
          {filtrosPrincipales}
          {filtrosExtra}
          {/* Apilados y a lo ancho: lado a lado, en 360px los dos textos se
              cortaban ("Quitar filt", "Ver 2 animal"). El que cierra va
              primero, que es el que se busca al terminar de elegir. */}
          <Stack gap="xs" mt="sm">
            <Button fullWidth onClick={cerrarFiltros}>
              {visibles.length === 1 ? 'Ver 1 animal' : `Ver ${visibles.length} animales`}
            </Button>
            <Button
              fullWidth
              variant="default"
              leftSection={<IconFilterOff size={18} />}
              disabled={filtrosPuestos === 0}
              onClick={limpiarFiltros}
            >
              Quitar filtros
            </Button>
          </Stack>
        </Stack>
      </Modal>
    </Stack>
  );
}

export default ListadoCaballos;
