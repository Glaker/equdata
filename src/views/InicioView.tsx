import Cargando from '../components/Cargando';
import { Suspense, lazy, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Badge,
  Box,
  Button,
  Collapse,
  Divider,
  Group,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  ThemeIcon,
  Title,
  UnstyledButton,
} from '@mantine/core';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import dayjs from 'dayjs';
import {
  IconArrowRight,
  IconCalendarEvent,
  IconCalendarPlus,
  IconChevronDown,
  IconChevronRight,
  IconClock,
  IconHorse,
  IconPlus,
  IconReportAnalytics,
  IconShieldCheck,
} from '@tabler/icons-react';
import { useAgenda } from '../hooks/useAgenda';
import { useCaballos } from '../hooks/useCaballos';
import { useActividad } from '../hooks/useActividad';
import { useSanidad } from '../hooks/useSanidad';
import { usePotreros } from '../hooks/usePotreros';
import { useLotes } from '../hooks/useLotes';
import GuiaPrimerosPasos from '../components/GuiaPrimerosPasos';
import { mostrarGuia, pasosPendientes } from '../bienvenida';
import type { AccionGuia, DatosGuia, PasoGuia } from '../bienvenida';
import ItemLista, { Lista } from '../components/ItemLista';
/**
 * El gráfico arrastra `@mantine/charts` y con él recharts (~100 KB gzip).
 * Diferido viaja en el mismo chunk que el gráfico de Caja y sólo baja cuando
 * alguien abre una de las dos pantallas — misma decisión que con jsPDF.
 */
const DistribucionCategorias = lazy(() => import('../components/DistribucionCategorias'));
import type { PorcionCategoria } from '../components/DistribucionCategorias';
import { CATEGORIAS } from '../validaciones';
import { formatoARS, textoTipoTarea } from '../formato';
import { animalesSinRegistro, calcularSanidad, soloVencidas } from '../sanidad';
import { esParto, indexarCaballos, partoSinRegistrar, partoYaNoAplica } from '../parto';
import {
  colorActividad,
  diasHastaTarea,
  esCaballoActivo,
  textoCountdown,
  urgenciaTarea,
} from '../types';
import { NAV_ACENTO } from '../navegacion';
import type { Vista } from '../navegacion';

interface Props {
  campoId: string;
  /**
   * Nombre de pila, si ya lo cargó en Mi cuenta. Null hasta entonces: acá NO
   * se cae al email como en el resto de la app — "Buen día,
   * tomas@ejemplo.com" se lee peor que un "Buen día" a secas.
   */
  nombreUsuario: string | null;
  /**
   * La guía "¿Qué querés hacer?" es sólo del dueño: armar el campo es tarea
   * del que lo creó, no de quien entró al campo con un código.
   */
  esDueno: boolean;
  /** Dueño o administrador: el peón y el veterinario no ven importes (migración 023). */
  verPlata: boolean;
  /** Ejecuta lo elegido en la guía. Lo resuelve App, que sabe cómo se llega. */
  onElegirGuia: (accion: AccionGuia) => void;
  onNavegar: (v: Vista) => void;
  onNuevoAnimal: () => void;
  onNuevaTarea: () => void;
  onVerFicha: (id: string) => void;
}

/**
 * Cuántas filas se muestran de cada panel antes de mandar a la vista completa.
 * Las que se ven son SIEMPRE las peores (las listas vienen ordenadas), así que
 * el corte nunca esconde algo más grave que lo mostrado.
 */
// Distintos a propósito. Las dos columnas de escritorio tienen que terminar a
// la misma altura, y la de la izquierda lleva además el gráfico: con cuatro
// actividades el gráfico se iba abajo del pliegue y había que scrollear para
// ver un dashboard que existe justamente para verse de un vistazo.
const MAX_TAREAS = 4;
const MAX_ACTIVIDAD = 3;

/**
 * Dónde cambia el dashboard de forma. Se consulta en JS y no sólo con
 * `visibleFrom` porque hay diferencias que no son de mostrar/esconder: en el
 * celular el panel de tareas se pliega y en la computadora no, y eso cambia
 * qué se renderiza, no cómo se ve.
 *
 * Es `md` (62em) y no el `sm` del AppShell a propósito: desde `sm` el sidebar
 * ya se come 300px, así que a 800px de ventana quedan ~470 útiles y el saludo
 * más los dos botones en una línea no entran. Coincide con el punto en que los
 * paneles pasan a dos columnas.
 */
