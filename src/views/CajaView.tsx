import EncabezadoVista from '../components/EncabezadoVista';
import Cargando from '../components/Cargando';
import ModalFormulario from '../components/ModalFormulario';
import { mensajeDeError } from '../errores';
import { Suspense, lazy, useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Center,
  Group,
  NumberInput,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Textarea,
  Title,
} from '@mantine/core';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import dayjs from 'dayjs';
import { IconFileTypePdf, IconPlus, IconSearch, IconX } from '@tabler/icons-react';
import { useCaja } from '../hooks/useCaja';
import ItemLista, { Lista } from '../components/ItemLista';
import SelectorPeriodo from '../components/SelectorPeriodo';
import { coincideEnCampos } from '../formato';
import {
  etiquetaDePeriodo,
  enRango,
  mesDePeriodo,
  periodoInicial,
  rangoDePeriodo,
  sufijoDeArchivo,
} from '../periodo';

/**
 * El gráfico se carga aparte, no con el resto de la app.
 *
 * recharts pesa ~105 KB gzip: metiéndolo en el bundle principal, TODOS los
 * usuarios lo descargan al abrir la app, incluso los que nunca entran a Caja.
 * Con `lazy` viaja en su propio archivo y sólo baja al abrir esta vista —
 * misma decisión que se tomó con jsPDF para los informes.
 */
const EvolucionCaja = lazy(() => import('../components/EvolucionCaja'));
import { formatoARS } from '../formato';
import { descripcionCaja } from '../informes';
import { esquemaMovimiento, sinError, validar } from '../validaciones';
import type { ErroresCampo } from '../validaciones';

interface Props {
  campoId: string;
  /** Va impreso en el encabezado del informe descargable. */
  nombreCampo: string;
}

