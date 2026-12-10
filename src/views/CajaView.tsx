import EncabezadoVista from '../components/EncabezadoVista';
import Cargando from '../components/Cargando';
import ModalFormulario from '../components/ModalFormulario';
import Planilla from '../components/Planilla';
import { mensajeDeError } from '../errores';
import { Suspense, lazy, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Autocomplete,
  Box,
  Button,
  Center,
  Group,
  Input,
  Menu,
  Modal,
  NumberInput,
  Paper,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Table,
  Text,
  TextInput,
  Textarea,
} from '@mantine/core';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import dayjs from 'dayjs';
import {
  IconChevronDown,
  IconFileTypePdf,
  IconPencil,
  IconPlus,
  IconSearch,
  IconTrash,
  IconTrendingDown,
  IconTrendingUp,
  IconX,
} from '@tabler/icons-react';
import { useCaja } from '../hooks/useCaja';
import ItemLista, { Lista } from '../components/ItemLista';
import SelectorPeriodo from '../components/SelectorPeriodo';
import { coincideEnCampos, formatoARS } from '../formato';
import {
  etiquetaDePeriodo,
  enRango,
  mesDePeriodo,
  periodoInicial,
  rangoDePeriodo,
  sufijoDeArchivo,
} from '../periodo';
import {
  DONDE_SE_CORRIGE,
  LABEL_TIPO_MOVIMIENTO,
  categoriasSugeridas,
  esAFuturo,
  esEditableDesdeCaja,
  origenMovimiento,
  textoCategoriaCaja,
  unificarCategoria,
} from '../caja';
import { descripcionCaja, montoConSigno, totalesDeCaja } from '../informes';
import { esquemaMovimiento, sinError, validar } from '../validaciones';
import type { ErroresCampo } from '../validaciones';
import type { MovimientoCaja, TipoMovimientoCaja } from '../types';

/**
 * El gráfico se carga aparte, no con el resto de la app.
 *
 * recharts pesa ~105 KB gzip: metiéndolo en el bundle principal, TODOS los
 * usuarios lo descargan al abrir la app, incluso los que nunca entran a Caja.
 * Con `lazy` viaja en su propio archivo y sólo baja al abrir esta vista —
 * misma decisión que se tomó con jsPDF para los informes.
 */
const EvolucionCaja = lazy(() => import('../components/EvolucionCaja'));

interface Props {
  campoId: string;
  /** Va impreso en el encabezado del informe descargable. */
  nombreCampo: string;
}

type FiltroTipo = 'TODOS' | TipoMovimientoCaja;

interface FormMovimiento {
  /** Arranca VACÍO: ver el comentario del selector de tipo en el formulario. */
  tipo: '' | TipoMovimientoCaja;
  fecha: string;
  categoria: string;
  detalle: string;
  monto: string;
}

const formVacio = (): FormMovimiento => ({
  tipo: '',
  // Fecha local con dayjs, nunca `toISOString()`: pasadas las 21hs el ISO
  // (UTC) ya está en el día siguiente y precargaba una fecha equivocada.
  fecha: dayjs().format('YYYY-MM-DD'),
  categoria: '',
  detalle: '',
  monto: '',
});

const fechaDDMMYYYY = (fecha: string) => dayjs(fecha).format('DD/MM/YYYY');

/** Verde lo que entra, rojo lo que sale, y el cero sin color: "$0" en verde se lee "al día". */
const colorDeMonto = (n: number, entra: boolean) =>
  n === 0 ? 'gray.7' : entra ? 'verde.7' : 'red.6';

const colorDeBalance = (n: number) => (n === 0 ? 'gray.7' : n > 0 ? 'verde.7' : 'red.6');