const CONSULTA_DESKTOP = '(min-width: 62em)';

/**
 * Marca de "ya miré mi plan", por dispositivo. Es el único paso de la guía sin
 * un dato detrás; `pasosPendientes()` lo apaga igual cuando el campo ya está
 * armado, así que la marca perdida en otro aparato no hace reaparecer la guía.
 */
const CLAVE_PLAN_VISTO = 'cd_guia_plan_visto';

function leerPlanVisto(): boolean {
  try { return localStorage.getItem(CLAVE_PLAN_VISTO) === '1'; } catch { return false; }
}

/** Título de la tarjeta del gráfico y alto reservado mientras carga. */
const TITULO_DISTRIBUCION = 'Distribución de potrillos';
const ALTO_DISTRIBUCION = 170;

/** Argentina, en minutos respecto de UTC. Fijo: acá no hay horario de verano,
 *  así que no hace falta el plugin de timezone de dayjs para esto. */
const OFFSET_ARGENTINA = -180;

/**
 * Ahora, corrido a la hora de Argentina.
 *
 * NO la hora del dispositivo: el saludo y la fecha del banner tienen que decir
 * lo mismo para todos los que trabajan en el campo. Una compu con la zona
 * horaria mal puesta —o alguien mirando desde afuera del país— veía "buenas
 * noches" a media mañana, y en el peor caso la fecha de ayer.
 *
 * Los getters locales del Date que devuelve esta función ya leen el reloj de
 * pared argentino, así que quien la use no tiene que corregir nada más.
 */
function ahoraEnArgentina(): Date {
  const ahora = new Date();
  return new Date(
    ahora.getTime() + (ahora.getTimezoneOffset() + OFFSET_ARGENTINA) * 60_000,
  );
}

/**
 * Cortes del saludo, en hora de Argentina.
 *
 * La noche CRUZA la medianoche, que es lo que un `hora < 13` no puede
 * expresar: a las 5 de la mañana el que abre la app está terminando la noche,
 * no empezando el día, y "buen día" a esa hora se lee como que la app no sabe
 * qué hora es.
 */
const EMPIEZA_LA_MANANA = 6;
const EMPIEZA_LA_TARDE = 13;
const EMPIEZA_LA_NOCHE = 20;

function saludoSegunHora(): string {
  const hora = ahoraEnArgentina().getHours();
  if (hora < EMPIEZA_LA_MANANA || hora >= EMPIEZA_LA_NOCHE) return 'Buenas noches';
  if (hora < EMPIEZA_LA_TARDE) return 'Buen día';
  return 'Buenas tardes';
}

