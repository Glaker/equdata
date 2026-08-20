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
  Loader,
  Menu,
  Modal,
  NumberInput,
  Paper,
  Select,
  SimpleGrid,
  Stack,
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
  IconChevronRight,
  IconClock,
  IconClockHour4,
  IconDownload,
  IconFileDescription,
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
import CaballoForm from '../components/CaballoForm';
import CroquisCaballo from '../components/CroquisCaballo';
import {
  LABEL_CATEGORIA,
  LABEL_CONDICION,
  badgesDeEstado,
  textoCambioDeCondicion,
  LABEL_EVENTO,
  coincideEnCampos,
  formatoARS,
} from '../formato';
import { croquisDe } from '../croquis';
import { LABEL_SANIDAD } from '../sanidad';
import { edadDe, estadoDePractica, fechaCorta, resumenDeFicha } from '../ficha';
import type { ResumenFicha } from '../ficha';
import {
  RESULTADO_PRENADA,
  RESULTADO_VACIA,
  ordenarCondiciones,
  efectoEnCondicion,
  esCaballoActivo,
  tipoMovimientoDeEvento,
} from '../types';
import type { CaballoPayload, CondicionCaballo, EstadoCaballo, TipoEvento } from '../types';

interface Props {
  caballoId: string;
  campoId: string;
  /** Va impreso en el encabezado del PDF de la ficha. */
  nombreCampo: string;
  onVolver: () => void;
  onBaja: () => void;
}

const TIPOS_EVENTO: TipoEvento[] = [
  'VACUNACION', 'DESPARASITACION', 'ECOGRAFIA', 'TACTO',
  'PREÑEZ', 'PARTO', 'DESTETE', 'DOMA', 'TRATAMIENTO',
  'ENFERMEDAD', 'LESION', 'ALTA_MEDICA',
  'HERRADO', 'DENTADO', 'BAJA', 'VENTA', 'OTRO',
];

/**
 * Los eventos que preguntan si la yegua quedó preñada o vacía.
 *
 * Es la MISMA lista que mira `efectoEnCondicion()` para los dos casos de
 * preñez: si acá se agrega un tipo y allá no (o al revés), el formulario
 * pregunta algo que después no tiene ningún efecto.
 */
const EVENTOS_QUE_PREGUNTAN_PRENEZ: TipoEvento[] = ['TACTO', 'PREÑEZ'];

/**
 * Las condiciones que se pueden poner a mano desde la ficha.
 *
 * "Sin novedad" (la ausencia de condición) va aparte en el menú porque no es
 * una condición más: es sacarlas todas.
 */
const CONDICIONES_MANUALES: CondicionCaballo[] = ['ENFERMO', 'LESIONADO', 'PREÑADA'];

// `LABEL_EVENTO` se mudó a formato.ts cuando el Registro de actividad necesitó
// las mismas etiquetas: con una copia por vista, el mismo evento terminaba
// llamándose distinto según dónde se lo mirara.

const LABEL_ORIGEN: Record<string, string> = {
  NATURAL: 'Natural',
  EMBRION: 'Embrión',
  CLON: 'Clon',
};

function colorEvento(tipo: TipoEvento): string {
  if (['VACUNACION', 'DESPARASITACION', 'TRATAMIENTO', 'ALTA_MEDICA'].includes(tipo)) return 'verde';
  if (['PREÑEZ', 'PARTO', 'DESTETE'].includes(tipo)) return 'dorado';
  // Enfermedad y lesión se pintan como lo que son —el hecho que hay que ver al
  // recorrer el historial—, con los mismos colores que el badge de condición.
  if (tipo === 'ENFERMEDAD') return 'red';
  if (tipo === 'LESION') return 'orange';
  if (['BAJA', 'OTRO'].includes(tipo)) return 'red';
  if (tipo === 'VENTA') return 'orange';
  return 'marino';
}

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
    color: 'violet',
    icono: <IconClockHour4 size={22} />,
    valor: r.proximaTarea ? fechaCorta(r.proximaTarea) : '—',
    rotulo: 'Próxima tarea',
    chico: Boolean(r.proximaTarea),
  },
];