function CajaView({ campoId, nombreCampo }: Props) {
  const { movimientos, loading, fetchMovimientos, addMovimiento } = useCaja();

  useEffect(() => {
    void fetchMovimientos(campoId);
  }, [campoId]);

  const [filtroTipo, setFiltroTipo] = useState<'TODOS' | 'INGRESO' | 'EGRESO'>('TODOS');
  const [busqueda, setBusqueda] = useState('');
  // Arranca en "Mes", que es como venía funcionando. "Todas" no se ofrece: con
  // años de movimientos la lista es inmanejable y el PDF saldría enorme.
  const [periodo, setPeriodo] = useState(() => periodoInicial('mes'));

  const rango = rangoDePeriodo(periodo);
  const etiquetaPeriodo = etiquetaDePeriodo(periodo);

  // Los totales se calculan sobre el PERÍODO, sin el filtro de tipo ni el
  // buscador: son el contexto contra el cual se lee la lista de abajo.
  const delPeriodo = movimientos.filter((m) => enRango(m.fecha, rango));

  const filtrados = delPeriodo
    .filter((m) => filtroTipo === 'TODOS' || m.tipo === filtroTipo)
    .filter((m) => coincideEnCampos(busqueda, [
      m.categoria, m.detalle, m.caballo_nombre_en_momento,
    ]));

  const totalIngresos = delPeriodo.filter((m) => m.tipo === 'INGRESO')
    .reduce((acc, m) => acc + Number(m.monto), 0);
  const totalEgresos = delPeriodo.filter((m) => m.tipo === 'EGRESO')
    .reduce((acc, m) => acc + Number(m.monto), 0);
  const balance = totalIngresos - totalEgresos;

  const hayFiltro = busqueda.trim() !== '' || filtroTipo !== 'TODOS';

  const [modalOpened, { open: openModal, close: closeModal }] = useDisclosure();
  const [mForm, setMForm] = useState({
    tipo: 'INGRESO' as 'INGRESO' | 'EGRESO',
    // Fecha local con dayjs, nunca `toISOString()`: pasadas las 21hs el ISO
    // (UTC) ya está en el día siguiente y precargaba una fecha equivocada.
    fecha: dayjs().format('YYYY-MM-DD'),
    categoria: '',
    detalle: '',
    monto: '' as string,
  });
  const [mSaving, setMSaving] = useState(false);
  const [mErrores, setMErrores] = useState<ErroresCampo>({});
  const [generando, setGenerando] = useState(false);
  // Mismo corte que el AppShell, medido en el primer render para que los
  // totales no se dibujen en columnas y salten a la forma del celular.
  const enCelular = useMediaQuery('(max-width: 48em)', false, { getInitialValueInEffect: false });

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

  // Editar un campo borra su error mientras el usuario lo está corrigiendo.
  const setCampo = <K extends keyof typeof mForm>(key: K, val: (typeof mForm)[K]) => {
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
    const ok = await addMovimiento({
      establecimiento_id: campoId,
      fecha: resultado.datos.fecha,
      tipo: resultado.datos.tipo,
      categoria: resultado.datos.categoria,
      detalle: resultado.datos.detalle ?? undefined,
      monto: resultado.datos.monto,
    });
    setMSaving(false);

    if (ok) {
      notifications.show({ message: 'Movimiento registrado', color: 'verde' });
      closeModal();
      setMForm({
        tipo: 'INGRESO', fecha: dayjs().format('YYYY-MM-DD'),
        categoria: '', detalle: '', monto: '',
      });
      void fetchMovimientos(campoId);
    }
  };

  return (
    <>
      <Stack gap="md">
        <EncabezadoVista
          titulo="Caja / Economía"
          acciones={(
            <Button leftSection={<IconPlus size={16} />} onClick={openModal}>
              Nuevo movimiento
            </Button>
          )}
        />

        {enCelular ? (
          /* En el celular los tres totales van en UNA tarjeta, de a renglón,
             con el período dicho una sola vez arriba. Eran tres tarjetas
             apiladas que repetían "· Noviembre 2026" y se comían media
             pantalla antes del gráfico. */
          <Paper withBorder p="md" radius="md">
            <Text size="sm" c="dimmed" mb={6}>{etiquetaPeriodo}</Text>
            <Stack gap={4}>
              {[
                { rotulo: 'Ingresos', monto: totalIngresos, color: 'verde.7' },
                { rotulo: 'Egresos', monto: totalEgresos, color: 'red.6' },
                { rotulo: 'Balance', monto: balance, color: balance >= 0 ? 'verde.7' : 'red.6' },
              ].map((t, i) => (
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
          </Paper>
        ) : (
        <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="sm">
          {/* Las etiquetas dicen el período elegido y no "del mes" fijo: con
              el período en "Hoy", "Ingresos del mes" sería mentira. */}
          <Paper withBorder p="md" radius="md">
            <Text size="sm" c="dimmed">Ingresos · {etiquetaPeriodo}</Text>
            <Title order={3} c="verde.7">{formatoARS(totalIngresos)}</Title>
          </Paper>
          <Paper withBorder p="md" radius="md">
            <Text size="sm" c="dimmed">Egresos · {etiquetaPeriodo}</Text>
            <Title order={3} c="red.6">{formatoARS(totalEgresos)}</Title>
          </Paper>
          <Paper withBorder p="md" radius="md">
            <Text size="sm" c="dimmed">Balance · {etiquetaPeriodo}</Text>
            <Title order={3} c={balance >= 0 ? 'verde.7' : 'red.6'}>
              {formatoARS(balance)}
            </Title>
          </Paper>
        </SimpleGrid>
        )}

        {/* Va entre los totales del mes y los filtros: primero cómo cerró el
            mes que estás mirando, después dónde cae ese mes en la tendencia,
            y recién ahí el detalle. Recibe TODOS los movimientos, sin
            filtrar — el gráfico no responde al filtro de arriba a propósito. */}
        {/* El fallback tiene el alto aproximado del gráfico para que la lista
            de abajo no salte cuando termina de cargar. */}
        <Suspense
          fallback={
            <Paper withBorder p="md" radius="md" h={330}>
              <Cargando que="el gráfico" chico h="100%" />
            </Paper>
          }
        >
          <EvolucionCaja movimientos={movimientos} mesActual={mesDePeriodo(periodo)} />
        </Suspense>

        {/* El botón va en la misma línea que los filtros y pegado al borde
            derecho: exporta EXACTAMENTE lo que se está viendo, así que estar
            al lado de los controles que definen ese recorte es lo que hace
            obvio que uno depende del otro. */}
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

        <Group align="flex-end">
          <SelectorPeriodo
            valor={periodo}
            onChange={setPeriodo}
            opciones={['hoy', 'semana', 'mes', 'dia']}
          />
          <Select
            label="Tipo"
            data={[
              { value: 'TODOS', label: 'Todos' },
              { value: 'INGRESO', label: 'Ingresos' },
              { value: 'EGRESO', label: 'Egresos' },
            ]}
            value={filtroTipo}
            onChange={(v) => v && setFiltroTipo(v as typeof filtroTipo)}
            // A lo ancho en el celular: con 180px fijos quedaba un tercio de
            // fila suelto y el botón de informe flotando a su lado.
            w={enCelular ? '100%' : 180}
            allowDeselect={false}
          />
          <Button
            variant="default"
            ml={enCelular ? 0 : 'auto'}
            fullWidth={enCelular}
            leftSection={<IconFileTypePdf size={18} />}
            loading={generando}
            disabled={filtrados.length === 0}
            onClick={handleDescargar}
          >
            Generar informe
          </Button>
        </Group>

        {loading ? (
          <Cargando que="los movimientos" />
        ) : filtrados.length === 0 ? (
          <Center py="xl">
            <Stack align="center" gap="xs">
              {/* "No hubo movimientos" y "ninguno coincide" no son lo mismo:
                  con el primer mensaje, alguien con la búsqueda puesta cree
                  que ese mes quedó vacío. */}
              <Text c="dimmed" ta="center">
                {hayFiltro
                  ? 'Ningún movimiento coincide con la búsqueda.'
                  : 'Sin movimientos para este período.'}
              </Text>
              {hayFiltro && (
                <Button
                  variant="light"
                  onClick={() => { setBusqueda(''); setFiltroTipo('TODOS'); }}
                >
                  Limpiar búsqueda
                </Button>
              )}
            </Stack>
          </Center>
        ) : (
          <Lista>
            {filtrados.map((m) => {
              const contexto = [
                new Date(m.fecha + 'T12:00:00').toLocaleDateString('es-AR'),
                m.caballo_nombre_en_momento,
              ].filter(Boolean).join(' · ');
              return (
                <ItemLista
                  key={m.id}
                  primario={m.categoria}
                  badges={
                    <Badge color={m.tipo === 'INGRESO' ? 'verde' : 'red'} variant="light">
                      {m.tipo}
                    </Badge>
                  }
                  secundario={contexto}
                  terciario={m.detalle ?? undefined}
                  valor={`${m.tipo === 'INGRESO' ? '+' : '-'}${formatoARS(Number(m.monto))}`}
                  colorValor={m.tipo === 'INGRESO' ? 'verde.7' : 'red.6'}
                />
              );
            })}
          </Lista>
        )}
      </Stack>

      <ModalFormulario opened={modalOpened} onClose={closeModal} title="Nuevo movimiento">
        <Stack gap="sm">
          <Select
            label="Tipo"
            required
            data={[
              { value: 'INGRESO', label: 'Ingreso' },
              { value: 'EGRESO', label: 'Egreso' },
            ]}
            value={mForm.tipo}
            onChange={(v) => v && setCampo('tipo', v as 'INGRESO' | 'EGRESO')}
            allowDeselect={false}
            error={mErrores.tipo}
          />
          <TextInput
            label="Fecha"
            required
            type="date"
            value={mForm.fecha}
            onChange={(e) => setCampo('fecha', e.currentTarget.value)}
            error={mErrores.fecha}
          />
          <TextInput
            label="Categoría"
            required
            placeholder="Alimento, Insumos, Venta de servicios..."
            value={mForm.categoria}
            onChange={(e) => setCampo('categoria', e.currentTarget.value)}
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
          <Group justify="flex-end" mt="xs">
            <Button variant="default" onClick={closeModal} disabled={mSaving}>Cancelar</Button>
            <Button loading={mSaving} onClick={handleGuardarMovimiento}>Guardar movimiento</Button>
          </Group>
        </Stack>
      </ModalFormulario>
    </>
  );
}

export default CajaView;