function fechaLarga(): string {
  const texto = ahoraEnArgentina().toLocaleDateString('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

const fechaCorta = (iso: string): string =>
  dayjs(iso + 'T00:00:00').format('DD/MM/YYYY');

/**
 * Tono del número grande de cada indicador.
 *
 * No se deriva con un `${color}.7` para todos porque el contraste sobre blanco
 * no es parejo entre paletas: `red.6` y `blue.6` se quedan cortos del piso de
 * 4.5:1 y hay que bajar un escalón, mientras que `verde.7` es tan oscuro que
 * el verde se lee negro y hay que subirlo. El medallón puede usar el tono
 * clarito sin problema; el texto no.
 */
const TONO_NUMERO: Record<string, string> = {
  red: 'red.6',
  orange: 'orange.6',
  verde: 'verde.6',
  blue: 'blue.6',
  grape: 'grape.6',
  teal: 'teal.9',
  petroleo: 'petroleo.6',
  gray: 'gray.7',
};

/**
 * Tarjeta de indicador: medallón, título, número grande y una línea de apoyo
 * debajo de una raya.
 *
 * El color no es decoración —sale del estado, igual que `colorEstado()` o
 * `colorUrgencia()`— y pinta el medallón y el número juntos: son la misma
 * información dicha dos veces, para el que mira el ícono y para el que lee.
 */
/**
 * Cuerpo de la cifra, según cuánto mide.
 *
 * Las dos tarjetas muestran cosas de largo muy distinto —"75%" contra
 * "18/08/2026"— y con un tamaño fijo la fecha se sale de la caja: entre el
 * medallón y la flecha, en dos columnas queda menos de 60px de ancho útil.
 * Achicar la cifra larga es lo único que las deja convivir sin darle a la
 * fecha una tarjeta aparte.
 */
const cuerpoValor = (valor: string): string => {
  if (valor.length <= 4) return '1.75rem';
  if (valor.length <= 9) return '1.4rem';
  return '1.15rem';
};

function TarjetaIndicador({
  icono: Icono, color, titulo, valor, pie, onClick,
}: {
  icono: typeof IconHorse;
  color: string;
  titulo: string;
  valor: string;
  pie: ReactNode;
  onClick: () => void;
}) {
  return (
    <Paper
      withBorder radius="md" p="md"
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); }
      }}
      style={{ cursor: 'pointer' }}
    >
      <Group wrap="nowrap" gap="sm" align="center">
        <ThemeIcon color={color} variant="light" size={52} radius="xl">
          <Icono size={28} stroke={1.8} />
        </ThemeIcon>

        <Box style={{ flex: 1, minWidth: 0 }}>
          {/* Casi negro y no `dimmed`: es la etiqueta que dice QUÉ se está
              contando. En gris claro competía de igual a igual con la línea de
              apoyo de abajo, que es un detalle, y el ojo no sabía cuál leer
              primero. */}
          <Text size="sm" c="gray.8" fw={600}>{titulo}</Text>
          {/* `truncate` como último recurso: si aun achicada la cifra no
              entrara, se corta con puntos suspensivos DENTRO de la tarjeta en
              vez de desbordarse por encima del borde. Una fecha cortada se lee
              como que falta algo; una fecha que se sale de la caja se lee como
              que la app está rota. */}
          <Text
            fz={cuerpoValor(valor)}
            fw={700}
            lh={1.2}
            c={TONO_NUMERO[color] ?? `${color}.8`}
            truncate
          >
            {valor}
          </Text>
        </Box>

        <IconChevronRight size={20} stroke={2} aria-hidden style={{ flexShrink: 0 }} />
      </Group>

      <Divider my="sm" />

      <Text size="sm" c="dimmed">{pie}</Text>
    </Paper>
  );
}

/**
 * Panel del cuerpo del dashboard: encabezado con medallón y acción, lista
 * adentro y un pie que lleva a la vista completa.
 *
 * `plegable` viene de afuera y no de un `visibleFrom`: en el celular las tres
 * tareas + el pie miden media pantalla, así que el panel arranca cerrado y se
 * abre de un toque. En la computadora hay dos columnas y el espacio sobra —
 * esconder ahí lo que entra sin scrollear sólo agrega un click.
 */
function Panel({
  icono: Icono, color, titulo, contador, plegable, crecer, pie, children,
}: {
  icono: typeof IconHorse;
  color: string;
  titulo: string;
  contador?: number;
  plegable: boolean;
  /**
   * Estira la tarjeta hasta el alto de su columna. Sólo en escritorio, donde
   * las dos columnas se ven juntas: la que tiene menos contenido termina más
   * arriba y el borde suelto en el medio del lienzo se lee como algo a medio
   * cargar. En mobile no hay con qué emparejar.
   */
  crecer?: boolean;
  pie?: ReactNode;
  children: ReactNode;
}) {
  const [abierto, { toggle }] = useDisclosure(false);
  const desplegado = !plegable || abierto;

  const encabezado = (
    <Group gap="sm" wrap="nowrap" style={{ minHeight: 44 }}>
      <ThemeIcon color={color} variant="light" size={40} radius="xl">
        <Icono size={24} stroke={1.8} />
      </ThemeIcon>
      {/* El título toma el color del panel: es la etiqueta más grande de la
          pantalla y, pintada, se ve de qué se trata cada columna antes de
          leerla. El tono sale de TONO_NUMERO, que ya resuelve el contraste. */}
      <Title
        order={4}
        c={TONO_NUMERO[color] ?? `${color}.8`}
        style={{ flex: 1, minWidth: 0 }}
      >
        {titulo}
      </Title>

      {contador != null && contador > 0 && (
        <Badge color={color} circle>{contador}</Badge>
      )}

      {/* Sin link acá arriba: el pie de la tarjeta ya lleva a la vista
          completa, y el mismo destino repetido dos veces en 200px de alto
          hacía dudar de si eran dos cosas distintas. */}
      {plegable && (
        <IconChevronDown
          size={22}
          stroke={2}
          aria-hidden
          style={{
            flexShrink: 0,
            transition: 'transform 150ms ease',
            transform: abierto ? 'rotate(180deg)' : undefined,
          }}
        />
      )}
    </Group>
  );

  /*
    El cuerpo se reparte el alto que sobra: la lista empuja hacia arriba y el
    pie queda pegado abajo. Sin esto, una tarjeta estirada para emparejarse con
    la columna de al lado dejaba todo el sobrante en un hueco entre el último
    ítem y el link — el agujero más visible de la pantalla.
  */
  const cuerpo = (
    <Stack gap={0} style={crecer ? { flex: 1 } : undefined}>
      <Box style={crecer ? { flex: 1, display: 'flex', flexDirection: 'column' } : undefined}>
        {children}
      </Box>
      {pie}
    </Stack>
  );

  return (
    <Paper
      withBorder radius="md" p="md"
      style={crecer ? { flex: 1, display: 'flex', flexDirection: 'column' } : undefined}
    >
      <Stack gap={desplegado ? 'xs' : 0} style={crecer ? { flex: 1 } : undefined}>
        {plegable ? (
          // Todo el encabezado es área de toque, no sólo la flecha: con guantes
          // o con la vista cansada, apuntarle a un ícono de 22px es pedir
          // demasiado.
          <UnstyledButton onClick={toggle} aria-expanded={abierto} style={{ width: '100%' }}>
            {encabezado}
          </UnstyledButton>
        ) : encabezado}

        {/* El Collapse sólo cuando hace falta: es un contenedor que anima el
            alto, y con la tarjeta estirándose por flex los dos se pelean por
            gobernar la misma medida. Sin plegado no aporta nada. */}
        {plegable ? <Collapse in={desplegado}>{cuerpo}</Collapse> : cuerpo}
      </Stack>
    </Paper>
  );
}

