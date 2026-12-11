import Cargando from '../components/Cargando';
import ModalFormulario from '../components/ModalFormulario';
import { mensajeDeError } from '../errores';
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Anchor,
  Badge,
  Box,
  Button,
  Center,
  Divider,
  Grid,
  Group,
  Menu,
  NumberInput,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Tabs,
  Text,
  TextInput,
  Textarea,
  ThemeIcon,
  Title,
} from '@mantine/core';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import {
  IconArrowLeft,
  IconCalendarEvent,
  IconChartBar,
  IconCheck,
  IconDotsVertical,
  IconClock,
  IconClockHour4,
  IconDownload,
  IconFileDescription,
  IconArrowsExchange,
  IconHeartbeat,
  IconVaccine,
  IconPencil,
  IconPlus,
  IconSearch,
  IconSitemap,
} from '@tabler/icons-react';
import dayjs from 'dayjs';
import { supabase } from '../supabase';
import { esquemaEvento, sinError, validar } from '../validaciones';
import type { ErroresCampo } from '../validaciones';
import { useCaballos } from '../hooks/useCaballos';
import { useEventos } from '../hooks/useEventos';
import { useAgenda } from '../hooks/useAgenda';
import { usePotreros } from '../hooks/usePotreros';
import {
  datosExtraDoma, datosExtraMovimiento, efectoDeMovimiento, textoDatosExtra,
} from '../datosEvento';
import CaballoForm from '../components/CaballoForm';
import TituloTarjeta from '../components/TituloTarjeta';
import {
  camposDeOrigenVisibles, vinculoParaMostrar, vinculosVisibles,
} from '../genealogia';
import CroquisCaballo from '../components/CroquisCaballo';
import tabsCss from '../components/TabsSeccion.module.css';
import {
  textoCategoria,
  textoTipo,
  LABEL_CONDICION,
  badgesDeEstado,
  LABEL_CALIFICACION,
  LABEL_CATEGORIA,
  LABEL_ESTADO_REPRODUCTIVO,
  LABEL_TIPO,
  textoCambioDeCondicion,
  textoOrigen,
  textoPelaje,
  textoCambiosDeEvento,
  LABEL_EVENTO,
  coincideEnCampos,
  formatoARS,
} from '../formato';
import { croquisDe } from '../croquis';
import { LABEL_SANIDAD } from '../sanidad';
import {
  COLOR_ESTADO_ANEMIA,
  LABEL_ESTADO_ANEMIA,
  PLAZO_ANEMIA_DIAS,
  RESULTADO_AIE_POSITIVO,
  RESULTADOS_AIE,
  datosExtraAnemia,
  detalleSituacionAnemia,
  situacionAnemia,
  textoSituacionAnemia,
  avisoVigencia,
} from '../anemia';
import { edadDe, estadoDePractica, fechaCorta, resumenDeFicha } from '../ficha';
import {
  OPCIONES_MESES_GESTACION, dejaPrenada, estimarParto, filaAgendaParto, indexarCaballos,
  partoYaNoAplica, servicioVigente,
} from '../parto';
import type { ResumenFicha } from '../ficha';
import {
  CATEGORIAS_ADULTO,
  CATEGORIAS_CRIA,
  RESULTADO_PRENADA,
  RESULTADO_VACIA,
  ordenarCondiciones,
  colorActividad,
  colorCalificacion,
  colorCondicion,
  colorEstadoReproductivo,
  efectoEnCategoria,
  efectoEnCondicion,
  efectoEnEstadoReproductivo,
  esCaballoActivo,
  tipoMovimientoDeEvento,
} from '../types';
import type {
  CaballoPayload, CategoriaCaballo, CondicionCaballo, EstadoCaballo, EstadoReproductivo,
  TipoEvento,
} from '../types';

interface Props {
  caballoId: string;
  campoId: string;
  /** Va impreso en el encabezado del PDF de la ficha. */
  nombreCampo: string;
  /** Nombre de la pantalla a la que vuelve el enlace de arriba. */
  textoVolver: string;
  onVolver: () => void;
  onBaja: () => void;
  /**
   * Dueño o administrador (migración 023). Quien no lo es no VENDE —la venta
   * mete plata en la caja; la base igual la rechaza— y no ve importes: los
   * carga al registrar un evento, pero no los vuelve a ver ni en el
   * historial ni en el PDF (decisión de Gero, 05/12/2026).
   */
  esAdmin: boolean;
}

const TIPOS_EVENTO: TipoEvento[] = [
  'VACUNACION', 'DESPARASITACION', 'ANEMIA', 'ECOGRAFIA', 'TACTO',
  'PREÑEZ', 'PARTO', 'DESTETE', 'DOMA', 'TRATAMIENTO',
  'ENFERMEDAD', 'LESION', 'ALTA_MEDICA',
  'HERRADO', 'DENTADO', 'BAJA', 'VENTA', 'OTRO',
];

/**
 * Los eventos que preguntan si la yegua quedó preñada o vacía.
 *
 * Es la MISMA lista que mira `efectoEnEstadoReproductivo()` para los dos casos
 * de preñez: si acá se agrega un tipo y allá no (o al revés), el formulario
 * pregunta algo que después no tiene ningún efecto.
 */
/** Con hasta esta cantidad de eventos el historial se lee entero sin buscar. */
const MIN_EVENTOS_PARA_FILTRAR = 4;

const EVENTOS_QUE_PREGUNTAN_PRENEZ: TipoEvento[] = ['TACTO', 'PREÑEZ'];

/**
 * Las condiciones que se pueden poner a mano desde la ficha.
 *
 * "Sin novedad" (la ausencia de condición) va aparte en el menú porque no es
 * una condición más: es sacarlas todas.
 *
 * La PREÑEZ ya no está acá: desde la migración 016 es un estado reproductivo y
 * se corrige en su propio menú, que además ofrece "En servicio" y "Vacía".
 */
const CONDICIONES_MANUALES: CondicionCaballo[] = ['ENFERMO', 'LESIONADO'];

/**
 * Los estados reproductivos que se pueden poner a mano.
 *
 * "Sin registro" (la ausencia) va aparte en el menú, igual que "Quitar todas"
 * en las condiciones: no es un estado más, es sacar el que había.
 */
const ESTADOS_REPRODUCTIVOS_MANUALES: EstadoReproductivo[] = [
  'EN_SERVICIO', 'VACIA', 'PREÑADA',
];

// `LABEL_EVENTO` se mudó a formato.ts cuando el Registro de actividad necesitó
// las mismas etiquetas: con una copia por vista, el mismo evento terminaba
// llamándose distinto según dónde se lo mirara.

// El color de cada tipo de evento sale de `colorActividad()` de types.ts, el
// mismo que usa el Registro de actividad. Acá había un mapa propio que decía
// otra cosa (la vacunación en verde, la preñez en dorado): el mismo evento se
// pintaba distinto según la pantalla.

interface TileResumen {
  color: string;
  icono: ReactNode;
  valor: string;
  rotulo: string;
  /** Una fecha necesita menos cuerpo que un número de dos dígitos. */
  chico?: boolean;
}

/**
 * Las tres cifras del Resumen.
 *
 * Nada se inventa: donde falta el dato va un guión. Un 0 fabricado no se
 * distingue de un 0 real, y en una ficha veterinaria eso es peor que no
 * mostrar nada.
 */
const TILES_RESUMEN = (r: ResumenFicha): TileResumen[] => [
  {
    color: 'verde',
    icono: <IconCalendarEvent size={22} />,
    valor: String(r.eventosDelMes),
    rotulo: 'Eventos del mes',
  },
  {
    color: 'dorado',
    icono: <IconClock size={22} />,
    valor: r.diasEnPotrero === null ? '—' : String(r.diasEnPotrero),
    rotulo: 'Días en potrero actual',
  },
  {
    color: 'blue',
    icono: <IconClockHour4 size={22} />,
    valor: r.proximaTarea ? fechaCorta(r.proximaTarea) : '—',
    rotulo: 'Próxima tarea',
    chico: Boolean(r.proximaTarea),
  },
];

/** Encabezado de tarjeta: ícono en pastilla + título. El mismo en las cuatro. */
/** Rótulo chico arriba, valor abajo. La unidad de "Datos principales". */
function Dato({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <Box>
      <Text size="sm" c="dimmed">{rotulo}</Text>
      <Box mt={2}>{children}</Box>
    </Box>
  );
}