/*
  El ORDEN de la pantalla (rediseño del 10/12/2026):

    título ··········· período · Nuevo movimiento
    totales del período, en UNA franja
    buscador · tipo · informe, en UN renglón
    la planilla de movimientos
    el gráfico, al final

  Antes el período —que manda sobre los totales de arriba— estaba DEBAJO del
  gráfico y del buscador: primero se veía el efecto y 500px más abajo el
  control que lo gobierna. Y el gráfico iba antes de la lista, así que en una
  pantalla de 1080 entraban dos movimientos. Lo que se viene a mirar es la
  lista; el gráfico es contexto y va último.
*/
function CajaView({ campoId, nombreCampo }: Props) {
  const {
    movimientos, loading, fetchMovimientos, addMovimiento, updateMovimiento, deleteMovimiento,
  } = useCaja();

  useEffect(() => {
    void fetchMovimientos(campoId);
  }, [campoId]);

  const [filtroTipo, setFiltroTipo] = useState<FiltroTipo>('TODOS');
  const [busqueda, setBusqueda] = useState('');
  // Arranca en "Mes". "Todo el historial" no se ofrece: con años de
  // movimientos la lista es inmanejable y el PDF saldría enorme.
  const [periodo, setPeriodo] = useState(() => periodoInicial('mes'));

  const rango = rangoDePeriodo(periodo);
  const etiquetaPeriodo = etiquetaDePeriodo(periodo);
  const hoy = dayjs().format('YYYY-MM-DD');

  // Los totales se calculan sobre el PERÍODO, sin el filtro de tipo ni el
  // buscador: son el contexto contra el cual se lee la lista de abajo.
  const delPeriodo = movimientos.filter((m) => enRango(m.fecha, rango));
  const totales = totalesDeCaja(delPeriodo);
  const aFuturo = delPeriodo.filter((m) => esAFuturo(m.fecha, hoy)).length;

  const filtrados = delPeriodo
    .filter((m) => filtroTipo === 'TODOS' || m.tipo === filtroTipo)
    .filter((m) => coincideEnCampos(busqueda, [
      textoCategoriaCaja(m.categoria), m.detalle, m.caballo_nombre_en_momento,
    ]));
  const totalFiltrado = totalesDeCaja(filtrados).balance;

  const hayFiltro = busqueda.trim() !== '' || filtroTipo !== 'TODOS';
  const limpiarFiltros = () => { setBusqueda(''); setFiltroTipo('TODOS'); };

  const sugeridas = categoriasSugeridas(movimientos);

  // Mismo corte que el AppShell, medido en el primer render para que la
  // pantalla no se dibuje una vez como escritorio y salte a la del celular.
  const enCelular = useMediaQuery('(max-width: 48em)', false, { getInitialValueInEffect: false });

  // ── Formulario (alta y corrección, el mismo) ──
  const [formAbierto, { open: abrirForm, close: cerrarForm }] = useDisclosure();
  const [editando, setEditando] = useState<MovimientoCaja | null>(null);
  const [mForm, setMForm] = useState<FormMovimiento>(formVacio);
  const [mSaving, setMSaving] = useState(false);
  const [mErrores, setMErrores] = useState<ErroresCampo>({});

  const abrirNuevo = () => {
    setEditando(null);
    setMForm(formVacio());
    setMErrores({});
    abrirForm();
  };

  const abrirEdicion = (m: MovimientoCaja) => {
    setEditando(m);
    setMForm({
      tipo: m.tipo,
      fecha: m.fecha,
      categoria: m.categoria,
      detalle: m.detalle ?? '',
      monto: String(m.monto),
    });
    setMErrores({});
    abrirForm();
  };

  // Editar un campo borra su error mientras el usuario lo está corrigiendo.
  const setCampo = <K extends keyof FormMovimiento>(key: K, val: FormMovimiento[K]) => {
    setMForm((p) => ({ ...p, [key]: val }));
    setMErrores((prev) => sinError(prev, key as string));
  };

  const handleGuardarMovimiento = async () => {
    const resultado = validar(esquemaMovimiento, mForm);
    if (!resultado.ok) {
      setMErrores(resultado.errores);
      notifications.show({ message: 'Revisá los campos marcados.', color: 'red' });
      return;
    }

    setMErrores({});
    setMSaving(true);
    const datos = {
      fecha: resultado.datos.fecha,
      tipo: resultado.datos.tipo,
      // "alimento" se guarda como el "Alimento" que ya existe: si no, son dos
      // categorías y ninguna suma todo lo que se gastó en alimento.
      categoria: unificarCategoria(resultado.datos.categoria, sugeridas),
      detalle: resultado.datos.detalle ?? undefined,
      monto: resultado.datos.monto,
    };
    const ok = editando
      ? await updateMovimiento(editando.id, datos)
      : await addMovimiento({ establecimiento_id: campoId, ...datos });
    setMSaving(false);

    if (ok) {
      notifications.show({
        message: editando ? 'Movimiento corregido' : 'Movimiento registrado',
        color: 'verde',
      });
      cerrarForm();
      void fetchMovimientos(campoId);
    }
  };

  // ── Borrar ──
  const [aBorrar, setABorrar] = useState<MovimientoCaja | null>(null);
  const [borrando, setBorrando] = useState(false);

  const confirmarBorrado = async () => {
    if (!aBorrar) return;
    setBorrando(true);
    const ok = await deleteMovimiento(aBorrar.id);
    setBorrando(false);
    if (ok) {
      notifications.show({ message: 'Movimiento borrado', color: 'verde' });
      setABorrar(null);
      void fetchMovimientos(campoId);
    }
  };

  // ── Informe ──
  const [generando, setGenerando] = useState(false);

  const handleDescargar = async () => {
    setGenerando(true);
    try {
      // El import de jsPDF es dinámico, así que la primera vez tarda un poco
      // más: por eso el botón muestra estado de carga.
      const { descargarInformeCaja } = await import('../pdf');
      await descargarInformeCaja(filtrados, {
        campo: nombreCampo,
        sufijoArchivo: sufijoDeArchivo(periodo),
        descripcion: descripcionCaja(etiquetaPeriodo, filtroTipo, busqueda),
      });
    } catch (e) {
      notifications.show({
        title: 'No se pudo generar el informe',
        message: mensajeDeError(e),
        color: 'red',
      });
    } finally {
      setGenerando(false);
    }
  };

  // ── Piezas ──
  // Funciones que devuelven JSX y no componentes declarados acá adentro: un
  // componente definido dentro del render es un tipo nuevo en cada render y
  // un menú "Opciones" abierto se cerraría solo (mismo criterio que Agenda).

  /**
   * Las acciones de un movimiento, con su nombre escrito. Sólo los cargados a
   * mano: uno automático dice de dónde salió, que es donde se corrige.
   */
  const accionesDe = (m: MovimientoCaja): ReactNode => {
    const origen = origenMovimiento(m);
    if (origen !== 'MANUAL') {
      return (
        <Text size="sm" c="dimmed" title={DONDE_SE_CORRIGE[origen]}>
          {origen === 'EVENTO' ? 'De un evento' : 'De una labor'}
        </Text>
      );
    }
    return (
      <Menu position="bottom-end" shadow="md" withArrow>
        <Menu.Target>
          <Button size="sm" variant="subtle" color="gray" rightSection={<IconChevronDown size={16} />}>
            Opciones
          </Button>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item leftSection={<IconPencil size={18} />} onClick={() => abrirEdicion(m)}>
            Corregir
          </Menu.Item>
          <Menu.Divider />
          <Menu.Item color="red" leftSection={<IconTrash size={18} />} onClick={() => setABorrar(m)}>
            Borrar
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
    );
  };

  const importeDe = (m: MovimientoCaja) => montoConSigno(Number(m.monto), m.tipo === 'INGRESO');
  const colorImporte = (m: MovimientoCaja) => (m.tipo === 'INGRESO' ? 'verde.7' : 'red.6');

  const botonNuevo = (
    <Button leftSection={<IconPlus size={16} />} onClick={abrirNuevo} fullWidth={enCelular}>
      Nuevo movimiento
    </Button>
  );

  const selectorPeriodo = (
    <SelectorPeriodo
      valor={periodo}
      onChange={setPeriodo}
      calendario
      opciones={['dia', 'semana', 'mes']}
    />
  );

  /*
    Los totales, en UNA franja con el período dicho UNA vez. Eran tres
    tarjetas de 500px que repetían "· Diciembre 2026" cada una, con el número
    perdido a la izquierda. En el celular van de a renglón dentro de la misma
    tarjeta: tres tarjetas apiladas se comían media pantalla.
  */
  const cifras = [
    { rotulo: 'Ingresos', monto: totales.ingresos, color: colorDeMonto(totales.ingresos, true) },
    { rotulo: 'Egresos', monto: totales.egresos, color: colorDeMonto(totales.egresos, false) },
    { rotulo: 'Balance', monto: totales.balance, color: colorDeBalance(totales.balance) },
  ];

  const franjaTotales = (
    <Paper withBorder radius="md" p={0} style={{ overflow: 'hidden' }}>
      <Group justify="space-between" px="md" py={8} bg="petroleo.0" gap="xs" wrap="wrap">
        <Text size="sm" fw={700} c="petroleo.8">{etiquetaPeriodo}</Text>
        {/* Un movimiento con fecha posterior a hoy entra en los totales:
            mejor decirlo que dejar que el balance no cierre con la memoria
            de quien lo mira. */}
        {aFuturo > 0 && (
          <Text size="sm" c="orange.6" fw={600}>
            Incluye {aFuturo} {aFuturo === 1 ? 'movimiento' : 'movimientos'} con fecha a futuro
          </Text>
        )}
      </Group>
      {enCelular ? (
        <Stack gap={4} p="md" pt="sm">
          {cifras.map((t, i) => (
            <Group
              key={t.rotulo}
              justify="space-between"
              wrap="nowrap"
              pt={i === 2 ? 6 : 0}
              style={i === 2 ? { borderTop: '1px solid var(--mantine-color-gray-3)' } : undefined}
            >
              <Text fw={i === 2 ? 700 : 500}>{t.rotulo}</Text>
              <Text fw={700} fz="1.25rem" c={t.color}>{formatoARS(t.monto)}</Text>
            </Group>
          ))}
        </Stack>
      ) : (
        <SimpleGrid cols={3} spacing={0}>
          {cifras.map((t, i) => (
            <Box
              key={t.rotulo}
              px="md"
              py="sm"
              style={i > 0 ? { borderLeft: '1px solid var(--mantine-color-gray-3)' } : undefined}
            >
              <Text size="sm" c="dimmed" fw={i === 2 ? 700 : 500}>{t.rotulo}</Text>
              <Text fw={700} fz="1.5rem" lh={1.25} c={t.color}>{formatoARS(t.monto)}</Text>
            </Box>
          ))}
        </SimpleGrid>
      )}
    </Paper>
  );

  /*
    Buscador, tipo e informe en UN renglón. El informe va al final y pegado a
    los filtros: exporta EXACTAMENTE lo que se ve, y estar al lado de los
    controles que definen ese recorte es lo que hace obvio que uno depende del
    otro. El tipo pasó de desplegable a tres botones: son tres opciones y se
    eligen de un toque.
  */
  const buscador = (
    <TextInput
      placeholder="Buscar categoría, detalle o animal"
      aria-label="Buscar movimiento"
      leftSection={<IconSearch size={18} />}
      value={busqueda}
      onChange={(e) => setBusqueda(e.currentTarget.value)}
      rightSection={busqueda !== '' ? (
        <IconX
          size={18}
          role="button"
          aria-label="Borrar búsqueda"
          style={{ cursor: 'pointer' }}
          onClick={() => setBusqueda('')}
        />
      ) : undefined}
    />
  );

  const filtroDeTipo = (
    <SegmentedControl
      value={filtroTipo}
      onChange={(v) => setFiltroTipo(v as FiltroTipo)}
      data={[
        { value: 'TODOS', label: 'Todos' },
        { value: 'INGRESO', label: 'Ingresos' },
        { value: 'EGRESO', label: 'Egresos' },
      ]}
      aria-label="Ver ingresos, egresos o todos"
      color="petroleo"
      fullWidth={enCelular}
    />
  );

  const botonInforme = (
    <Button
      variant="default"
      fullWidth={enCelular}
      leftSection={<IconFileTypePdf size={18} />}
      loading={generando}
      disabled={filtrados.length === 0}
      onClick={handleDescargar}
    >
      Generar informe
    </Button>
  );

  const vacio = (
    <Center py="xl">
      <Stack align="center" gap="xs">
        {/* "No hubo movimientos" y "ninguno coincide" no son lo mismo: con el
            primer mensaje, alguien con un filtro puesto cree que el período
            quedó vacío. */}
        <Text c="dimmed" ta="center">
          {hayFiltro
            ? 'Ningún movimiento coincide con los filtros.'
            : 'Sin movimientos para este período.'}
        </Text>
        {hayFiltro && (
          <Button variant="light" onClick={limpiarFiltros}>Limpiar filtros</Button>
        )}
      </Stack>
    </Center>
  );

  /*
    EN ESCRITORIO es una PLANILLA: filas todas iguales, cinco datos por fila,
    que se recorren de arriba abajo — el caso de `Planilla` y no el de
    `ItemLista`. Eran tarjetas de ~105px con el importe a 1500px de la
    categoría: entraban dos por pantalla. Sin banda de título: el período ya
    lo dice la franja de totales que tiene justo arriba.
  */
  const planilla = (
    <Planilla minWidth={760} layout="fixed">
      <Table.Thead>
        <Table.Tr>
          <Table.Th w={120}>Fecha</Table.Th>
          <Table.Th w="22%">Categoría</Table.Th>
          <Table.Th>Detalle</Table.Th>
          <Table.Th w="16%">Animal</Table.Th>
          <Table.Th w={150} ta="right">Importe</Table.Th>
          <Table.Th w={140} aria-label="Acciones" />
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {filtrados.map((m) => (
          <Table.Tr key={m.id}>
            <Table.Td>
              <Text size="sm">{fechaDDMMYYYY(m.fecha)}</Text>
              {esAFuturo(m.fecha, hoy) && (
                <Text size="sm" c="orange.6" fw={600}>A futuro</Text>
              )}
            </Table.Td>
            <Table.Td>
              <Text size="sm" fw={600} truncate title={textoCategoriaCaja(m.categoria)}>
                {textoCategoriaCaja(m.categoria)}
              </Text>
            </Table.Td>
            {/* El detalle es CONTENIDO y va en gris 7, como en el registro. */}
            <Table.Td>
              <Text size="sm" c="gray.7" truncate title={m.detalle ?? undefined}>{m.detalle ?? ''}</Text>
            </Table.Td>
            <Table.Td>
              <Text size="sm" truncate>{m.caballo_nombre_en_momento ?? ''}</Text>
            </Table.Td>
            {/* El signo va siempre al lado del color: el color nunca va solo.
                Por eso no hay columna ni badge de "tipo" — decían lo mismo
                una tercera vez. */}
            <Table.Td ta="right">
              <Text size="sm" fw={700} c={colorImporte(m)} style={{ whiteSpace: 'nowrap' }}>
                {importeDe(m)}
              </Text>
            </Table.Td>
            <Table.Td ta="right">{accionesDe(m)}</Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
      {/* El total de lo que se VE: con un filtro puesto no es el balance de
          la franja de arriba, y por eso lo dice. */}
      {filtrados.length > 1 && (
        <Table.Tfoot>
          <Table.Tr>
            <Table.Td colSpan={4}>
              {hayFiltro ? 'Total de lo filtrado' : 'Total'} · {filtrados.length} movimientos
            </Table.Td>
            <Table.Td ta="right" style={{ whiteSpace: 'nowrap' }}>
              <Text span fw={700} size="sm" c={colorDeBalance(totalFiltrado)}>
                {formatoARS(totalFiltrado)}
              </Text>
            </Table.Td>
            <Table.Td />
          </Table.Tr>
        </Table.Tfoot>
      )}
    </Planilla>
  );

  /* EN CELULAR sigue siendo una lista: seis columnas en 360px dejan diez
     caracteres a cada una y el detalle queda cortado en la primera palabra. */
  const lista = (
    <Lista>
      {filtrados.map((m) => (
        <ItemLista
          key={m.id}
          primario={textoCategoriaCaja(m.categoria)}
          secundario={[
            fechaDDMMYYYY(m.fecha),
            esAFuturo(m.fecha, hoy) ? 'a futuro' : null,
            m.caballo_nombre_en_momento,
          ].filter(Boolean).join(' · ')}
          terciario={m.detalle ?? undefined}
          valor={importeDe(m)}
          colorValor={colorImporte(m)}
          derecha={esEditableDesdeCaja(m) ? accionesDe(m) : undefined}
        />
      ))}
    </Lista>
  );

  return (
    <>
      <Stack gap="md">
        <EncabezadoVista
          titulo="Caja / Economía"
          // El período va AL LADO del título y no entre los filtros: manda
          // sobre los totales de la franja de abajo, y un control tiene que
          // estar antes de lo que gobierna.
          acciones={!enCelular && (
            <>
              {selectorPeriodo}
              {botonNuevo}
            </>
          )}
        />
        {enCelular && (
          <Stack gap="sm">
            {botonNuevo}
            {selectorPeriodo}
          </Stack>
        )}

        {franjaTotales}

        {enCelular ? (
          <Stack gap="sm">
            {buscador}
            {filtroDeTipo}
            {botonInforme}
          </Stack>
        ) : (
          <Group gap="sm" wrap="nowrap">
            <Box style={{ flex: 1, minWidth: 0 }} maw={520}>{buscador}</Box>
            {filtroDeTipo}
            <Box ml="auto">{botonInforme}</Box>
          </Group>
        )}

        {loading ? (
          <Cargando que="los movimientos" />
        ) : filtrados.length === 0 ? (
          vacio
        ) : enCelular ? lista : planilla}

        {/* Al FINAL: es contexto, no lo que se viene a mirar. Recibe TODOS los
            movimientos, sin el buscador ni el tipo. El fallback tiene el alto
            aproximado del gráfico para que nada salte cuando termina de cargar. */}
        <Suspense
          fallback={
            <Paper withBorder p="md" radius="md" h={290}>
              <Cargando que="el gráfico" chico h="100%" />
            </Paper>
          }
        >
          <EvolucionCaja movimientos={movimientos} mesActual={mesDePeriodo(periodo)} />
        </Suspense>
      </Stack>

      <ModalFormulario
        opened={formAbierto}
        onClose={cerrarForm}
        title={editando ? 'Corregir movimiento' : 'Nuevo movimiento'}
      >
        <Stack gap="sm">
          {/* Dos botones grandes y NINGUNO elegido de entrada. Con "Ingreso"
              puesto por defecto —como era antes— un gasto cargado apurado
              entraba como plata que entró, y casi todo lo que se carga a mano
              son gastos. Si no se elige, el esquema lo marca. */}
          <Input.Wrapper label="¿Entra o sale plata?" required error={mErrores.tipo}>
            <Group grow gap="sm" mt={4}>
              {(['EGRESO', 'INGRESO'] as const).map((t) => {
                const elegido = mForm.tipo === t;
                const Icono = t === 'EGRESO' ? IconTrendingDown : IconTrendingUp;
                return (
                  <Button
                    key={t}
                    size="md"
                    variant={elegido ? 'filled' : 'default'}
                    color={t === 'EGRESO' ? 'red.6' : 'verde.7'}
                    leftSection={<Icono size={20} />}
                    aria-pressed={elegido}
                    onClick={() => setCampo('tipo', t)}
                  >
                    {t === 'EGRESO' ? 'Sale (egreso)' : 'Entra (ingreso)'}
                  </Button>
                );
              })}
            </Group>
          </Input.Wrapper>
          <NumberInput
            label="Monto"
            required
            placeholder="0"
            prefix="$"
            min={0}
            thousandSeparator="."
            decimalSeparator=","
            value={mForm.monto === '' ? '' : Number(mForm.monto)}
            onChange={(v) => setCampo('monto', v === '' ? '' : String(v))}
            error={mErrores.monto}
          />
          <TextInput
            label="Fecha"
            required
            type="date"
            value={mForm.fecha}
            onChange={(e) => setCampo('fecha', e.currentTarget.value)}
            error={mErrores.fecha}
          />
          {/* Sugiere las que ya se usaron y deja escribir una nueva. Al
              guardar, lo escrito se unifica con la que ya existe aunque
              cambien tildes o mayúsculas (`unificarCategoria`). */}
          <Autocomplete
            label="Categoría"
            required
            description={sugeridas.length > 0
              ? 'Elegí una que ya usaste o escribí una nueva.'
              : undefined}
            placeholder="Alimento, Sueldos, Veterinaria..."
            data={sugeridas}
            limit={8}
            value={mForm.categoria}
            onChange={(v) => setCampo('categoria', v)}
            error={mErrores.categoria}
          />
          <Textarea
            label="Detalle"
            placeholder="Notas adicionales..."
            minRows={2}
            autosize
            value={mForm.detalle}
            onChange={(e) => setCampo('detalle', e.currentTarget.value)}
            error={mErrores.detalle}
          />
          <Group justify="flex-end" mt="xs">
            <Button variant="default" onClick={cerrarForm} disabled={mSaving}>Cancelar</Button>
            <Button loading={mSaving} onClick={handleGuardarMovimiento}>
              {editando ? 'Guardar cambios' : 'Guardar movimiento'}
            </Button>
          </Group>
        </Stack>
      </ModalFormulario>

      {/* Borrar pide confirmación: es definitivo, y el total del período
          cambia sin que quede rastro. */}
      <Modal
        opened={aBorrar !== null}
        onClose={() => setABorrar(null)}
        title={<Text fw={700}>Borrar el movimiento</Text>}
        centered
        size="sm"
      >
        <Stack>
          {aBorrar && (
            <Text size="sm">
              Se borra el {LABEL_TIPO_MOVIMIENTO[aBorrar.tipo].toLowerCase()}{' '}
              <strong>{textoCategoriaCaja(aBorrar.categoria)}</strong> del{' '}
              {fechaDDMMYYYY(aBorrar.fecha)} por <strong>{formatoARS(Number(aBorrar.monto))}</strong>.
              No se puede recuperar.
            </Text>
          )}
          <Group grow mt="sm">
            <Button variant="default" onClick={() => setABorrar(null)} disabled={borrando}>Cancelar</Button>
            <Button color="red.6" loading={borrando} onClick={() => void confirmarBorrado()}>
              Sí, borrar
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}

export default CajaView;