/** Link del pie de un panel, centrado y con toda la fila como área de toque. */
function PiePanel({ texto, onClick }: { texto: string; onClick: () => void }) {
  return (
    <>
      <Divider />
      <Button
        variant="subtle"
        color="petroleo"
        rightSection={<IconArrowRight size={18} />}
        onClick={onClick}
        mt={4}
        style={{ alignSelf: 'center' }}
      >
        {texto}
      </Button>
    </>
  );
}

/**
 * Pantalla de Inicio. Responde una sola pregunta: "¿qué tengo que hacer hoy?".
 * Cuatro indicadores arriba, y debajo lo que hay que atender y lo último que
 * pasó. No trae datos propios: compone los hooks que ya alimentan Agenda,
 * Hacienda, Caja y Actividad.
 */
function InicioView({
  campoId, nombreUsuario, esDueno, verPlata, onElegirGuia, onNavegar, onNuevoAnimal, onNuevaTarea, onVerFicha,
}: Props) {
  const { tareas, fetchAgenda } = useAgenda();
  const { caballos, fetchCaballos } = useCaballos();
  const { items, fetchActividad } = useActividad();
  const { eventosSanidad, fetchSanidad } = useSanidad();
  // Sólo para la guía de primeros pasos: cuántos potreros y lotes hay.
  const { potreros, fetchPotreros } = usePotreros();
  const { lotes, fetchLotes } = useLotes();
  const [vioPlan, setVioPlan] = useState(leerPlanVisto);

  // `true` como valor inicial: mientras el navegador todavía no contestó la
  // media query conviene asumir la variante sin plegar. Al revés, el panel
  // aparecería cerrado por un instante y se abriría solo.
  const esDesktop = useMediaQuery(CONSULTA_DESKTOP, true);

  // Un solo gate de carga para toda la pantalla: cuatro loaders parpadeando
  // en bloques distintos se leen como que la app está rota.
  const [listo, setListo] = useState(false);

  // No hace falta resetear `listo` al cambiar de campo: App monta esta vista
  // con key={campoId}, así que cambiar de establecimiento la remonta entera.
  useEffect(() => {
    let cancelado = false;
    void Promise.all([
      fetchAgenda(campoId),
      fetchCaballos(campoId),
      fetchActividad(campoId, verPlata),
      fetchSanidad(campoId),
      // La guía se decide con el dato entero: si potreros y lotes llegaran
      // después, un campo armado se evaluaría vacío y la tarjeta aparecería
      // un instante para irse sola. Por eso entran en el MISMO gate.
      fetchPotreros(campoId),
      fetchLotes(campoId),
    ]).then(() => {
      if (!cancelado) setListo(true);
    });
    return () => { cancelado = true; };
  }, [campoId]);

  if (!listo) {
    return <Cargando que="el resumen del día" />;
  }

  // Los partos estimados entran como cualquier tarea —una semana antes, por
  // su aviso previo (`ANTICIPACION_PARTO`)—, salvo dos: los de yeguas que ya
  // parieron o quedaron vacías, y los atrasados más de un mes, que ya no son
  // "por parir" sino un parto que nadie cargó (src/parto.ts). Esos se ven en
  // la Agenda, que es donde se resuelven.
  const caballosPorId = indexarCaballos(caballos);
  const hoyIso = dayjs().format('YYYY-MM-DD');
  const pendientes = tareas
    .filter((t) => !t.completado)
    .filter((t) => !partoYaNoAplica(t, caballosPorId))
    .filter((t) => !(esParto(t) && partoSinRegistrar(t.fecha_programada, hoyIso)));
  const urgentes = pendientes
    .filter((t) => urgenciaTarea(t) !== 'futura')
    .sort((a, b) => a.fecha_programada.localeCompare(b.fecha_programada));
  const masAdelante = pendientes.length - urgentes.length;

  const activos = caballos.filter(esCaballoActivo);

  // Cuántos hay de cada categoría, en el orden fijo de CATEGORIAS y no por
  // cantidad: el gráfico se lee de memoria si cada categoría está siempre en
  // el mismo lugar y del mismo color.
  const porCategoria: PorcionCategoria[] = CATEGORIAS.map((categoria) => ({
    categoria,
    cantidad: activos.filter((c) => c.categoria === categoria).length,
  }));

  // Sólo sobre hacienda activa: a un animal vendido o muerto no le
  // corresponde vacuna.
  const sanidad = calcularSanidad(activos, eventosSanidad);
  const vencidasSanidad = soloVencidas(sanidad);
  const sinRegistro = animalesSinRegistro(sanidad);
  const conRegistro = activos.length - sinRegistro;
  const animalesConVencida = new Set(vencidasSanidad.map((s) => s.caballoId)).size;

  /**
   * Porcentaje al día sobre los animales QUE TIENEN historial, nunca sobre el
   * total.
   *
   * Sin esa distinción, un campo que recién arranca —cero eventos cargados—
   * mostraría "100% al día" en verde, que es exactamente la mentira que la
   * regla de sanidad viene a evitar: no sabemos, no es que esté bien. Con cero
   * historial el indicador dice "Sin datos" y se pinta neutro.
   */
  const hayHistorial = conRegistro > 0;
  const porcentajeAlDia = hayHistorial
    ? Math.round(((conRegistro - animalesConVencida) / conRegistro) * 100)
    : 0;

  const colorSanidad = !hayHistorial ? 'petroleo' : animalesConVencida > 0 ? 'orange' : 'verde';
  const pieSanidad = (() => {
    if (activos.length === 0) return 'No hay animales activos.';
    if (!hayHistorial) return 'Ningún animal tiene prácticas registradas.';
    if (animalesConVencida > 0) {
      return `${animalesConVencida} ${animalesConVencida === 1 ? 'animal con prácticas vencidas' : 'animales con prácticas vencidas'}.`;
    }
    if (sinRegistro > 0) {
      return `${sinRegistro} sin ninguna práctica registrada.`;
    }
    return 'Todos los animales al día.';
  })();

  /**
   * Lo que viene, mirando SÓLO de hoy en adelante.
   *
   * Las vencidas quedan expresamente afuera aunque sean las más antiguas: de
   * eso ya se ocupa el panel de tareas que necesitan atención, y si se colaran
   * acá esta tarjeta contestaría "qué dejaste pasar" en vez de "qué viene
   * ahora", que es la única pregunta que tiene que responder.
   */
  const proxima = pendientes
    .filter((t) => diasHastaTarea(t) >= 0)
    .sort((a, b) => a.fecha_programada.localeCompare(b.fecha_programada))[0];

  const cuandoProxima = (() => {
    if (!proxima) return 'Sin tareas';
    const dias = diasHastaTarea(proxima);
    if (dias === 0) return 'Hoy';
    if (dias === 1) return 'Mañana';
    return fechaCorta(proxima.fecha_programada);
  })();

  const recientes = items.slice(0, MAX_ACTIVIDAD);

  // Todo sale de lo que esta pantalla ya trajo. Los animales se cuentan TODOS,
  // también los dados de baja: un campo que vendió su único animal ya sabe
  // cargar uno. Las tareas, hechas o no: lo que se aprende es a anotarlas.
  const datosGuia: DatosGuia = {
    animales: caballos.length,
    potreros: potreros.length,
    tareas: tareas.length,
    eventos: items.filter((i) => i.categoria === 'EVENTO').length,
    lotes: lotes.length,
    vioPlan,
  };
  const verGuia = mostrarGuia(datosGuia, esDueno);

  const elegirGuia = (paso: PasoGuia, accion: AccionGuia) => {
    if (paso === 'plan') {
      try { localStorage.setItem(CLAVE_PLAN_VISTO, '1'); } catch { /* modo privado: vale por esta vez */ }
      setVioPlan(true);
    }
    onElegirGuia(accion);
  };

  const guia = verGuia ? (
    <GuiaPrimerosPasos
      pasos={pasosPendientes(datosGuia)}
      hayAnimales={caballos.length > 0}
      onElegir={elegirGuia}
      columnas={esDesktop ? 2 : 1}
    />
  ) : null;

  const saludo = `¡${saludoSegunHora()}${nombreUsuario ? `, ${nombreUsuario}` : ''}!`;

  const botonNuevoAnimal = (
    <Button
      // En escritorio va adentro del banner petróleo: con el 6 de siempre el
      // botón se fundía con el fondo. El 5 se despega y con blanco da 5:1.
      color={esDesktop ? 'petroleo.5' : undefined}
      leftSection={<IconPlus size={20} />}
      onClick={onNuevoAnimal}
      fullWidth={!esDesktop}
      size={esDesktop ? 'md' : 'lg'}
    >
      Nuevo animal
    </Button>
  );

  const botonNuevaTarea = (
    <Button
      variant="white"
      color="petroleo"
      leftSection={<IconCalendarPlus size={20} />}
      onClick={onNuevaTarea}
      fullWidth={!esDesktop}
      size={esDesktop ? 'md' : 'lg'}
      // En el lienzo gris, un botón blanco sin borde se despega del fondo por
      // muy poco. Sobre el petróleo del banner no hace falta, pero el borde
      // tampoco molesta ahí.
      style={{ border: '1px solid var(--mantine-color-gray-3)' }}
    >
      Nueva tarea
    </Button>
  );

  const indicadores = (
    // Una sola columna en el celular. En dos, cada tarjeta queda en ~185px y
    // el medallón más la flecha se comen 96: no alcanza ni achicando la
    // tipografía. A partir de `xs` el ancho da y las dos entran de a pares,
    // que es como se comparan mejor.
    <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm">
      <TarjetaIndicador
        icono={IconShieldCheck}
        color={colorSanidad}
        titulo="Sanidad al día"
        valor={hayHistorial ? `${porcentajeAlDia}%` : 'Sin datos'}
        pie={pieSanidad}
        onClick={() => onNavegar('hacienda')}
      />

      <TarjetaIndicador
        // Reloj y no calendario: el calendario ya identifica al panel de
        // tareas de acá abajo, y dos íconos iguales en la misma pantalla
        // hacen dudar de si son lo mismo.
        icono={IconClock}
        // Violeta y no naranja: el naranja del panel de tareas significa
        // "algo por vencer". Lo que viene programado no es una alerta, y
        // pintarlo del mismo color lo haría parecer una.
        color={proxima ? 'grape' : 'gray'}
        titulo="Próxima tarea"
        valor={cuandoProxima}
        pie={proxima
          ? `${proxima.titulo}${proxima.caballos?.nombre ? ` – ${proxima.caballos.nombre}` : ''}`
          : 'No hay tareas programadas'}
        onClick={() => onNavegar('agenda')}
      />
    </SimpleGrid>
  );

  const panelTareas = (
    <Panel
      // El mismo ícono que "Agenda / Tareas" en el navbar: si es lo mismo,
      // tiene que verse igual — así el atajo se reconoce sin leerlo.
      icono={IconCalendarEvent}
      // Naranja fijo y no rojo: el panel está siempre, también los días en
      // que no hay nada grave. El rojo permanente se deja de mirar, y el día
      // que algo sea de verdad urgente ya no alarma a nadie.
      color="orange"
      titulo="Tareas que necesitan atención"
      contador={urgentes.length}
      plegable={!esDesktop}
      crecer={esDesktop}
      pie={urgentes.length > MAX_TAREAS
        ? <PiePanel texto={`y ${urgentes.length - MAX_TAREAS} más`} onClick={() => onNavegar('agenda')} />
        : <PiePanel texto="Ver todas las tareas" onClick={() => onNavegar('agenda')} />}
    >
      {urgentes.length === 0 ? (
        // Nunca un "sin datos" genérico: si hay tareas cargadas para más
        // adelante hay que decirlo, o el usuario cree que se perdieron.
        <Text size="md" c="dimmed" py="sm">
          {masAdelante > 0
            ? `Tenés ${masAdelante} ${masAdelante === 1 ? 'tarea programada' : 'tareas programadas'} para más adelante.`
            : 'No tenés tareas pendientes cargadas.'}
        </Text>
      ) : (
        <Lista plana reparteAlto={esDesktop}>
          {urgentes.slice(0, MAX_TAREAS).map((t) => {
            const urg = urgenciaTarea(t);
            return (
              <ItemLista
                key={t.id}
                plano
                primario={t.titulo}
                secundario={
                  <>
                    {fechaCorta(t.fecha_programada)}
                    {' · '}
                    <Text
                      span
                      inherit
                      c={urg === 'vencida' ? 'red.6' : undefined}
                      fw={urg === 'vencida' ? 600 : undefined}
                    >
                      {textoCountdown(t)}
                    </Text>
                    {t.caballos?.nombre ? ` · ${t.caballos.nombre}` : ''}
                  </>
                }
                fin={
                  <>
                    {/* El tipo es texto libre que carga el usuario
                        ("Vacunación", "Herrado"), no una categoría cerrada:
                        por eso el color es uno solo y no uno por tipo.
                        Pintarlo distinto según lo que se haya tipeado sería
                        un color sin significado. */}
                    {t.tipo && (
                      <Badge color="petroleo" variant="light" style={{ textTransform: 'none' }}>{textoTipoTarea(t.tipo)}</Badge>
                    )}
                    <IconChevronRight size={18} stroke={2} aria-hidden />
                  </>
                }
                onClick={() => onNavegar('agenda')}
              />
            );
          })}
        </Lista>
      )}
    </Panel>
  );

  const panelActividad = (
    <Panel
      // El mismo ícono que "Registro de Actividad" en el navbar.
      icono={IconReportAnalytics}
      // Petróleo, el de la marca: no es ninguno de los colores de estado, así
      // que no se lee como una alerta. Es el registro de lo que ya pasó.
      color="petroleo"
      titulo="Última actividad"
      // Nunca plegable: es el registro de lo que ya pasó, así que no hay nada
      // que "atender" y esconderlo no ahorra una decisión.
      plegable={false}
      // El pie va siempre que haya algo cargado, no sólo cuando el corte deja
      // filas afuera: ahora es el único camino de la tarjeta al registro
      // completo, donde además están los filtros y el informe.
      pie={items.length > 0
        ? <PiePanel texto="Ver toda la actividad" onClick={() => onNavegar('actividad')} />
        : undefined}
    >
      {recientes.length === 0 ? (
        <Text c="dimmed" py="sm">Todavía no se registró actividad en este campo.</Text>
      ) : (
        <Lista plana>
          {recientes.map((i) => (
            <ItemLista
              key={i.id}
              plano
              izquierda={
                // Ancho fijo para que los títulos arranquen todos en la misma
                // columna: con el ancho del texto, "DESPARASITACION" corría la
                // fila entera respecto de "ALTA".
                <Group gap={6} wrap="nowrap" w={116}>
                  <Box
                    aria-hidden
                    w={10}
                    h={10}
                    style={{
                      flexShrink: 0,
                      borderRadius: '50%',
                      backgroundColor:
                        `var(--mantine-color-${colorActividad(i.etiqueta)}-6)`,
                    }}
                  />
                  <Text
                    size="xs"
                    fw={700}
                    c={`${colorActividad(i.etiqueta)}.8`}
                    truncate
                  >
                    {i.etiqueta}
                  </Text>
                </Group>
              }
              primario={i.titulo}
              secundario={
                fechaCorta(i.fecha) + (i.detalle ? ` · ${i.detalle}` : '')
              }
              valor={i.monto != null
                ? `${i.tipoCaja === 'EGRESO' ? '-' : ''}${formatoARS(Number(i.monto))}`
                : undefined}
              colorValor={i.tipoCaja === 'EGRESO' ? 'red.6' : 'verde.7'}
              onClick={i.caballoId ? () => onVerFicha(i.caballoId!) : undefined}
            />
          ))}
        </Lista>
      )}
    </Panel>
  );

  const tarjetaDistribucion = (
    // Crece igual que el panel de tareas: así, gane la columna que gane, las
    // dos terminan a la misma altura sin tener que adivinar cuál va a ser más
    // larga (depende de cuántas tareas y cuántas categorías haya ese día).
    <Paper withBorder radius="md" p="md" style={esDesktop ? { flex: 1 } : undefined}>
      <Title order={4} mb="sm">{TITULO_DISTRIBUCION}</Title>
      {/* El fallback reserva el alto del gráfico para que lo de abajo no
          salte cuando termina de bajar el chunk de recharts. */}
      <Suspense fallback={<Cargando que="el gráfico" chico h={ALTO_DISTRIBUCION} />}>
        <DistribucionCategorias porciones={porCategoria} />
      </Suspense>
    </Paper>
  );

  return (
    <Stack gap="md">
      {esDesktop ? (
        /*
          Banner petróleo con las dos altas más repetidas adentro. Ancla la
          vista, repite el lenguaje del header y del nav, y evita que la
          pantalla arranque en blanco. El gradiente va de petróleo 8 a 6 —los dos
          tonos oscuros— para que el blanco encima quede muy por encima del
          piso de 4.5:1.
        */
        <Paper
          radius="md" px="xl" py={44}
          style={{
            background:
              'linear-gradient(135deg, var(--mantine-color-petroleo-8), var(--mantine-color-petroleo-7))',
          }}
        >
          <Group justify="space-between" align="center" wrap="nowrap">
            <Box style={{ minWidth: 0 }}>
              <Title order={1} fz="2.25rem" c="white">{saludo}</Title>
              {/* Sobre petróleo nunca `dimmed`: el mínimo es blanco al 82%. */}
              <Text size="lg" mt={4} style={{ color: 'rgba(255,255,255,0.82)' }}>
                {fechaLarga()}
              </Text>
            </Box>

            {/* Uno encima del otro y no en fila: apilados quedan del mismo
                ancho, y con dos botones del mismo tamaño el ojo los lee como
                un par de opciones y no como un botón y su apéndice. */}
            <Stack gap="sm" style={{ flexShrink: 0 }}>
              {botonNuevoAnimal}
              {botonNuevaTarea}
            </Stack>
          </Group>
        </Paper>
      ) : (
        /*
          En el celular el banner se come el alto de media pantalla antes de
          mostrar un solo dato, así que el saludo va sobre el lienzo con un
          filo suela —la misma señal de marca, a un cuarto del costo.
        */
        <Box style={{ borderLeft: `4px solid ${NAV_ACENTO}`, paddingLeft: 12 }}>
          <Title order={2}>{saludo}</Title>
          <Text size="md" c="dimmed">{fechaLarga()}</Text>
        </Box>
      )}

      {/* En el celular las altas van sueltas acá abajo: adentro del banner
          quedarían arriba de todo, empujando los números fuera de pantalla. */}
      {!esDesktop && (
        <Stack gap="sm">
          {botonNuevoAnimal}
          {botonNuevaTarea}
        </Stack>
      )}

      {/* Arriba de todo lo demás: mientras el campo se está armando, los
          indicadores están en cero y lo único útil de la pantalla es qué hacer
          ahora. A todo el ancho en escritorio, antes de las dos columnas. */}
      {guia}

      {esDesktop ? (
        /*
          Dos columnas: a la izquierda lo que ya pasó (actividad y cómo está
          compuesta la hacienda), a la derecha lo que viene. La división no es
          estética — separa "mirar" de "hacer", y lo accionable queda del lado
          donde termina la lectura.
        */
        <SimpleGrid cols={2} spacing="md">
          {/* `h="100%"` en las dos columnas: sin un alto definido, el `flex: 1`
              de la última tarjeta no tiene contra qué crecer y las columnas
              vuelven a terminar desparejas. */}
          <Stack gap="md" h="100%">
            {panelActividad}
            {tarjetaDistribucion}
          </Stack>
          <Stack gap="md" h="100%">
            {indicadores}
            {panelTareas}
          </Stack>
        </SimpleGrid>
      ) : (
        /*
          Apilado, y con otro orden: primero los dos números y lo que hay que
          atender, que es lo que se mira parado en el campo. La actividad y la
          composición de la hacienda son consulta y pueden esperar al scroll.
        */
        <>
          {indicadores}
          {panelTareas}
          {panelActividad}
          {tarjetaDistribucion}
        </>
      )}
    </Stack>
  );
}

export default InicioView;