/** Encabezado de tarjeta: ícono en pastilla + título. El mismo en las cuatro. */
function TituloTarjeta({ icono, texto }: { icono: ReactNode; texto: string }) {
  return (
    <Group gap="xs" wrap="nowrap">
      <ThemeIcon variant="light" color="marino" size={32} radius="md">
        {icono}
      </ThemeIcon>
      <Text fw={700} size="lg">{texto}</Text>
    </Group>
  );
}

/** Rótulo chico arriba, valor abajo. La unidad de "Datos principales". */
function Dato({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <Box>
      <Text size="sm" c="dimmed">{rotulo}</Text>
      <Box mt={2}>{children}</Box>
    </Box>
  );
}

function FichaCaballoView({ caballoId, campoId, nombreCampo, onVolver, onBaja }: Props) {
  const { caballos, loading, fetchCaballos } = useCaballos();
  const {
    eventos, loading: loadingEventos, fetchEventos, addEvento,
    updateEstadoCaballo, updateCondicionesCaballo,
  } = useEventos();
  const { tareas, fetchAgenda } = useAgenda();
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

  useEffect(() => {
    void fetchCaballos(campoId);
    void fetchAgenda(campoId);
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
  const resumen = resumenDeFicha(
    eventos,
    caballo?.potrero_desde,
    tareas
      .filter((t) => t.caballo_id === caballoId && !t.completado)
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
        }),
        genealogiaDeFicha(caballo),
        {
          campo: nombreCampo,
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
        message: e instanceof Error ? e.message : 'Probá de nuevo.',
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
   * Cambiar el tipo BORRA el resultado.
   *
   * El campo cambia de forma según el tipo (un desplegable preñada/vacía en un
   * tacto, texto libre en el resto). Sin esto, elegir TACTO, marcar "Preñada" y
   * después cambiar a HERRADO dejaba "Preñada" como resultado del herrado — y
   * al revés, un texto libre viejo quedaba adentro del desplegable como un
   * valor que no es ninguna de las dos opciones.
   */
  const cambiarTipoEvento = (tipo: TipoEvento | '') => {
    setEForm((p) => ({ ...p, tipo, resultado: '' }));
    setEErrores((prev) => sinError(sinError(prev, 'tipo'), 'resultado'));
  };

  // La venta es el único evento por el que entra plata, así que el formulario
  // se comporta distinto. Se deriva de la misma regla que usa useEventos para
  // decidir el signo del movimiento — no se compara con 'VENTA' a mano.
  const esVenta = eForm.tipo !== '' && tipoMovimientoDeEvento(eForm.tipo) === 'INGRESO';

  // Sólo para hembras: ver el comentario del campo Resultado en el modal.
  const preguntaPrenez = eForm.tipo !== ''
    && EVENTOS_QUE_PREGUNTAN_PRENEZ.includes(eForm.tipo)
    && caballo?.sexo === 'HEMBRA';

  const handleGuardarEvento = async () => {
    if (!caballo) return;

    const resultado = validar(esquemaEvento, eForm);
    if (!resultado.ok) {
      setEErrores(resultado.errores);
      notifications.show({ message: 'Revisá los campos marcados.', color: 'red' });
      return;
    }
    const datos = resultado.datos;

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

    // El evento puede sumarle o sacarle condiciones al animal. QUÉ queda lo
    // decide `efectoEnCondicion()` en types.ts, nunca un `if` acá adentro: es
    // la misma regla que va a necesitar cualquier otro camino que registre
    // eventos (una carga masiva, el día que exista).
    let avisoCondicion: string | null = null;
    if (ok) {
      const efecto = efectoEnCondicion(datos.tipo, {
        sexo: caballo.sexo,
        condicionesActuales: caballo.condiciones,
        resultado: datos.resultado,
      });
      if (efecto.cambia) {
        await updateCondicionesCaballo(caballo.id, efecto.condiciones);
        await fetchCaballos(campoId);
        avisoCondicion = textoCambioDeCondicion(caballo.nombre, efecto.condiciones);
      }
    }

    setESaving(false);
    if (ok) {
      notifications.show({
        title: 'Evento registrado',
        message: avisoCondicion ?? '',
        color: 'verde',
      });
      closeModal();
      setEForm({
        tipo: '', fecha_evento: dayjs().format('YYYY-MM-DD'),
        descripcion: '', resultado: '', costo: '', detalle_baja: '',
      });
      void fetchEventos(caballoId);
    }
  };

  if (!caballo) {
    return (
      <Center py="xl">
        {loading ? (
          <Loader />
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
      notifications.show({ message: error.message, color: 'red' });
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

  /** Las dos prácticas de sanidad, que se dibujan igual. */
  const practicas = [
    { tipo: 'VACUNACION' as const, estado: vacunacion },
    { tipo: 'DESPARASITACION' as const, estado: desparasitacion },
  ];

  return (
    <>
      <Stack gap="md" p="md" maw={1280} mx="auto">
        <Anchor component="button" type="button" onClick={onVolver} c="marino.6" fw={500} ta="left">
          <Group gap={6} wrap="nowrap">
            <IconArrowLeft size={18} />
            <span>Volver a Hacienda Activa</span>
          </Group>
        </Anchor>

        <Group justify="space-between" align="center" wrap="wrap" gap="sm">
          <Group gap="sm" align="center" wrap="nowrap">
            <Title order={1} fz="2rem" lh={1.1}>{caballo.nombre}</Title>
            {/* Uno por condición, o uno solo con el estado si no hay ninguna.
                Van TODOS: es la pantalla del animal, el lugar donde el dato
                completo tiene que estar. El punto de color queda sólo en el
                primero — repetido en cada badge, tres puntos seguidos se leen
                como una lista con viñetas y no como estados. */}
            {badgesEstado.map((b, i) => (
              <Badge
                key={b.texto}
                color={b.color}
                variant="light"
                size="lg"
                leftSection={i === 0 ? (
                  <Box
                    w={8}
                    h={8}
                    bg={`${b.color}.6`}
                    style={{ borderRadius: '50%' }}
                  />
                ) : undefined}
              >
                {b.texto}
              </Badge>
            ))}

            {/* Corrección a mano de la condición. Sólo para animales que siguen
                en el campo: en uno vendido o muerto el badge dice el motivo de
                la baja y marcarlo enfermo no significa nada.
                Con texto y no un ícono suelto (regla 1.1 de la skill): el
                ícono solo tiene permiso únicamente en el header de la app. */}
            {activo && (
              <Menu shadow="md" width={240} position="bottom-start">
                <Menu.Target>
                  <Button
                    variant="subtle"
                    size="compact-sm"
                    color="gray"
                    leftSection={<IconVaccine size={16} />}
                  >
                    Condición
                  </Button>
                </Menu.Target>
                <Menu.Dropdown>
                  {/* Lo dice sin vueltas: esto NO deja rastro. Lo que se lee
                      dentro de seis meses es el historial de eventos. */}
                  <Menu.Label>Corrección manual (no queda en el historial)</Menu.Label>
                  {/* Casillas, NO opciones excluyentes: un animal puede estar
                      preñado y enfermo a la vez, así que tildar una no puede
                      destildar las otras. El tilde a la izquierda dice cuáles
                      están puestas sin tener que cerrar el menú y mirar los
                      badges. `closeOnItemClick={false}` para poder tildar dos
                      seguidas sin reabrirlo. */}
                  {CONDICIONES_MANUALES
                    .filter((c) => c !== 'PREÑADA' || caballo.sexo === 'HEMBRA')
                    .map((c) => {
                      const puesta = condicionesActuales.includes(c);
                      return (
                        <Menu.Item
                          key={c}
                          closeMenuOnClick={false}
                          leftSection={puesta
                            ? <IconCheck size={16} />
                            : <Box w={16} h={16} />}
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
            )}
          </Group>
          {/* Disponible también para animales dados de baja: corregir un
              microchip mal cargado sigue siendo válido después de la venta. */}
          <Button
            variant="default"
            leftSection={<IconPencil size={18} />}
            onClick={() => setEditando(true)}
          >
            Editar
          </Button>
        </Group>

        {/* Dos columnas en escritorio: a la izquierda lo que se lee en detalle,
            a la derecha la identidad visual y las cifras al golpe. En mobile se
            apila y el croquis queda abajo — parado en el campo lo primero que
            se busca son los datos, no el dibujo. */}
        <Grid gutter="md">
          <Grid.Col span={{ base: 12, lg: 8 }}>
            <Stack gap="md">
              <Paper withBorder p="md" radius="md">
                <TituloTarjeta
                  icono={<IconFileDescription size={18} />}
                  texto="Datos principales"
                />
                <Stack gap={0} mt="sm">
                  <SimpleGrid cols={{ base: 2, sm: 3 }} spacing="sm">
                    <Dato rotulo="Categoría">
                      <Text>{LABEL_CATEGORIA[caballo.categoria]}</Text>
                    </Dato>
                    <Dato rotulo="Sexo">
                      <Text>{caballo.sexo === 'MACHO' ? 'Macho' : 'Hembra'}</Text>
                    </Dato>
                    <Dato rotulo="Generación">
                      <Text>{caballo.generacion ?? '—'}</Text>
                    </Dato>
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
                      <Text>{caballo.pelaje ?? '—'}</Text>
                    </Dato>
                  </SimpleGrid>
                  <Divider my="sm" />
                  <SimpleGrid cols={{ base: 2, sm: 3 }} spacing="sm">
                    <Dato rotulo="Raza"><Text>{caballo.raza ?? '—'}</Text></Dato>
                    <Dato rotulo="Tipo de origen">
                      <Text>{LABEL_ORIGEN[caballo.tipo_origen] ?? caballo.tipo_origen}</Text>
                    </Dato>
                    <Dato rotulo="Potrero">
                      <Text>{caballo.potrero?.nombre ?? '—'}</Text>
                    </Dato>
                  </SimpleGrid>
                  <Divider my="sm" />
                  <SimpleGrid cols={{ base: 2, sm: 3 }} spacing="sm">
                    <Dato rotulo="Microchip">
                      <Text>{caballo.microchip ?? '—'}</Text>
                    </Dato>
                    {/* Es la fecha en que se CARGÓ en la app, que no
                        necesariamente es cuando entró al campo. Se dice así de
                        claro y no como "ingreso a la hacienda" a secas. */}
                    <Dato rotulo="Alta en el sistema">
                      <Text>{fechaCorta(caballo.created_at)}</Text>
                    </Dato>
                    {caballo.notas && (
                      <Dato rotulo="Observaciones"><Text>{caballo.notas}</Text></Dato>
                    )}
                  </SimpleGrid>
                </Stack>
              </Paper>

              <Paper withBorder p="md" radius="md">
                <TituloTarjeta icono={<IconSitemap size={18} />} texto="Genealogía" />
                <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="sm" mt="sm">
                  <Dato rotulo="Padre"><Text>{caballo.padre?.nombre ?? '—'}</Text></Dato>
                  <Dato rotulo="Madre"><Text>{caballo.madre?.nombre ?? '—'}</Text></Dato>
                  {caballo.tipo_origen === 'EMBRION' && (
                    <>
                      <Dato rotulo="Receptora">
                        <Text>{caballo.receptora?.nombre ?? '—'}</Text>
                      </Dato>
                      <Dato rotulo="Dador"><Text>{caballo.dador?.nombre ?? '—'}</Text></Dato>
                    </>
                  )}
                  {caballo.tipo_origen === 'CLON' && (
                    <Dato rotulo="Dador"><Text>{caballo.dador?.nombre ?? '—'}</Text></Dato>
                  )}
                </SimpleGrid>
              </Paper>

              {/* Salud y manejo: TODO derivado del historial de eventos, igual
                  que el bloque de sanidad del dashboard. "Sin registro" NO se
                  pinta como vencido: un animal recién cargado no tiene
                  historial, y decirle que está vencido es sencillamente falso. */}
              <Paper withBorder p="md" radius="md">
                <TituloTarjeta icono={<IconHeartbeat size={18} />} texto="Salud y manejo" />
                <SimpleGrid cols={{ base: 1, xs: 3 }} spacing="md" mt="sm">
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

              <Paper withBorder p="md" radius="md">
                <Group justify="space-between" mb="sm" wrap="wrap" gap="sm">
                  <TituloTarjeta
                    icono={<IconCalendarEvent size={18} />}
                    texto="Historial de eventos"
                  />
                  {activo && (
                    <Button leftSection={<IconPlus size={18} />} onClick={openModal}>
                      Nuevo evento
                    </Button>
                  )}
                </Group>

                {eventos.length > 0 && (
                  <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="sm" mb="sm">
                    <TextInput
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
                  <Center py="md"><Loader size="sm" /></Center>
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
                                bg={`${colorEvento(ev.tipo)}.6`}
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
                                  <Badge color={colorEvento(ev.tipo)} variant="light" size="sm">
                                    {LABEL_EVENTO[ev.tipo]}
                                  </Badge>
                                </Group>
                                {ev.descripcion && (
                                  <Text size="sm">{ev.descripcion}</Text>
                                )}
                                {ev.resultado && (
                                  <Text size="sm" c="dimmed">Resultado: {ev.resultado}</Text>
                                )}
                                {ev.costo && (
                                  <Text size="sm" fw={700} c={entra ? 'verde.7' : 'red.7'}>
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
                              <Badge color={colorEvento(ev.tipo)} variant="light">
                                {LABEL_EVENTO[ev.tipo]}
                              </Badge>
                            </Box>
                            <Box style={{ flex: 1, minWidth: 0 }}>
                              <Text size="sm">{ev.descripcion ?? '—'}</Text>
                              {ev.resultado && (
                                <Text size="sm" c="dimmed">Resultado: {ev.resultado}</Text>
                              )}
                            </Box>
                            {ev.costo && (
                              <Text
                                size="sm"
                                fw={700}
                                c={entra ? 'verde.7' : 'red.7'}
                                style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
                              >
                                {entra ? '+' : '-'}{formatoARS(Number(ev.costo))}
                              </Text>
                            )}
                              </>
                            )}
                            <IconChevronRight
                              size={18}
                              color="var(--mantine-color-gray-5)"
                              style={{ flexShrink: 0, alignSelf: 'center' }}
                            />
                          </Group>
                        </Box>
                      );
                    })}
                  </Stack>
                )}
              </Paper>
            </Stack>
          </Grid.Col>

          <Grid.Col span={{ base: 12, lg: 4 }}>
            <Stack gap="md">
              <CroquisCaballo
                campoId={campoId}
                caballoId={caballo.id}
                inicial={croquisDe(caballo.croquis)}
                puedeEditar={activo}
                onGuardado={() => { void fetchCaballos(campoId); }}
              />

              <Paper withBorder p="md" radius="md">
                <TituloTarjeta icono={<IconChartBar size={18} />} texto="Resumen" />
                {/* Fondo teñido = significado, no decoración: cada tarjeta toma
                    el color de su familia (verde = actividad, dorado = tiempo,
                    violeta = lo que viene). El texto va en el tono 8 del mismo
                    color porque sobre un fondo teñido `dimmed` cae por debajo
                    del piso de contraste de 4.5:1. */}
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
              </Paper>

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
            </Stack>
          </Grid.Col>
        </Grid>
      </Stack>

      <Modal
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
            data={TIPOS_EVENTO.map((t) => ({ value: t, label: LABEL_EVENTO[t] }))}
            value={eForm.tipo || null}
            onChange={(v) => cambiarTipoEvento((v ?? '') as TipoEvento | '')}
            error={eErrores.tipo}
          />
          <TextInput
            label="Fecha"
            required
            type="date"
            value={eForm.fecha_evento}
            onChange={(e) => setCampoEvento('fecha_evento', e.currentTarget.value)}
            error={eErrores.fecha_evento}
          />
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
          {preguntaPrenez ? (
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
      </Modal>
    </>
  );
}

export default FichaCaballoView;