function FichaCaballoView({
  caballoId, campoId, nombreCampo, textoVolver, onVolver, onBaja, esAdmin,
}: Props) {
  const { caballos, loading, fetchCaballos } = useCaballos();
  const {
    eventos, loading: loadingEventos, fetchEventos, addEvento, agendarPartos,
    updateEstadoCaballo, updateCondicionesCaballo, updateDerivadosCaballo,
  } = useEventos();
  const { tareas, fetchAgenda } = useAgenda();
  // Sólo para el destino de un MOVIMIENTO.
  const { potreros, fetchPotreros } = usePotreros();
  const [modalOpened, { open: openModal, close: closeModal }] = useDisclosure();
  // La edición reemplaza el contenido de la ficha en lugar de ser una vista
  // aparte: cancelar y guardar vuelven al mismo lugar sin pasar por App.
  const [editando, setEditando] = useState(false);
  const [filtroTipo, setFiltroTipo] = useState<TipoEvento | ''>('');
  const [buscado, setBuscado] = useState('');
  const [orden, setOrden] = useState<'recientes' | 'antiguos'>('recientes');

  // Mismo corte que el resto de la app. Se mide en el primer render para que
  // la ficha no se dibuje una vez en escritorio y salte a la versión de
  // celular.
  const enCelular = useMediaQuery('(max-width: 48em)', false, { getInitialValueInEffect: false });
  // El encabezado se apila hasta 62em y no hasta 48em: entre esos dos cortes
  // el sidebar ya se llevó 300px y la columna de la ficha queda en ~400px. Con
  // el nombre, los badges, tres menús y "Editar" en una línea, los menús
  // terminaban uno debajo del otro. Es el mismo 62em con el que Inicio y
  // Masivos deciden que no entran dos cosas lado a lado.
  const encabezadoApilado = useMediaQuery('(max-width: 62em)', false, { getInitialValueInEffect: false });
  // Pestaña abierta en el celular. Arranca en Datos: parado en el campo, lo
  // primero que se busca es qué animal es y en qué anda.
  const [pestana, setPestana] = useState<string | null>('datos');

  useEffect(() => {
    void fetchCaballos(campoId);
    void fetchAgenda(campoId);
    void fetchPotreros(campoId);
  }, [campoId]);

  useEffect(() => {
    void fetchEventos(caballoId);
  }, [caballoId]);

  const caballo = caballos.find((c) => c.id === caballoId);

  // Buscador, filtro y orden, en ese orden. El buscador se comporta IGUAL que
  // en Hacienda, Agenda y Caja —`coincideEnCampos`, por comienzo de palabra y
  // sin tildes—: se aprende una vez y sirve en toda la app.
  const eventosVisibles = useMemo(() => {
    const filtrados = eventos.filter((ev) => {
      if (filtroTipo && ev.tipo !== filtroTipo) return false;
      return coincideEnCampos(buscado, [
        LABEL_EVENTO[ev.tipo],
        ev.descripcion ?? '',
        ev.resultado ?? '',
        // El laboratorio o el certificado de un análisis de AIE, el potrero
        // de un movimiento, el domador: es lo que se busca después.
        textoDatosExtra(ev) ?? '',
      ]);
    });
    return [...filtrados].sort((a, b) => (orden === 'recientes'
      ? b.fecha_evento.localeCompare(a.fecha_evento)
      : a.fecha_evento.localeCompare(b.fecha_evento)));
  }, [eventos, filtroTipo, buscado, orden]);

  // Todo lo de "Salud y manejo" y "Resumen" se DERIVA de lo que ya está
  // cargado: no hay ninguna columna nueva ni ninguna cifra inventada.
  const vacunacion = estadoDePractica(eventos, 'VACUNACION');
  const desparasitacion = estadoDePractica(eventos, 'DESPARASITACION');
  // Anemia infecciosa: Al día / Positivo / Vencido, derivado del último
  // análisis (src/anemia.ts). Va en "Datos principales" y no en "Salud y
  // manejo": es lo primero que se pregunta antes de subir el animal a un
  // camión, y un positivo cambia todo lo demás que se lea de él.
  const anemia = situacionAnemia(eventos);
  const resumen = resumenDeFicha(
    eventos,
    caballo?.potrero_desde,
    tareas
      .filter((t) => t.caballo_id === caballoId && !t.completado)
      // Un parto estimado de una yegua que ya parió (o quedó vacía) no es su
      // próxima tarea, aunque siga pendiente en la Agenda (src/parto.ts).
      .filter((t) => !partoYaNoAplica(t, indexarCaballos(caballos)))
      .map((t) => t.fecha_programada),
  );

  const [eForm, setEForm] = useState({
    tipo: '' as TipoEvento | '',
    // dayjs y no toISOString(): con toISOString() el default se corre al día
    // siguiente para cualquiera que cargue un evento después de las 21hs.
    fecha_evento: dayjs().format('YYYY-MM-DD'),
    descripcion: '',
    resultado: '',
    costo: '' as string,
    detalle_baja: '',
    // Datos del certificado de AIE: sólo se piden en un análisis de anemia.
    laboratorio: '',
    certificado: '',
    veterinario: '',
    // De cuánto está la yegua, en un tacto "Preñada": de acá sale el parto
    // estimado que se anota solo en la Agenda (src/parto.ts).
    meses_gestacion: '',
    // A qué potrero va, en un MOVIMIENTO (src/datosEvento.ts).
    potrero_destino: '',
    // Quién lo empieza a domar, en un DOMA.
    domador: '',
  });
  const [eSaving, setESaving] = useState(false);
  const [eErrores, setEErrores] = useState<ErroresCampo>({});
  const [exportando, setExportando] = useState(false);

  /**
   * PDF de la ficha completa.
   *
   * Exporta TODOS los eventos, no `eventosVisibles`: los filtros de arriba son
   * para buscar en pantalla, y el PDF de un animal es su documento — uno que
   * omite media historia porque quedó un filtro puesto es peligroso.
   *
   * jspdf entra por `import()` dinámico dentro de `pdf.ts`: pesa ~130 KB gzip
   * y no tiene por qué viajar en el bundle de alguien que nunca exporta.
   */
  const handleExportar = async () => {
    if (!caballo) return;
    setExportando(true);
    try {
      const { descargarFichaCaballo } = await import('../pdf');
      const { datosDeFicha, genealogiaDeFicha } = await import('../informes');
      await descargarFichaCaballo(
        caballo,
        eventos,
        datosDeFicha(caballo, {
          edad: edadDe(caballo.fecha_nacimiento),
          altaEnSistema: fechaCorta(caballo.created_at),
          anemia: textoSituacionAnemia(anemia),
        }),
        genealogiaDeFicha(caballo),
        {
          campo: nombreCampo,
          sinPlata: !esAdmin,
          sufijoArchivo: dayjs().format('YYYY-MM-DD'),
          descripcion: {
            titulo: 'Ficha del animal',
            destacado: caballo.nombre,
            filtros: [],
          },
        },
      );
    } catch (e) {
      notifications.show({
        title: 'No se pudo generar el PDF',
        message: mensajeDeError(e),
        color: 'red',
      });
    } finally {
      setExportando(false);
    }
  };

  // Editar un campo borra su error mientras el usuario lo está corrigiendo.
  const setCampoEvento = <K extends keyof typeof eForm>(key: K, val: (typeof eForm)[K]) => {
    setEForm((p) => ({ ...p, [key]: val }));
    setEErrores((prev) => sinError(prev, key as string));
  };

  /**
   * Corrección MANUAL de la condición, sin evento de por medio.
   *
   * El camino normal es registrar el evento (una enfermedad, un alta médica, un
   * tacto): eso deja rastro en el historial y es lo que hay que mirar dentro de
   * seis meses. Esto es el escape para cuando nadie cargó el evento o quedó mal
   * — no escribe nada en el historial, y por eso el menú lo dice con todas las
   * letras en vez de ofrecerlo como si fuera equivalente.
   */
  const guardarCondiciones = async (condiciones: CondicionCaballo[]) => {
    if (!caballo) return;
    const ok = await updateCondicionesCaballo(caballo.id, condiciones);
    if (!ok) return;
    await fetchCaballos(campoId);
    notifications.show({
      title: 'Condición corregida',
      message: textoCambioDeCondicion(caballo.nombre, condiciones),
      color: 'verde',
    });
  };

  /**
   * Tilda o destilda UNA condición, dejando las demás como estaban.
   *
   * Es lo que hace que el menú sea de casillas y no de opciones excluyentes:
   * marcarle una enfermedad a una yegua preñada no puede sacarle la preñez.
   */
  const alternarCondicion = (condicion: CondicionCaballo) => {
    const actuales = ordenarCondiciones(caballo?.condiciones);
    void guardarCondiciones(
      actuales.includes(condicion)
        ? actuales.filter((c) => c !== condicion)
        : ordenarCondiciones([...actuales, condicion]),
    );
  };

  /**
   * Corrección MANUAL del estado reproductivo, sin evento de por medio.
   *
   * Mismo escape y misma advertencia que `guardarCondiciones`: el camino normal
   * es registrar el servicio, el tacto o el parto, que es lo que queda en el
   * historial. Acá se ofrecen los tres estados y además "Sin registro", porque
   * volver a "todavía no se sabe" es una corrección legítima —se cargó un tacto
   * que no era— y no lo mismo que declararla vacía.
   */
  const guardarEstadoReproductivo = async (estado: EstadoReproductivo | null) => {
    if (!caballo) return;
    const ok = await updateDerivadosCaballo(caballo.id, { estado_reproductivo: estado });
    if (!ok) return;
    await fetchCaballos(campoId);
    notifications.show({
      title: 'Estado reproductivo corregido',
      message: estado === null
        ? `${caballo.nombre} queda sin registro reproductivo.`
        : `${caballo.nombre} queda ${LABEL_ESTADO_REPRODUCTIVO[estado]}.`,
      color: 'verde',
    });
  };

  /**
   * Cambio de CATEGORÍA a mano.
   *
   * Para las de adulto éste es el camino NORMAL, no un escape: pasar de trabajo
   * a descanso y volver es una decisión de manejo que se toma varias veces al
   * año, y atarla a un evento obligaría a inventar cuatro eventos que nadie
   * querría cargar. Para las de cría sí es una corrección — ahí lo que
   * corresponde es registrar el destete o la doma— y por eso el menú las separa
   * y lo aclara.
   */
  const guardarCategoria = async (categoria: CategoriaCaballo) => {
    if (!caballo) return;
    const ok = await updateDerivadosCaballo(caballo.id, { categoria });
    if (!ok) return;
    await fetchCaballos(campoId);
    notifications.show({
      title: 'Categoría actualizada',
      message: `${caballo.nombre} pasa a ${LABEL_CATEGORIA[categoria]}.`,
      color: 'verde',
    });
  };

  /**
   * Cambiar el tipo BORRA el resultado.
   *
   * El campo cambia de forma según el tipo (un desplegable preñada/vacía en un
   * tacto, texto libre en el resto). Sin esto, elegir TACTO, marcar "Preñada" y
   * después cambiar a HERRADO dejaba "Preñada" como resultado del herrado — y
   * al revés, un texto libre viejo quedaba adentro del desplegable como un
   * valor que no es ninguna de las dos opciones.
   */
  const cambiarTipoEvento = (tipo: TipoEvento | '') => {
    setEForm((p) => ({ ...p, tipo, resultado: '', meses_gestacion: '', potrero_destino: '', domador: '' }));
    setEErrores((prev) => ['tipo', 'resultado', 'meses_gestacion', 'potrero_destino', 'domador']
      .reduce((acc, k) => sinError(acc, k), prev));
  };

  // La venta es el único evento por el que entra plata, así que el formulario
  // se comporta distinto. Se deriva de la misma regla que usa useEventos para
  // decidir el signo del movimiento — no se compara con 'VENTA' a mano.
  const esVenta = eForm.tipo !== '' && tipoMovimientoDeEvento(eForm.tipo) === 'INGRESO';

  // Sólo para hembras: ver el comentario del campo Resultado en el modal.
  const esAnemia = eForm.tipo === 'ANEMIA';
  const esMovimiento = eForm.tipo === 'MOVIMIENTO';
  // El potrero donde ya está no se ofrece: moverlo ahí no movería nada.
  const potrerosDestino = potreros.filter((p) => p.id !== caballo?.potrero_id);

  const preguntaPrenez = eForm.tipo !== ''
    && EVENTOS_QUE_PREGUNTAN_PRENEZ.includes(eForm.tipo)
    && caballo?.sexo === 'HEMBRA';

  // El parto estimado, en vivo mientras se completa el tacto: de los meses
  // elegidos o, si no, del último servicio cargado (src/parto.ts).
  const quedaPrenada = preguntaPrenez && eForm.resultado === RESULTADO_PRENADA;
  const servicio = quedaPrenada ? servicioVigente(eventos, eForm.fecha_evento) : null;
  const partoEstimado = quedaPrenada
    ? estimarParto({
      fechaEvento: eForm.fecha_evento,
      mesesGestacion: eForm.meses_gestacion,
      fechaServicio: servicio,
    })
    : null;

  const handleGuardarEvento = async () => {
    if (!caballo) return;

    const resultado = validar(esquemaEvento, eForm);
    if (!resultado.ok) {
      setEErrores(resultado.errores);
      notifications.show({ message: 'Revisá los campos marcados.', color: 'red' });
      return;
    }
    const datos = resultado.datos;
    const destino = potreros.find((p) => p.id === datos.potrero_destino) ?? null;

    setEErrores({});
    setESaving(true);
    const ok = await addEvento({
      caballo_id: caballo.id,
      establecimiento_id: campoId,
      tipo: datos.tipo,
      fecha_evento: datos.fecha_evento,
      descripcion: datos.descripcion ?? undefined,
      resultado: datos.resultado ?? undefined,
      // null cuando no se cargó o se cargó 0: así no se dispara el movimiento
      // automático de caja por $0.
      costo: datos.costo ?? undefined,
      // Sólo en un análisis de anemia: en el resto esos campos ni se muestran,
      // y algo que quedó escrito antes de cambiar de tipo no viaja.
      datos_extra: datos.tipo === 'ANEMIA'
        ? datosExtraAnemia({
          laboratorio: datos.laboratorio,
          certificado: datos.certificado,
          veterinario: datos.veterinario,
        })
        // Los meses del tacto, como en RodeoControl: quedan en el historial
        // y explican de dónde salió la fecha del parto.
        : datos.meses_gestacion !== null && dejaPrenada(datos.tipo, caballo.sexo, datos.resultado)
          ? { meses_gestacion: datos.meses_gestacion }
          // De dónde salió y a dónde fue, con los nombres copiados: es un
          // hecho histórico y tiene que sobrevivir a que renombren el potrero.
          : datos.tipo === 'MOVIMIENTO' && destino
            ? datosExtraMovimiento(caballo.potrero ?? null, destino)
            : datos.tipo === 'DOMA' && datos.domador
              ? datosExtraDoma(datos.domador)
              : null,
      caballo_nombre: caballo.nombre,
    });

    if (ok && (datos.tipo === 'BAJA' || datos.tipo === 'VENTA')) {
      const estado: EstadoCaballo = datos.tipo === 'VENTA' ? 'VENDIDO' : 'ELIMINADO';
      await updateEstadoCaballo(caballo.id, estado, datos.detalle_baja ?? undefined);
      setESaving(false);
      closeModal();
      notifications.show({
        title: eForm.tipo === 'VENTA' ? 'Animal vendido' : 'Baja registrada',
        message: `${caballo.nombre} fue dado de baja del sistema.`,
        color: 'orange',
      });
      onBaja();
      return;
    }

    // Un evento puede derivar hasta TRES cosas sobre el animal: sus
    // condiciones sanitarias, su estado reproductivo y su etapa. Las tres las
    // deciden funciones puras de types.ts, nunca un `if` acá adentro — es la
    // misma regla que va a necesitar cualquier otro camino que registre
    // eventos (una carga masiva, el día que exista).
    //
    // Se juntan en UN parche y se escriben de una sola vez: con un update por
    // columna serían tres viajes sobre la señal de un campo, y el animal
    // podría quedar a medio actualizar si el segundo falla.
    let avisoCambios: string | null = null;
    if (ok) {
      const enCondicion = efectoEnCondicion(datos.tipo, {
        condicionesActuales: caballo.condiciones,
      });
      const enRepro = efectoEnEstadoReproductivo(datos.tipo, {
        sexo: caballo.sexo,
        estadoActual: caballo.estado_reproductivo,
        resultado: datos.resultado,
      });
      const enCategoria = efectoEnCategoria(datos.tipo, {
        categoriaActual: caballo.categoria,
      });

      // El movimiento cambia el LUGAR del animal: misma regla para la ficha
      // y Masivos (src/datosEvento.ts). `potrero_desde` lo pone el trigger.
      const enPotrero = efectoDeMovimiento(datos.tipo, {
        potreroActual: caballo.potrero_id,
        destino: datos.potrero_destino,
      });

      const cambios = {
        ...(enCondicion.cambia ? { condiciones: enCondicion.condiciones } : {}),
        ...(enRepro.cambia ? { estado_reproductivo: enRepro.estado } : {}),
        ...(enCategoria.cambia ? { categoria: enCategoria.categoria } : {}),
        ...(enPotrero.cambia ? { potrero_id: enPotrero.potrero_id, parcela_id: enPotrero.parcela_id } : {}),
      };

      if (Object.keys(cambios).length > 0) {
        const movido = await updateDerivadosCaballo(caballo.id, cambios);
        await fetchCaballos(campoId);
        avisoCambios = [
          textoCambiosDeEvento(caballo.nombre, {
            condiciones: cambios.condiciones,
            estadoReproductivo: cambios.estado_reproductivo,
            categoria: cambios.categoria,
          }),
          movido && enPotrero.cambia && destino ? `Ahora está en ${destino.nombre}.` : null,
        ].filter(Boolean).join(' ') || null;
      }
    }

    // El parto estimado, anotado solo en la Agenda. Con el servicio de ANTES
    // de este evento (`eventos` todavía no lo trae), que es el que puede
    // haberla dejado preñada. Si falla, `agendarPartos` ya lo avisa.
    let avisoParto: string | null = null;
    if (ok && dejaPrenada(datos.tipo, caballo.sexo, datos.resultado)) {
      const fila = filaAgendaParto({
        campoId,
        caballoId: caballo.id,
        nombre: caballo.nombre,
        fechaEvento: datos.fecha_evento,
        mesesGestacion: datos.meses_gestacion,
        fechaServicio: servicioVigente(eventos, datos.fecha_evento),
      });
      if (fila && await agendarPartos([fila])) {
        avisoParto = `Parto estimado para el ${fechaCorta(fila.fecha_programada)}: quedó anotado en la Agenda.`;
        void fetchAgenda(campoId);
      }
    }

    setESaving(false);
    if (ok) {
      notifications.show({
        title: 'Evento registrado',
        message: [avisoCambios, avisoParto].filter(Boolean).join(' '),
        color: 'verde',
      });
      closeModal();
      setEForm({
        tipo: '', fecha_evento: dayjs().format('YYYY-MM-DD'),
        descripcion: '', resultado: '', costo: '', detalle_baja: '',
        laboratorio: '', certificado: '', veterinario: '', meses_gestacion: '',
        potrero_destino: '', domador: '',
      });
      void fetchEventos(caballoId);
    }
  };

  if (!caballo) {
    return (
      <Center py="xl">
        {loading ? (
          <Cargando que="la ficha" />
        ) : (
          <Stack align="center" gap="xs">
            <Text c="dimmed">Animal no encontrado.</Text>
            <Button variant="default" onClick={onVolver}>Volver</Button>
          </Stack>
        )}
      </Center>
    );
  }

  // El payload de CaballoForm no incluye `estado` ni `detalle_baja` por
  // diseño (ver CaballoPayload en types.ts): este UPDATE no puede tocar el
  // estado del animal ni saltearse la cascada de baja.
  const handleGuardarEdicion = async (payload: CaballoPayload): Promise<boolean> => {
    const { error } = await supabase
      .from('caballos')
      .update(payload)
      .eq('id', caballo.id);

    if (error) {
      notifications.show({ message: mensajeDeError(error), color: 'red' });
      return false;
    }
    notifications.show({ title: 'Datos actualizados', message: '', color: 'verde' });
    await fetchCaballos(campoId);
    setEditando(false);
    return true;
  };

  if (editando) {
    return (
      <CaballoForm
        campoId={campoId}
        caballo={caballo}
        titulo={`Editar ${caballo.nombre}`}
        textoBoton="Guardar cambios"
        onVolver={() => setEditando(false)}
        onGuardar={handleGuardarEdicion}
      />
    );
  }

  const activo = esCaballoActivo(caballo);
  // Dice las condiciones si el animal tiene, y el estado si no. Ver
  // `badgesDeEstado`: la regla es la misma en la ficha y en la hacienda. Acá
  // se muestran TODAS: es la pantalla del animal, no una fila de lista.
  const badgesEstado = badgesDeEstado(caballo);
  const condicionesActuales = ordenarCondiciones(caballo.condiciones);

  // Uno por condición, o uno solo con el estado si no hay ninguna. Van TODOS:
  // es la pantalla del animal, el lugar donde el dato completo tiene que estar.
  // El punto de color queda sólo en el primero — repetido en cada badge, tres
  // puntos seguidos se leen como una lista con viñetas y no como estados.
  const badgesNodo = badgesEstado.map((b, i) => (
    <Badge
      key={b.texto}
      color={b.color}
      variant="light"
      size="lg"
      leftSection={i === 0 ? (
        <Box w={8} h={8} bg={`${b.color}.6`} style={{ borderRadius: '50%' }} />
      ) : undefined}
    >
      {b.texto}
    </Badge>
  ));

  /**
   * El botón que abre cada menú de corrección.
   *
   * Uno solo para los tres menús, con dos formas: en escritorio es chico y
   * discreto al lado del nombre; en el celular es un botón de 44px a media
   * pantalla, que es lo mínimo que se le acierta con el dedo. Con texto
   * siempre, nunca un ícono suelto (regla 1.1 de la skill).
   */
  const botonCorreccion = (icono: ReactNode, texto: string) => (encabezadoApilado ? (
    <Button variant="default" fullWidth leftSection={icono} px="xs">
      {texto}
    </Button>
  ) : (
    // En escritorio también al tamaño normal de la app y no `compact-sm` (26px):
    // el piso de 44px es de toda la app, no sólo del celular, y una notebook
    // con pantalla táctil o alguien con poca puntería con el mouse lo pide igual.
    <Button variant="default" leftSection={icono}>
      {texto}
    </Button>
  ));

  // Corrección a mano de la condición. Sólo para animales que siguen en el
  // campo: en uno vendido o muerto el badge dice el motivo de la baja y
  // marcarlo enfermo no significa nada.
  //
  // Los tres menús reciben el BOTÓN que los abre: en escritorio es el botón
  // con nombre al lado del título, en el celular es el "Cambiar" de cada
  // renglón de la tarjeta "Cambiar estado". Las opciones son las mismas.
  const menuCondicion = (target: ReactNode) => (activo ? (
    <Menu shadow="md" width={240} position="bottom-start">
      <Menu.Target>{target}</Menu.Target>
      <Menu.Dropdown>
        {/* Lo dice sin vueltas: esto NO deja rastro. Lo que se lee dentro de
            seis meses es el historial de eventos. */}
        <Menu.Label>Corrección manual (no queda en el historial)</Menu.Label>
        {/* Casillas, NO opciones excluyentes: un animal puede estar enfermo y
            lesionado a la vez, así que tildar una no puede destildar las otras.
            `closeMenuOnClick={false}` para poder tildar dos seguidas sin
            reabrirlo. */}
        {CONDICIONES_MANUALES.map((c) => {
          const puesta = condicionesActuales.includes(c);
          return (
            <Menu.Item
              key={c}
              closeMenuOnClick={false}
              leftSection={puesta ? <IconCheck size={16} /> : <Box w={16} h={16} />}
              onClick={() => alternarCondicion(c)}
            >
              {LABEL_CONDICION[c]}
            </Menu.Item>
          );
        })}
        <Menu.Divider />
        <Menu.Item
          disabled={condicionesActuales.length === 0}
          onClick={() => void guardarCondiciones([])}
        >
          Quitar todas
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  ) : null);

  // Estado reproductivo: sólo hembras y sólo si sigue en el campo. En un macho
  // el menú no existe, no aparece deshabilitado — un control apagado invita a
  // preguntarse qué falta para encenderlo, y acá no falta nada: no aplica.
  const menuReproductivo = (target: ReactNode) => (activo && caballo.sexo === 'HEMBRA' ? (
    <Menu shadow="md" width={260} position="bottom-start">
      <Menu.Target>{target}</Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>Corrección manual (no queda en el historial)</Menu.Label>
        {/* EXCLUYENTES, a diferencia de las condiciones: una yegua no puede
            estar vacía y preñada a la vez. Por eso son opciones y no casillas,
            y por eso el menú se cierra al elegir. */}
        {ESTADOS_REPRODUCTIVOS_MANUALES.map((e) => (
          <Menu.Item
            key={e}
            leftSection={caballo.estado_reproductivo === e
              ? <IconCheck size={16} />
              : <Box w={16} h={16} />}
            onClick={() => void guardarEstadoReproductivo(e)}
          >
            {LABEL_ESTADO_REPRODUCTIVO[e]}
          </Menu.Item>
        ))}
        <Menu.Divider />
        {/* Volver a "no se sabe" es una corrección legítima —se cargó un tacto
            que no era— y NO es lo mismo que declararla vacía. */}
        <Menu.Item
          disabled={caballo.estado_reproductivo == null}
          onClick={() => void guardarEstadoReproductivo(null)}
        >
          Sin registro
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  ) : null);

  // Categoría. Para las de adulto éste es el camino NORMAL; para las de cría,
  // una corrección. El menú los separa y lo dice.
  const menuCategoria = (target: ReactNode) => (activo ? (
    <Menu shadow="md" width={280} position="bottom-start">
      <Menu.Target>{target}</Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>Adultos</Menu.Label>
        {CATEGORIAS_ADULTO.map((c) => (
          <Menu.Item
            key={c}
            leftSection={caballo.categoria === c ? <IconCheck size={16} /> : <Box w={16} h={16} />}
            onClick={() => void guardarCategoria(c)}
          >
            {LABEL_CATEGORIA[c]}
          </Menu.Item>
        ))}
        <Menu.Divider />
        {/* Lo normal para una cría es registrar el evento —el destete, la
            doma—, que además queda en el historial. Esto es el escape para
            cuando nadie lo cargó. */}
        <Menu.Label>Cría · lo normal es registrar el evento</Menu.Label>
        {CATEGORIAS_CRIA.map((c) => (
          <Menu.Item
            key={c}
            leftSection={caballo.categoria === c ? <IconCheck size={16} /> : <Box w={16} h={16} />}
            onClick={() => void guardarCategoria(c)}
          >
            {LABEL_CATEGORIA[c]}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  ) : null);

  // Disponible también para animales dados de baja: corregir un microchip mal
  // cargado sigue siendo válido después de la venta.
  const botonEditar = (
    <Button
      variant="default"
      leftSection={<IconPencil size={18} />}
      onClick={() => setEditando(true)}
      fullWidth={encabezadoApilado}
      style={{ flexShrink: 0 }}
    >
      Editar
    </Button>
  );

  /** Las dos prácticas de sanidad, que se dibujan igual. */
  const practicas = [
    { tipo: 'VACUNACION' as const, estado: vacunacion },
    { tipo: 'DESPARASITACION' as const, estado: desparasitacion },
  ];


  // -------------------------------------------------------------------------
  // Tarjetas de la ficha. Se escriben UNA vez y se acomodan de dos formas:
  // en dos columnas (escritorio) o en pestañas (celular). Con dos copias, el
  // mismo dato terminaría viéndose distinto según el aparato.
  // -------------------------------------------------------------------------
  const tarjetaDatos = (
    <Paper withBorder p="md" radius="md">
      <TituloTarjeta
        icono={<IconFileDescription size={18} />}
        texto="Datos principales"
      />
      <Stack gap={0} mt="sm">
        <SimpleGrid cols={{ base: 2, sm: 3 }} spacing="sm">
          <Dato rotulo="Categoría">
            <Text>{textoCategoria(caballo.categoria)}</Text>
          </Dato>
          <Dato rotulo="Sexo">
            <Text>{caballo.sexo === 'MACHO' ? 'Macho' : 'Hembra'}</Text>
          </Dato>
          {/* Qué ES el animal, que es una pregunta distinta de en qué
              etapa está. Va acá arriba, al lado de la categoría y el
              sexo: los tres se leen juntos. */}
          <Dato rotulo="Tipo">
            <Text>{textoTipo(caballo.tipo)}</Text>
          </Dato>
        </SimpleGrid>
        <Divider my="sm" />
        <SimpleGrid cols={{ base: 2, sm: 3 }} spacing="sm">
          <Dato rotulo="Generación">
            <Text>{caballo.generacion ?? '—'}</Text>
          </Dato>
          {/* El color NUNCA va solo: la letra se lee igual con
              cualquier visión del color. */}
          <Dato rotulo="Calificación">
            {caballo.calificacion
              ? (
                <Badge color={colorCalificacion(caballo.calificacion)} variant="light">
                  {LABEL_CALIFICACION[caballo.calificacion]}
                </Badge>
              )
              : <Text c="dimmed">Sin calificar</Text>}
          </Dato>
          {/* Sólo hembras: en un macho la fila no existe, y no va un
              guión — un guión se lee como "falta cargar esto". */}
          {caballo.sexo === 'HEMBRA' && (
            <Dato rotulo="Estado reproductivo">
              {caballo.estado_reproductivo
                ? (
                  <Badge
                    color={colorEstadoReproductivo(caballo.estado_reproductivo)}
                    variant="light"
                  >
                    {LABEL_ESTADO_REPRODUCTIVO[caballo.estado_reproductivo]}
                  </Badge>
                )
                : <Text c="dimmed">Sin registro</Text>}
            </Dato>
          )}
        </SimpleGrid>
        <Divider my="sm" />
        <SimpleGrid cols={{ base: 2, sm: 3 }} spacing="sm">
          <Dato rotulo="Fecha de nacimiento">
            <Text>{fechaCorta(caballo.fecha_nacimiento)}</Text>
          </Dato>
          <Dato rotulo="Edad">
            <Text>{edadDe(caballo.fecha_nacimiento) ?? '—'}</Text>
          </Dato>
          <Dato rotulo="Pelaje">
            <Text>{textoPelaje(caballo.pelaje)}</Text>
          </Dato>
        </SimpleGrid>
        <Divider my="sm" />
        <SimpleGrid cols={{ base: 2, sm: 3 }} spacing="sm">
          <Dato rotulo="Raza"><Text>{caballo.raza ?? '—'}</Text></Dato>
          <Dato rotulo="Tipo de origen">
            <Text>{textoOrigen(caballo.tipo_origen)}</Text>
          </Dato>
          <Dato rotulo="Potrero">
            <Text>{caballo.potrero?.nombre ?? '—'}</Text>
          </Dato>
        </SimpleGrid>
        <Divider my="sm" />
        <SimpleGrid cols={{ base: 2, sm: 3 }} spacing="sm">
          <Dato rotulo="Microchip">
            {/* Quince dígitos sin espacios no se parten solos: en media
                columna de celular se salían de la tarjeta. */}
            <Text style={{ overflowWrap: 'anywhere' }}>{caballo.microchip ?? '—'}</Text>
          </Dato>
          {/* Es la fecha en que se CARGÓ en la app, que no
              necesariamente es cuando entró al campo. Se dice así de
              claro y no como "ingreso a la hacienda" a secas. */}
          <Dato rotulo="Alta en el sistema">
            <Text>{fechaCorta(caballo.created_at)}</Text>
          </Dato>
          {/* Anemia infecciosa (AIE): Al día / Positivo / Vencido, DERIVADO
              del último análisis (src/anemia.ts). Sin ningún análisis dice
              "Sin registro" en gris y no "Vencido": nunca haberlo cargado no
              es lo mismo que tenerlo vencido. Debajo, hasta cuándo vale:
              "Al día" a secas no dice si quedan dos meses o dos días. */}
          <Dato rotulo="Anemia (AIE)">
            {anemia.estado === 'SIN_REGISTRO'
              ? <Text c="dimmed">{LABEL_ESTADO_ANEMIA.SIN_REGISTRO}</Text>
              : (
                <>
                  <Badge color={COLOR_ESTADO_ANEMIA[anemia.estado]} variant="light">
                    {LABEL_ESTADO_ANEMIA[anemia.estado]}
                  </Badge>
                  {detalleSituacionAnemia(anemia) && (
                    <Text size="sm" c="dimmed" mt={4}>{detalleSituacionAnemia(anemia)}</Text>
                  )}
                </>
              )}
          </Dato>
        </SimpleGrid>
        {/* Las observaciones a lo ancho y abajo de todo: son texto libre, y en
            un tercio de la tarjeta un párrafo se leía como una columna de
            diarios. */}
        {caballo.notas && (
          <>
            <Divider my="sm" />
            <Dato rotulo="Observaciones"><Text>{caballo.notas}</Text></Dato>
          </>
        )}
      </Stack>
    </Paper>
  );

  const tarjetaOrigen = (
    <Paper withBorder p="md" radius="md">
      {/* "Origen y genealogía" y no "Genealogía" a secas: en un
          embrión o en un clon esta tarjeta no muestra padres sino la
          receptora y el centro, y un título que prometa genealogía
          arriba de un centro embrionario se lee como un error. Es el
          mismo título que la tarjeta del formulario. */}
      <TituloTarjeta
        icono={<IconSitemap size={18} />}
        texto="Origen y genealogía"
      />
      {/* Los mismos vínculos que muestra el formulario, y salen de
          la misma función: con dos listas, la ficha podría no mostrar
          un vínculo que sí se puede cargar. */}
      <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="sm" mt="sm">
        {vinculosVisibles(caballo.tipo_origen).map(({ clave, rotulo }) => {
          const v = vinculoParaMostrar(
            {
              id: caballo[`${clave}_id`] ?? null,
              nombre: caballo[`${clave}_nombre`] ?? null,
            },
            caballos,
          );
          return (
            <Dato key={clave} rotulo={rotulo}>
              {v === null
                ? <Text>—</Text>
                : (
                  <Group gap={6} wrap="nowrap" align="center">
                    <Text truncate title={v.texto}>{v.texto}</Text>
                    {/* Un animal de OTRO campo se marca: si no, se
                        lee igual que uno de acá y alguien lo va a
                        buscar a la hacienda sin encontrarlo nunca. */}
                    {v.deAfuera && (
                      <Badge size="sm" variant="light" color="gray">
                        Otro campo
                      </Badge>
                    )}
                  </Group>
                )}
            </Dato>
          );
        })}
      </SimpleGrid>

      {/* Lo propio del ORIGEN —de qué centro salió, el pelaje de la
          receptora, las observaciones—. Va en esta tarjeta y no en la
          de datos porque contesta la misma pregunta que los vínculos:
          de dónde viene el animal. Sólo aparece cuando el origen lo
          pide: en un animal natural la sección no existe, y no van
          guiones — un guión se lee como "falta cargar esto". */}
      {camposDeOrigenVisibles(caballo.tipo_origen).length > 0 && (
        <>
          <Divider my="sm" />
          <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="sm">
            {camposDeOrigenVisibles(caballo.tipo_origen)
              .filter(({ forma }) => forma !== 'notas')
              .map(({ clave, rotulo, forma }) => {
                const valor = forma === 'pelaje'
                  ? textoPelaje(caballo.receptora_pelaje)
                  : (caballo.centro_transferencia ?? '—');
                return (
                  <Dato key={clave} rotulo={rotulo}>
                    {/* El nombre de un centro no entra en una
                        columna de un cuarto de pantalla: se corta y
                        el completo queda en el title, igual que el
                        microchip en la lista de la hacienda. */}
                    <Text truncate title={valor}>{valor}</Text>
                  </Dato>
                );
              })}
          </SimpleGrid>
          {/* Las observaciones del origen sólo si hay algo escrito:
              un rótulo con un guión debajo ocupa el mismo lugar que
              un dato y no dice nada. */}
          {caballo.origen_notas && (
            <Box mt="sm">
              <Dato rotulo="Observaciones del origen">
                <Text>{caballo.origen_notas}</Text>
              </Dato>
            </Box>
          )}
        </>
      )}
    </Paper>
  );

  const tarjetaSalud = (
    <>
      {/* Salud y manejo: TODO derivado del historial de eventos, igual
          que el bloque de sanidad del dashboard. "Sin registro" NO se
          pinta como vencido: un animal recién cargado no tiene
          historial, y decirle que está vencido es sencillamente falso. */}
      <Paper withBorder p="md" radius="md">
        <TituloTarjeta icono={<IconHeartbeat size={18} />} texto="Salud y manejo" />
        <SimpleGrid cols={{ base: 2, xs: 3 }} spacing="md" mt="sm">
          {practicas.map(({ tipo, estado }) => (
            <Box key={tipo}>
              <Text size="sm" c="dimmed">
                Última {LABEL_SANIDAD[tipo].toLowerCase()}
              </Text>
              {/* Sin historial va "Sin registro" y no un guión: el
                  guión se lee como "acá falta cargar un dato", cuando
                  lo cierto es que esa práctica nunca se le hizo, o
                  nunca se anotó. Y NO se pinta de rojo: un animal
                  recién cargado no tiene nada vencido. */}
              <Text fw={600} c={estado.ultima ? undefined : 'dimmed'}>
                {estado.ultima ? fechaCorta(estado.ultima) : 'Sin registro'}
              </Text>
              {estado.vencida !== null && (
                <Badge
                  size="sm"
                  mt={6}
                  variant="light"
                  color={estado.vencida ? 'red' : 'verde'}
                >
                  {estado.vencida ? 'Vencida' : 'Al día'}
                </Badge>
              )}
            </Box>
          ))}
          <Box>
            <Text size="sm" c="dimmed">Eventos registrados</Text>
            <Text fw={600}>{eventos.length}</Text>
          </Box>
        </SimpleGrid>
      </Paper>
    </>
  );

  /**
   * El resultado de un evento en el historial. En un análisis de anemia suma
   * los datos del certificado, y un POSITIVO va en rojo: es el renglón que no
   * se puede pasar de largo al recorrer la historia del animal.
   */
  const lineaResultado = (ev: (typeof eventos)[number]) => {
    const positivoAie = ev.tipo === 'ANEMIA' && ev.resultado === RESULTADO_AIE_POSITIVO;
    // Los datos propios del evento: el certificado de AIE, los meses de
    // gestación, de qué potrero a cuál, el domador. Van aunque no haya
    // resultado: un movimiento no tiene resultado y su dato es éste.
    const papel = textoDatosExtra(ev);
    if (!ev.resultado && !papel) return null;
    return (
      <>
        {ev.resultado && (
          <Text size="sm" c={positivoAie ? 'red' : 'dimmed'} fw={positivoAie ? 600 : undefined}>
            Resultado: {ev.resultado}
          </Text>
        )}
        {papel && <Text size="sm" c="dimmed">{papel}</Text>}
      </>
    );
  };

  const tarjetaHistorial = (
    <Paper withBorder p="md" radius="md">
      <Group justify="space-between" mb="sm" wrap="wrap" gap="sm">
        <TituloTarjeta
          icono={<IconCalendarEvent size={18} />}
          texto="Historial de eventos"
        />
        {/* En el celular no: ya está arriba de todo, en el encabezado. */}
        {activo && !enCelular && (
          <Button leftSection={<IconPlus size={18} />} onClick={openModal}>
            Nuevo evento
          </Button>
        )}
      </Group>

      {/* Buscador y filtros recién con más de cuatro eventos: con uno o dos,
          tres controles arriba de la lista ocupan más que la lista. */}
      {eventos.length > MIN_EVENTOS_PARA_FILTRAR && (
        /* En el celular el buscador va a lo ancho y los dos desplegables de a
           par abajo: los tres apilados eran tres renglones antes del primer
           evento. */
        <SimpleGrid cols={{ base: 2, sm: 3 }} spacing="sm" mb="sm">
          <TextInput
            style={enCelular ? { gridColumn: '1 / -1' } : undefined}
            placeholder="Buscar evento..."
            aria-label="Buscar evento"
            leftSection={<IconSearch size={16} />}
            value={buscado}
            onChange={(e) => setBuscado(e.currentTarget.value)}
          />
          <Select
            placeholder="Todos"
            aria-label="Filtrar por tipo"
            clearable
            data={TIPOS_EVENTO.map((t) => ({ value: t, label: LABEL_EVENTO[t] }))}
            value={filtroTipo || null}
            onChange={(v) => setFiltroTipo((v ?? '') as TipoEvento | '')}
          />
          <Select
            aria-label="Ordenar por"
            data={[
              { value: 'recientes', label: 'Más recientes' },
              { value: 'antiguos', label: 'Más antiguos' },
            ]}
            value={orden}
            onChange={(v) => setOrden((v ?? 'recientes') as 'recientes' | 'antiguos')}
            allowDeselect={false}
          />
        </SimpleGrid>
      )}

      {loadingEventos ? (
        <Cargando que="el historial" chico py="md" />
      ) : eventos.length === 0 ? (
        <Text c="dimmed" py="sm">Sin eventos registrados.</Text>
      ) : eventosVisibles.length === 0 ? (
        <Text c="dimmed" py="sm">Ningún evento coincide con la búsqueda.</Text>
      ) : (
        <Stack gap={0}>
          {eventosVisibles.map((ev, i) => {
            // El importe se pinta con el mismo criterio que el
            // movimiento que generó: una venta entra en verde y con
            // "+", no en rojo como si fuera un gasto más.
            const entra = tipoMovimientoDeEvento(ev.tipo) === 'INGRESO';
            const ultimo = i === eventosVisibles.length - 1;
            return (
              <Box key={ev.id}>
                {/* Más aire entre eventos en el celular: ahí cada
                    uno ocupa varias líneas, y con la separación de
                    escritorio el final de uno se pega al comienzo del
                    siguiente y la línea de tiempo deja de leerse. */}
                <Group
                  gap="sm"
                  wrap="nowrap"
                  py={enCelular ? 'md' : 'sm'}
                  align="stretch"
                >
                  {/* Punto UNIDO por una línea. Los puntos sueltos se
                      leían como viñetas de una lista cualquiera;
                      unidos, la columna se lee como lo que es, una
                      línea de tiempo. El color repite al margen la
                      señal del badge para no tener que ir leyendo
                      cada etiqueta.

                      La línea NO baja del último punto: colgando
                      hacia la nada sugiere que hay más eventos abajo
                      cuando en realidad se terminaron. */}
                  <Box style={{ position: 'relative', width: 12, flexShrink: 0 }}>
                    <Box
                      w={12}
                      h={12}
                      mt={6}
                      bg={`${colorActividad(ev.tipo)}.6`}
                      style={{ borderRadius: '50%', position: 'relative', zIndex: 1 }}
                    />
                    {!ultimo && (
                      <Box
                        style={{
                          position: 'absolute',
                          left: 5,
                          top: 18,
                          bottom: enCelular ? -32 : -16,
                          width: 2,
                          backgroundColor: 'var(--mantine-color-gray-3)',
                        }}
                      />
                    )}
                  </Box>
                  {/* EN CELULAR el evento se apila: fecha y tipo
                      arriba, y debajo la descripción, el resultado y
                      el importe. En una sola línea no entran —eran
                      seis columnas en 360px— y el monto terminaba
                      montado encima de la descripción. */}
                  {enCelular ? (
                    <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
                      <Group gap="xs" wrap="wrap">
                        <Text size="sm" fw={600}>
                          {fechaCorta(ev.fecha_evento)}
                        </Text>
                        <Badge color={colorActividad(ev.tipo)} variant="light" size="sm">
                          {LABEL_EVENTO[ev.tipo]}
                        </Badge>
                      </Group>
                      {ev.descripcion && (
                        <Text size="sm">{ev.descripcion}</Text>
                      )}
                      {lineaResultado(ev)}
                      {esAdmin && ev.costo && (
                        <Text size="sm" fw={700} c={entra ? 'verde.7' : 'red.6'}>
                          {entra ? '+' : '-'}{formatoARS(Number(ev.costo))}
                        </Text>
                      )}
                    </Stack>
                  ) : (
                    <>
                  <Box w={86} style={{ flexShrink: 0 }}>
                    <Text size="sm" fw={600}>{fechaCorta(ev.fecha_evento)}</Text>
                  </Box>
                  <Box w={132} style={{ flexShrink: 0 }}>
                    <Badge color={colorActividad(ev.tipo)} variant="light">
                      {LABEL_EVENTO[ev.tipo]}
                    </Badge>
                  </Box>
                  <Box style={{ flex: 1, minWidth: 0 }}>
                    <Text size="sm">{ev.descripcion ?? '—'}</Text>
                    {lineaResultado(ev)}
                  </Box>
                  {esAdmin && ev.costo && (
                    <Text
                      size="sm"
                      fw={700}
                      c={entra ? 'verde.7' : 'red.6'}
                      style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
                    >
                      {entra ? '+' : '-'}{formatoARS(Number(ev.costo))}
                    </Text>
                  )}
                    </>
                  )}
                  {/* Sin flecha al final: la fila no abre nada, y
                      una flecha promete un destino. En el Registro
                      de actividad la flecha marca justamente las
                      filas que SÍ llevan a algún lado. */}
                </Group>
              </Box>
            );
          })}
        </Stack>
      )}
    </Paper>
  );

  const tarjetaCroquis = (
    <CroquisCaballo
      campoId={campoId}
      caballoId={caballo.id}
      inicial={croquisDe(caballo.croquis)}
      puedeEditar={activo}
      onGuardado={() => { void fetchCaballos(campoId); }}
    />
  );

  const tarjetaResumen = (
    <Paper withBorder p="md" radius="md">
      <TituloTarjeta icono={<IconChartBar size={18} />} texto="Resumen" />
      {/* Fondo teñido = significado, no decoración: cada tarjeta toma
          el color de su familia (verde = actividad, dorado = tiempo,
          violeta = lo que viene). El texto va en el tono 8 del mismo
          color porque sobre un fondo teñido `dimmed` cae por debajo
          del piso de contraste de 4.5:1. */}
      {enCelular ? (
        /* En el celular las tres van APILADAS, una por renglón:
           ícono, rótulo y cifra a la derecha. En tres columnas cada
           tarjeta quedaba en ~95px y la fecha de la próxima tarea
           —que no se parte a propósito— se salía de la caja. */
        <Stack gap="xs" mt="sm">
          {TILES_RESUMEN(resumen).map((t) => (
            <Group
              key={t.rotulo}
              bg={`${t.color}.0`}
              px="sm"
              py="xs"
              gap="sm"
              wrap="nowrap"
              style={{
                border: `1px solid var(--mantine-color-${t.color}-2)`,
                borderRadius: 'var(--mantine-radius-lg)',
              }}
            >
              <ThemeIcon variant="filled" color={`${t.color}.6`} size={36} radius="md">
                {t.icono}
              </ThemeIcon>
              <Text size="sm" fw={500} c={`${t.color}.8`} style={{ flex: 1, minWidth: 0 }}>
                {t.rotulo}
              </Text>
              <Text
                fz={t.chico ? '1rem' : '1.5rem'}
                fw={700}
                lh={1.15}
                c={`${t.color}.8`}
                style={{ whiteSpace: 'nowrap' }}
              >
                {t.valor}
              </Text>
            </Group>
          ))}
        </Stack>
      ) : (
      <SimpleGrid cols={3} spacing="sm" mt="sm">
        {TILES_RESUMEN(resumen).map((t) => (
          <Paper
            key={t.rotulo}
            bg={`${t.color}.0`}
            // Padding chico y no "md": con tres tarjetas dentro de
            // una columna de ~400px, cada una queda en ~110px y el
            // padding grande dejaba menos de 80px de texto útil —
            // ahí la fecha "03/09/2026" se salía de la caja.
            px="xs"
            py="sm"
            radius="lg"
            ta="center"
            style={{
              border: `1px solid var(--mantine-color-${t.color}-2)`,
              minWidth: 0,
            }}
          >
            <ThemeIcon
              variant="filled"
              color={`${t.color}.6`}
              size={40}
              radius="md"
              mb={6}
            >
              {t.icono}
            </ThemeIcon>
            <Text
              fz={t.chico ? '0.95rem' : '1.9rem'}
              fw={700}
              lh={1.15}
              c={`${t.color}.8`}
              // La fecha no se parte al medio: "03/09/" en una línea
              // y "2026" en la otra no se lee como una fecha.
              style={{ whiteSpace: 'nowrap' }}
            >
              {t.valor}
            </Text>
            <Text size="xs" c={`${t.color}.8`} mt={4} lh={1.3}>
              {t.rotulo}
            </Text>
          </Paper>
        ))}
      </SimpleGrid>
      )}
    </Paper>
  );

  const botonExportar = (
    <>
      {/* Exporta la ficha ENTERA de este animal, no lo que se ve
          filtrado en pantalla: es el documento del caballo, no un
          informe de la vista. */}
      <Button
        size="md"
        leftSection={<IconDownload size={20} />}
        loading={exportando}
        onClick={handleExportar}
        fullWidth
      >
        Exportar caballo
      </Button>
    </>
  );

  // -------------------------------------------------------------------------
  // CELULAR (hasta 48em). Rediseño del 27/11/2026: la ficha apilada medía
  // siete tarjetas, el historial —lo que más se usa a campo— quedaba a cuatro
  // pantallas de scroll, y arriba de todo había cuatro botones de corrección
  // antes del primer dato. Ahora: un encabezado con lo justo y dos acciones,
  // y el resto repartido en tres pestañas, igual que la ficha del potrero.
  // -------------------------------------------------------------------------

  /** "Recría · Padrillo · 2 años": lo que se pregunta primero de un animal. */
  const resumenIdentidad = [
    textoCategoria(caballo.categoria),
    caballo.tipo ? LABEL_TIPO[caballo.tipo] : null,
    edadDe(caballo.fecha_nacimiento),
  ].filter(Boolean).join(' · ');

  const menuOpciones = (
    <Menu shadow="md" width={240} position="bottom-end">
      <Menu.Target>
        {/* Ancho propio y no media pantalla: así "Nuevo evento" se lleva el
            resto y entra entero (a la mitad de 360px se cortaba en "Nuevo
            event"). Con el animal dado de baja va solo y a lo ancho. */}
        <Button
          variant="default"
          fullWidth={!activo}
          leftSection={<IconDotsVertical size={18} />}
          style={{ flexShrink: 0 }}
        >
          Opciones
        </Button>
      </Menu.Target>
      <Menu.Dropdown>
        {/* Editar también en un animal dado de baja: corregir un microchip
            mal cargado sigue valiendo después de la venta. */}
        <Menu.Item leftSection={<IconPencil size={18} />} onClick={() => setEditando(true)}>
          Editar datos
        </Menu.Item>
        <Menu.Item
          leftSection={<IconDownload size={18} />}
          onClick={() => void handleExportar()}
          disabled={exportando}
        >
          {exportando ? 'Generando el PDF…' : 'Exportar ficha (PDF)'}
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );

  const encabezadoCelular = (
    <Stack gap="sm">
      <Box>
        <Title order={1} fz="1.6rem" lh={1.15} style={{ overflowWrap: 'anywhere' }}>
          {caballo.nombre}
        </Title>
        <Text c="dimmed" mt={2}>{resumenIdentidad}</Text>
      </Box>
      <Group gap="xs" wrap="wrap">{badgesNodo}</Group>
      {/* Dos acciones y no cinco: registrar un evento es lo que se hace a
          campo; lo demás vive en "Opciones" o en la tarjeta "Cambiar estado".
          En un animal dado de baja no se registran eventos y "Opciones" va a
          lo ancho. */}
      <Group gap="xs" wrap="nowrap">
        {activo && (
          <Button leftSection={<IconPlus size={18} />} onClick={openModal} style={{ flex: 1 }}>
            Nuevo evento
          </Button>
        )}
        {menuOpciones}
      </Group>
    </Stack>
  );

  /** Un renglón de "Cambiar estado": qué es, cómo está y el botón. */
  const renglonEstado = (
    rotulo: string,
    valor: ReactNode,
    menu: (target: ReactNode) => ReactNode,
  ) => (
    <Group justify="space-between" wrap="nowrap" gap="sm" py={6}>
      <Box style={{ minWidth: 0 }}>
        <Text size="sm" c="dimmed">{rotulo}</Text>
        <Box mt={2}>{valor}</Box>
      </Box>
      {menu(
        <Button variant="default" leftSection={<IconArrowsExchange size={16} />} style={{ flexShrink: 0 }}>
          Cambiar
        </Button>,
      )}
    </Group>
  );

  /*
    Las correcciones a mano, que en escritorio van como botones al lado del
    nombre. En el celular eran cuatro botones de 44px ARRIBA del primer dato;
    acá van con su valor actual al lado, que es lo que se quiere ver antes de
    cambiarlo. Sólo para animales que siguen en el campo, igual que los menús.
  */
  const tarjetaCambiarEstado = activo ? (
    <Paper withBorder p="md" radius="md">
      <TituloTarjeta icono={<IconArrowsExchange size={18} />} texto="Cambiar estado" />
      <Text size="sm" c="dimmed" mt={4}>
        Para lo que no se registra con un evento. Lo que se cambia acá no queda en el historial.
      </Text>
      <Stack gap={0} mt="xs">
        {renglonEstado(
          'Condición',
          condicionesActuales.length > 0
            ? (
              <Group gap={6} wrap="wrap">
                {/* Sólo las condiciones: los badges del encabezado suman el
                    estado reproductivo, que tiene su propio renglón abajo. */}
                {condicionesActuales.map((c) => (
                  <Badge key={c} variant="light" color={colorCondicion(c)}>{LABEL_CONDICION[c]}</Badge>
                ))}
              </Group>
            )
            : <Text>Sin novedad</Text>,
          menuCondicion,
        )}
        <Divider />
        {renglonEstado('Categoría', <Text>{textoCategoria(caballo.categoria)}</Text>, menuCategoria)}
        {caballo.sexo === 'HEMBRA' && (
          <>
            <Divider />
            {renglonEstado(
              'Estado reproductivo',
              caballo.estado_reproductivo
                ? (
                  <Badge color={colorEstadoReproductivo(caballo.estado_reproductivo)} variant="light">
                    {LABEL_ESTADO_REPRODUCTIVO[caballo.estado_reproductivo]}
                  </Badge>
                )
                : <Text c="dimmed">Sin registro</Text>,
              menuReproductivo,
            )}
          </>
        )}
      </Stack>
    </Paper>
  ) : null;

  const fichaEnPestanas = (
    <Tabs
      value={pestana}
      onChange={setPestana}
      variant="pills"
      keepMounted={false}
      classNames={{ tab: tabsCss.tab }}
    >
      {/* Etiquetas cortas: son tres y en 360px se reparten ~110px cada una. El
          historial lleva cuántos eventos tiene, así se sabe si vale la pena
          entrar sin tener que abrirlo. */}
      <Tabs.List grow mb="md">
        <Tabs.Tab value="datos">Datos</Tabs.Tab>
        <Tabs.Tab value="historial">Historial ({eventos.length})</Tabs.Tab>
        <Tabs.Tab value="resena">Reseña</Tabs.Tab>
      </Tabs.List>

      {/* En Datos, primero lo que se cambia y las cifras al golpe; la ficha
          completa y el origen, que son consulta, después. */}
      <Tabs.Panel value="datos">
        <Stack gap="md">
          {tarjetaCambiarEstado}
          {tarjetaResumen}
          {tarjetaDatos}
          {tarjetaSalud}
          {tarjetaOrigen}
        </Stack>
      </Tabs.Panel>
      <Tabs.Panel value="historial">{tarjetaHistorial}</Tabs.Panel>
      <Tabs.Panel value="resena">{tarjetaCroquis}</Tabs.Panel>
    </Tabs>
  );

  return (
    <>
      {/* Sin padding propio en el celular: el `AppShell.Main` ya pone 16px por
          lado, y sumándole otros 16 la ficha quedaba en ~296px útiles de 360. */}
      <Stack gap="md" p={{ base: 0, sm: 'md' }} maw={1280} mx="auto">
        <Anchor component="button" type="button" onClick={onVolver} c="petroleo.6" fw={500} ta="left">
          <Group gap={6} wrap="nowrap">
            <IconArrowLeft size={18} />
            <span>Volver a {textoVolver}</span>
          </Group>
        </Anchor>

        {/*
          Encabezado: nombre, badges y acciones.

          En ESCRITORIO va todo en una línea —nombre, badges y los menús de
          corrección— con "Editar" contra el borde derecho. El grupo de la
          izquierda se PARTE (`wrap`): con `nowrap`, en un ancho intermedio los
          tres menús empujaban la página entera más allá del borde.

          En el CELULAR eso no entra de ninguna forma: eran nombre + dos badges
          + tres botones en 360px, y como el grupo no se partía, la ficha
          entera quedaba más ancha que la pantalla —header cortado, scroll de
          costado, el croquis afuera—. Ahí va en tres pisos: el nombre solo,
          los badges abajo, y las acciones en una grilla de dos columnas con
          botones de 44px. En escritorio van en una fila, del tamaño normal.
        */}
        {enCelular ? encabezadoCelular : encabezadoApilado ? (
          <Stack gap="sm">
            <Title
              order={1}
              fz={enCelular ? '1.6rem' : '2rem'}
              lh={1.15}
              // Un nombre largo ("LAC Evangelista del Sur") se parte en vez de
              // estirar la pantalla.
              style={{ overflowWrap: 'anywhere' }}
            >
              {caballo.nombre}
            </Title>
            <Group gap="xs" wrap="wrap">{badgesNodo}</Group>
            {/* De a dos; en un animal dado de baja sólo queda "Editar" y va a
                lo ancho, no en media columna con un hueco al lado. */}
            <SimpleGrid cols={activo ? 2 : 1} spacing="xs">
              {menuCondicion(botonCorreccion(<IconVaccine size={16} />, 'Condición'))}
              {menuCategoria(botonCorreccion(<IconArrowsExchange size={16} />, 'Categoría'))}
              {/* "Reproductivo" a secas: "Estado reproductivo" no entra en
                  media columna y se cortaba en "Estado repr…". */}
              {menuReproductivo(botonCorreccion(<IconHeartbeat size={16} />, 'Reproductivo'))}
              {botonEditar}
            </SimpleGrid>
          </Stack>
        ) : (
          <Group justify="space-between" align="center" wrap="nowrap" gap="sm">
            {/* `flex: 1`: sin esto el grupo se achica al mínimo y, en un ancho
                intermedio (una notebook chica con el sidebar), los tres menús
                quedaban uno debajo del otro en vez de repartirse la línea. */}
            <Group gap="sm" align="center" wrap="wrap" style={{ minWidth: 0, flex: 1 }}>
              <Title order={1} fz="2rem" lh={1.1} style={{ overflowWrap: 'anywhere' }}>
                {caballo.nombre}
              </Title>
              {badgesNodo}
              {menuCondicion(botonCorreccion(<IconVaccine size={16} />, 'Condición'))}
              {menuReproductivo(botonCorreccion(<IconHeartbeat size={16} />, 'Estado reproductivo'))}
              {menuCategoria(botonCorreccion(<IconArrowsExchange size={16} />, 'Categoría'))}
            </Group>
            {botonEditar}
          </Group>
        )}

        {enCelular ? fichaEnPestanas : (
          /* Dos columnas en escritorio: a la izquierda lo que se lee en
             detalle, a la derecha la identidad visual y las cifras al golpe. */
          <Grid gutter="md">
            <Grid.Col span={{ base: 12, lg: 8 }}>
              <Stack gap="md">
                {tarjetaDatos}
                {tarjetaOrigen}
                {tarjetaSalud}
                {tarjetaHistorial}
              </Stack>
            </Grid.Col>
            <Grid.Col span={{ base: 12, lg: 4 }}>
              <Stack gap="md">
                {tarjetaCroquis}
                {tarjetaResumen}
                {botonExportar}
              </Stack>
            </Grid.Col>
          </Grid>
        )}
      </Stack>

      <ModalFormulario
        opened={modalOpened}
        onClose={closeModal}
        title="Registrar evento"
        size="md"
      >
        <Stack gap="sm">
          <Select
            label="Tipo"
            required
            placeholder="Seleccioná"
            // La VENTA no se le ofrece a quien no administra: se oculta, no se
            // deshabilita (no hay nada que él pueda hacer para habilitarla).
            data={TIPOS_EVENTO
              .filter((t) => esAdmin || t !== 'VENTA')
              .map((t) => ({ value: t, label: LABEL_EVENTO[t] }))}
            value={eForm.tipo || null}
            onChange={(v) => cambiarTipoEvento((v ?? '') as TipoEvento | '')}
            error={eErrores.tipo}
          />
          <TextInput
            // En la anemia la fecha que importa es la de EXTRACCIÓN: los 60
            // días de validez se cuentan desde ahí, no desde que llegó el
            // resultado del laboratorio.
            label={esAnemia ? 'Fecha de extracción' : 'Fecha'}
            description={esAnemia
              ? `El análisis negativo vale ${PLAZO_ANEMIA_DIAS} días desde esta fecha.`
              : undefined}
            required
            type="date"
            value={eForm.fecha_evento}
            onChange={(e) => setCampoEvento('fecha_evento', e.currentTarget.value)}
            error={eErrores.fecha_evento}
          />
          {/* El destino de un movimiento: sin él no hay movimiento. El
              potrero donde ya está no se ofrece. */}
          {esMovimiento && (
            <Select
              label="¿A qué potrero va?"
              required
              searchable
              placeholder={potrerosDestino.length === 0 ? 'No hay otro potrero cargado' : 'Elegí el potrero'}
              disabled={potrerosDestino.length === 0}
              data={potrerosDestino.map((p) => ({ value: p.id, label: p.nombre }))}
              value={eForm.potrero_destino || null}
              onChange={(v) => setCampoEvento('potrero_destino', v ?? '')}
              error={eErrores.potrero_destino}
              description={`Sale de ${caballo.potrero?.nombre ?? 'ningún potrero'}. Queda en el historial de dónde salió.`}
            />
          )}
          {eForm.tipo === 'DOMA' && (
            <TextInput
              label="Domador"
              placeholder="Quién lo empieza a domar"
              value={eForm.domador}
              onChange={(e) => setCampoEvento('domador', e.currentTarget.value)}
              error={eErrores.domador}
            />
          )}
          <Textarea
            label="Descripción"
            placeholder="Detalle del evento..."
            minRows={2}
            autosize
            value={eForm.descripcion}
            onChange={(e) => setCampoEvento('descripcion', e.currentTarget.value)}
            error={eErrores.descripcion}
          />
          {/* En un tacto o una revisación de preñez el resultado NO es texto
              libre: es preñada o vacía, y de eso depende que el animal quede
              marcado. Escrito a mano, "preñada"/"PREÑADA"/"positivo" son tres
              respuestas distintas para la base y ninguna se puede usar.
              Sólo se pregunta para una hembra: un padrillo no queda preñado, y
              ofrecer la opción invita a cargar un dato imposible. */}
          {esAnemia ? (
            /* Desplegable y obligatorio: de este valor sale el estado de la
               ficha, y escrito a mano "neg"/"negativo"/"NEGATIVO" serían tres
               respuestas distintas. Sin resultado no hay análisis que cargar. */
            <>
              <Select
                label="Resultado"
                required
                placeholder="Seleccioná"
                data={RESULTADOS_AIE}
                value={eForm.resultado || null}
                onChange={(v) => setCampoEvento('resultado', v ?? '')}
                error={eErrores.resultado}
                description={eForm.resultado && eForm.resultado !== RESULTADO_AIE_POSITIVO
                  ? avisoVigencia(eForm.fecha_evento)
                  : undefined}
              />
              {/* Un positivo no es un dato más: la AIE no tiene cura ni
                  vacuna y el animal queda portador. Se dice antes de guardar,
                  con lo que manda la norma (Res. SENASA 617/2005). */}
              {eForm.resultado === RESULTADO_AIE_POSITIVO && (
                <Text size="sm" c="red" fw={500}>
                  {caballo.nombre} va a figurar como positivo a anemia infecciosa. El
                  laboratorio lo comunica al SENASA y el animal tiene que quedar
                  aislado del resto de la tropa.
                </Text>
              )}
              <TextInput
                label="Laboratorio"
                placeholder="Laboratorio de la red oficial"
                value={eForm.laboratorio}
                onChange={(e) => setCampoEvento('laboratorio', e.currentTarget.value)}
                error={eErrores.laboratorio}
              />
              <TextInput
                label="Nº de certificado"
                placeholder="El que figura en el certificado"
                value={eForm.certificado}
                onChange={(e) => setCampoEvento('certificado', e.currentTarget.value)}
                error={eErrores.certificado}
              />
              <TextInput
                label="Veterinario que extrajo la muestra"
                placeholder="Nombre y matrícula"
                value={eForm.veterinario}
                onChange={(e) => setCampoEvento('veterinario', e.currentTarget.value)}
                error={eErrores.veterinario}
              />
            </>
          ) : preguntaPrenez ? (
            <>
              <Select
                label="Resultado"
                placeholder="Seleccioná"
                data={[RESULTADO_PRENADA, RESULTADO_VACIA]}
                value={eForm.resultado || null}
                onChange={(v) => setCampoEvento('resultado', v ?? '')}
                error={eErrores.resultado}
                description={eForm.resultado === RESULTADO_PRENADA
                  ? `${caballo.nombre} va a figurar como preñada.`
                  : (eForm.resultado === RESULTADO_VACIA
                      ? 'Se le saca la marca de preñada, si la tenía.'
                      : undefined)}
              />
              {/* De cuánto está: de acá sale el parto estimado, que se anota
                  solo en la Agenda. La descripción dice la fecha y DE DÓNDE
                  sale, para que se vea antes de guardar si es el servicio
                  equivocado. Opcional: sin meses se usa el último servicio
                  cargado, y sin ninguno de los dos se dice que no se anota. */}
              {quedaPrenada && (
                <Select
                  label="Meses de gestación"
                  placeholder="Sin dato"
                  clearable
                  data={OPCIONES_MESES_GESTACION}
                  value={eForm.meses_gestacion || null}
                  onChange={(v) => setCampoEvento('meses_gestacion', v ?? '')}
                  error={eErrores.meses_gestacion}
                  description={partoEstimado
                    ? `Parto estimado: ${fechaCorta(partoEstimado.fecha)}${partoEstimado.desde === 'servicio'
                      ? `, contando desde el servicio del ${fechaCorta(partoEstimado.servicio)}`
                      : ''}. Se anota solo en la Agenda.`
                    : 'Elegilos para que el parto quede anotado en la Agenda: no hay ningún servicio cargado de donde sacarlo.'}
                />
              )}
            </>
          ) : (
            <Textarea
              label="Resultado"
              placeholder="Resultado u observaciones..."
              minRows={2}
              autosize
              value={eForm.resultado}
              onChange={(e) => setCampoEvento('resultado', e.currentTarget.value)}
              error={eErrores.resultado}
            />
          )}
          {/* El mismo campo cambia de nombre según el evento: en una venta el
              importe es lo que ENTRA, no un gasto. Con la etiqueta "Costo"
              fija, el usuario cargaba el precio de venta ahí igual y terminaba
              registrado como egreso. */}
          <NumberInput
            label={esVenta ? 'Precio de venta' : 'Costo'}
            description={eForm.costo !== ''
              ? (esVenta
                  ? 'Se registra como ingreso en Caja.'
                  : 'Se registra como egreso en Caja.')
              : undefined}
            placeholder="0"
            prefix="$"
            thousandSeparator="."
            decimalSeparator=","
            min={0}
            value={eForm.costo === '' ? '' : Number(eForm.costo)}
            onChange={(v) => setCampoEvento('costo', v === '' ? '' : String(v))}
            error={eErrores.costo}
          />

          {(eForm.tipo === 'BAJA' || eForm.tipo === 'VENTA') && (
            <Textarea
              label={eForm.tipo === 'VENTA' ? 'Detalle de venta' : 'Motivo de baja'}
              placeholder={eForm.tipo === 'VENTA'
                ? 'Comprador, condiciones...'
                : 'Causa del fallecimiento u otro motivo...'}
              minRows={2}
              autosize
              value={eForm.detalle_baja}
              onChange={(e) => setCampoEvento('detalle_baja', e.currentTarget.value)}
              error={eErrores.detalle_baja}
            />
          )}

          {(eForm.tipo === 'BAJA' || eForm.tipo === 'VENTA') && (
            <Text size="sm" c="orange" fw={500}>
              Este evento cambia el estado del animal a{' '}
              {eForm.tipo === 'VENTA' ? 'VENDIDO' : 'ELIMINADO'} y lo retira
              de la hacienda activa.
            </Text>
          )}

          <Group justify="flex-end" mt="xs">
            <Button variant="default" onClick={closeModal} disabled={eSaving}>
              Cancelar
            </Button>
            <Button
              loading={eSaving}
              color={eForm.tipo === 'BAJA' || eForm.tipo === 'VENTA' ? 'orange' : undefined}
              onClick={handleGuardarEvento}
            >
              Guardar evento
            </Button>
          </Group>
        </Stack>
      </ModalFormulario>
    </>
  );
}

export default FichaCaballoView;
