import ModalFormulario from '../ModalFormulario';
import { useMemo, useState } from 'react';
import {
  Badge,
  Box,
  Button,
  ColorSwatch,
  Group,
  Menu,
  NumberInput,
  Paper,
  Select,
  Stack,
  Table,
  Tabs,
  Text,
  TextInput,
  Textarea,
  ThemeIcon,
  Title,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import {
  IconArrowLeft,
  IconChevronDown,
  IconEdit,
  IconLeaf,
  IconMapPin,
  IconPlus,
  IconSearch,
  IconTrash,
  IconUsersGroup,
} from '@tabler/icons-react';
import dayjs from 'dayjs';
import {
  textoCategoria,
  badgesDeEstado,
  coincideEnCampos,
  formatoARS,
  microchipCorto,
} from '../../formato';
import { hexDeColor } from '../../geo';
import {
  ACTIVIDADES_LABOR,
  CRITERIOS_LABOR_VACIOS,
  LABEL_ACTIVIDAD,
  RANGOS_LABOR,
  actividadesPresentes,
  cargaAnimal,
  diasEnPotrero,
  fechasInvertidas,
  filtrarLabores,
  gastoDeLabores,
  hayFiltroLabor,
  textoCarga,
  textoEntrada,
  tropaDelPotrero,
  type CriteriosLabor,
  type RangoLabor,
} from '../../potrero';
import type {
  ActividadLabor,
  Caballo,
  Labor,
  LaborPayload,
  Parcela,
  Potrero,
  RolCampo,
} from '../../types';
import { esAdminDelCampo, puedeEditarLabor } from '../../types';
import type { DatosParcela } from '../../hooks/useParcelas';
import {
  esquemaLabor,
  esquemaParcela,
  sinError,
  validar,
  type ErroresCampo,
} from '../../validaciones';
import tabsCss from '../TabsSeccion.module.css';
import Planilla from '../Planilla';

interface Props {
  potrero: Potrero;
  caballos: Caballo[];
  parcelas: Parcela[];
  labores: Labor[];
  onVolver: () => void;
  onEditarPotrero: () => void;
  onEliminarPotrero: () => void;
  onDibujarEnMapa: () => void;
  onGuardarLabor: (id: string | null, payload: LaborPayload) => Promise<boolean>;
  onBorrarLabor: (labor: Labor) => void;
  onGuardarParcela: (id: string | null, datos: DatosParcela) => Promise<boolean>;
  onBorrarParcela: (parcela: Parcela) => void;
  onAsignarParcela: (caballoId: string, parcelaId: string | null) => void;
  onVerFicha: (caballoId: string) => void;
  /**
   * El rol en el campo y quién es (migración 023). Cada uno edita las labores
   * que cargó, el admin cualquiera; borrar una labor o el potrero es de admin
   * —el potrero arrastra sus labores y sus gastos—. Y quien no administra
   * no ve costos: los carga en el alta, pero no los vuelve a ver.
   */
  rol: RolCampo | null;
  userId: string | null;
}

/** dd/mm/aaaa. La fecha de una labor es un DATE: no se corre por zona horaria. */
const formatoFecha = (iso: string): string => {
  const [anio, mes, dia] = iso.split('T')[0].split('-');
  return `${dia}/${mes}/${anio}`;
};

const laborVacia = () => ({
  fecha: dayjs().format('YYYY-MM-DD'),
  actividad: 'FUMIGADA' as ActividadLabor,
  cultivo: '',
  detalle: '',
  costo: '',
});

/**
 * La ficha de un potrero: qué se le hizo, cómo está dividido y qué animales
 * tiene adentro.
 *
 * Las tres cosas van en pestañas y no una debajo de la otra: son tres listas
 * largas que crecen por su cuenta, y apiladas obligan a scrollear media
 * pantalla para llegar a la de abajo.
 */
function VistaFichaPotrero({
  potrero,
  caballos,
  parcelas,
  labores,
  onVolver,
  onEditarPotrero,
  onEliminarPotrero,
  onDibujarEnMapa,
  onGuardarLabor,
  onBorrarLabor,
  onGuardarParcela,
  onBorrarParcela,
  onAsignarParcela,
  onVerFicha,
  rol,
  userId,
}: Props) {
  const esAdmin = esAdminDelCampo(rol);
  const verPlata = esAdmin;
  // ── Lo que hay en este potrero ─────────────────────────────────────────────
  const laboresDelPotrero = useMemo(
    () => labores.filter((l) => l.potrero_id === potrero.id),
    [labores, potrero.id],
  );
  const parcelasDelPotrero = useMemo(
    () => parcelas.filter((p) => p.potrero_id === potrero.id),
    [parcelas, potrero.id],
  );
  const tropa = useMemo(() => tropaDelPotrero(caballos, potrero.id), [caballos, potrero.id]);

  const gastoTotal = gastoDeLabores(laboresDelPotrero);
  const hectareas = Number(potrero.hectareas) || 0;
  const carga = cargaAnimal(tropa.length, potrero.hectareas);

  const nombreParcela = (id?: string | null) =>
    parcelas.find((p) => p.id === id)?.nombre ?? null;

  // ── Filtros del historial de labores ───────────────────────────────────────
  /* Van sobre el historial, que es lo que crece: un potrero con tres campañas
     encima tiene decenas de labores y encontrar "la fumigada de noviembre" a ojo
     es scrollear. */
  const [criterios, setCriterios] = useState<CriteriosLabor>(CRITERIOS_LABOR_VACIOS);
  const laboresFiltradas = useMemo(
    () => filtrarLabores(laboresDelPotrero, criterios),
    [laboresDelPotrero, criterios],
  );
  const conFiltro = hayFiltroLabor(criterios);
  const invertidas = fechasInvertidas(criterios);
  /* Con filtro puesto, el pie suma lo que se está VIENDO y lo dice en la
     etiqueta. Si siguiera diciendo "Gastado en este potrero" sobre un
     subconjunto, sería un número equivocado con nombre de total. */
  const gastoMostrado = conFiltro ? gastoDeLabores(laboresFiltradas) : gastoTotal;
  const limpiarFiltros = () => setCriterios(CRITERIOS_LABOR_VACIOS);
  const opcionesActividad = useMemo(
    () => actividadesPresentes(laboresDelPotrero),
    [laboresDelPotrero],
  );

  const [buscarParcela, setBuscarParcela] = useState('');
  const parcelasFiltradas = useMemo(
    () => parcelasDelPotrero.filter((p) => coincideEnCampos(buscarParcela, [p.nombre])),
    [parcelasDelPotrero, buscarParcela],
  );

  const [buscarAnimal, setBuscarAnimal] = useState('');
  const tropaFiltrada = useMemo(
    () =>
      tropa.filter((c) =>
        coincideEnCampos(buscarAnimal, [c.nombre, c.microchip, c.generacion]),
      ),
    [tropa, buscarAnimal],
  );

  // ── Modal de labor: el MISMO para el alta y la edición ─────────────────────
  /* Uno solo y no dos: los campos son idénticos, y duplicarlos era la forma de
     que se agregara un campo al alta y no a la edición. `laborId === null` es el
     alta. */
  const [laborOpen, { open: openLabor, close: closeLabor }] = useDisclosure(false);
  const [laborId, setLaborId] = useState<string | null>(null);
  const [laborForm, setLaborForm] = useState(laborVacia());
  const [erroresLabor, setErroresLabor] = useState<ErroresCampo>({});
  const [guardandoLabor, setGuardandoLabor] = useState(false);

  const abrirAltaLabor = () => {
    setLaborId(null);
    setLaborForm(laborVacia());
    setErroresLabor({});
    openLabor();
  };

  const abrirEditarLabor = (labor: Labor) => {
    setLaborId(labor.id);
    setLaborForm({
      fecha: (labor.fecha || '').split('T')[0] || dayjs().format('YYYY-MM-DD'),
      actividad: labor.actividad,
      cultivo: labor.cultivo ?? '',
      detalle: labor.detalle ?? '',
      costo: labor.costo != null && labor.costo > 0 ? String(labor.costo) : '',
    });
    setErroresLabor({});
    openLabor();
  };

  const guardarLabor = async () => {
    const r = validar(esquemaLabor, laborForm);
    if (!r.ok) {
      setErroresLabor(r.errores);
      // El toast es sólo el resumen: los errores van colgados de cada campo,
      // por si el que falla quedó fuera de pantalla.
      notifications.show({ message: 'Revisá los campos marcados.', color: 'red' });
      return;
    }
    setGuardandoLabor(true);
    const ok = await onGuardarLabor(laborId, r.datos as LaborPayload);
    setGuardandoLabor(false);
    if (ok) closeLabor();
  };

  // ── Modal de parcela: también el mismo para alta y edición ────────────────
  const [parcelaOpen, { open: openParcela, close: closeParcela }] = useDisclosure(false);
  const [parcelaId, setParcelaId] = useState<string | null>(null);
  const [parcelaForm, setParcelaForm] = useState({ nombre: '', hectareas: '' });
  const [erroresParcela, setErroresParcela] = useState<ErroresCampo>({});
  const [guardandoParcela, setGuardandoParcela] = useState(false);

  const abrirAltaParcela = () => {
    setParcelaId(null);
    setParcelaForm({ nombre: '', hectareas: '' });
    setErroresParcela({});
    openParcela();
  };

  const abrirEditarParcela = (parcela: Parcela) => {
    setParcelaId(parcela.id);
    setParcelaForm({
      nombre: parcela.nombre,
      hectareas: parcela.hectareas != null ? String(parcela.hectareas) : '',
    });
    setErroresParcela({});
    openParcela();
  };

  const guardarParcela = async () => {
    const r = validar(esquemaParcela, parcelaForm);
    if (!r.ok) {
      setErroresParcela(r.errores);
      notifications.show({ message: 'Revisá los campos marcados.', color: 'red' });
      return;
    }
    setGuardandoParcela(true);
    const ok = await onGuardarParcela(parcelaId, r.datos as DatosParcela);
    setGuardandoParcela(false);
    if (ok) closeParcela();
  };

  // ── Piezas del encabezado, declaradas una vez para los DOS armados ────────
  /* Duplicar el JSX era la otra opción y es la que se pudre: se toca una opción
     del menú en un armado y el otro queda viejo sin que nada avise. Montados los
     dos a la vez, sólo uno se ve — `visibleFrom`/`hiddenFrom` son CSS. */
  const menuAdministrar = (
    <Menu shadow="md" width={280} position="bottom-end" withinPortal>
      <Menu.Target>
        {/* La flechita es lo único que dice que el botón despliega en vez de
            ejecutar — no sacarla. */}
        <Button variant="default" rightSection={<IconChevronDown size={18} />}>
          Administrar
        </Button>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item leftSection={<IconEdit size={18} />} onClick={onEditarPotrero}>
          Editar nombre, hectáreas y color
        </Menu.Item>
        <Menu.Item leftSection={<IconMapPin size={18} />} onClick={onDibujarEnMapa}>
          Dibujar o corregir en el mapa
        </Menu.Item>
        <Menu.Item leftSection={<IconPlus size={18} />} onClick={abrirAltaParcela}>
          Agregar una parcela interna
        </Menu.Item>
        {/* Eliminar va último y detrás del divisor. Suelto al final de la lista
            de labores era la posición más fácil de tocar sin querer al
            scrollear. Sólo para un admin: el potrero se lleva sus labores y
            sus gastos de la Caja (migración 023). */}
        {esAdmin && (
          <>
            <Menu.Divider />
            <Menu.Item color="red" leftSection={<IconTrash size={18} />} onClick={onEliminarPotrero}>
              Eliminar potrero
            </Menu.Item>
          </>
        )}
      </Menu.Dropdown>
    </Menu>
  );

  const chips = (
    <>
      {potrero.estado === 'SEMBRADO' ? (
        <Badge color="verde" variant="filled">Sembrado</Badge>
      ) : (
        <Badge color="gray" variant="outline">En descanso</Badge>
      )}
      <Badge color="gray" variant="outline">
        {hectareas > 0 ? `${hectareas} ha` : 'Sin medir'}
      </Badge>
      {potrero.cultivo_actual && (
        <Badge color="dorado" variant="light">{potrero.cultivo_actual}</Badge>
      )}
      <Badge color="petroleo" variant="light">{tropa.length} {tropa.length === 1 ? 'animal' : 'animales'}</Badge>
      {/* La carga sólo si se puede calcular: sin hectáreas no se inventa. */}
      {carga != null && <Badge color="petroleo" variant="light">{textoCarga(carga)}</Badge>}
    </>
  );

  const btnRegistrarLabor = (ancho = false) => (
    <Button
      fullWidth={ancho}
      leftSection={<IconPlus size={18} />}
      onClick={abrirAltaLabor}
      // La etiqueta no se parte en dos renglones: en la fila de filtros el
      // botón es lo último y, sin esto, al apretarse el ancho se leía
      // "Registrar" arriba y "labor" abajo.
      styles={{ label: { whiteSpace: 'nowrap' } }}
    >
      Registrar labor
    </Button>
  );

  /* Los tres controles de fecha se declaran UNA vez y se usan en el armado de
     escritorio y en el de celular. Duplicados, se agrega una opción en uno y el
     otro queda viejo. */
  const selectRango = (
    <Select
      aria-label="Filtrar por fecha"
      placeholder="Fecha"
      style={{ flex: '1 1 180px', minWidth: 0 }}
      data={RANGOS_LABOR}
      value={criterios.rango}
      onChange={(v) =>
        setCriterios((c) => ({
          ...c,
          rango: v as RangoLabor | null,
          // Cambiar a un período relativo (o limpiar) descarta las dos puntas:
          // si no, quedan cargadas e invisibles y vuelven a aplicarse al
          // reelegir "Entre dos fechas", filtrando por algo que ya no se ve.
          ...(v !== 'rango' ? { desde: '', hasta: '' } : {}),
        }))
      }
      clearable
      disabled={laboresDelPotrero.length === 0}
    />
  );

  /* Las dos puntas aparecen sólo con "Entre dos fechas" elegido, y el rótulo va
     DENTRO del campo: un `input type="date"` NO renderiza el placeholder —el
     navegador pinta encima su propia máscara—, así que sin rótulo son dos
     casillas gemelas sin forma de saber cuál es cuál. */
  const puntaFecha = (cual: 'Desde' | 'Hasta', clave: 'desde' | 'hasta') => (
    <TextInput
      aria-label={`Fecha ${cual.toLowerCase()}`}
      type="date"
      style={{ flex: '1 1 170px' }}
      leftSection={<Text size="sm" c="dimmed" fw={600}>{cual}</Text>}
      leftSectionWidth={62}
      leftSectionPointerEvents="none"
      value={criterios[clave]}
      onChange={(e) => {
        const valor = e.currentTarget.value;
        setCriterios((c) => ({ ...c, [clave]: valor }));
      }}
      error={invertidas}
    />
  );

  const camposEntreFechas = criterios.rango === 'rango' && (
    <>
      {puntaFecha('Desde', 'desde')}
      {puntaFecha('Hasta', 'hasta')}
    </>
  );

  /* Dos fechas al revés dan lista vacía sin que nada lo explique, y es un error
     fácil de cometer tipeando en un teléfono. Se avisa en vez de dejar la
     pantalla en blanco. */
  const avisoInvertidas = invertidas && (
    <Text size="sm" c="red.6" fw={600}>
      La fecha "Desde" es posterior a la de "Hasta": así no va a aparecer ninguna labor.
    </Text>
  );

  const buscadorLabor = (
    <TextInput
      aria-label="Buscar en cultivo o detalle de la labor"
      placeholder="Buscar por cultivo o detalle"
      leftSection={<IconSearch size={18} />}
      style={{ flex: '1 1 200px' }}
      value={criterios.texto}
      onChange={(e) => {
        const texto = e.currentTarget.value;
        setCriterios((c) => ({ ...c, texto }));
      }}
      disabled={laboresDelPotrero.length === 0}
    />
  );

  const selectActividad = (
    <Select
      aria-label="Filtrar por actividad"
      placeholder="Toda actividad"
      style={{ flex: '1 1 170px' }}
      data={opcionesActividad.map((a) => ({ value: a, label: LABEL_ACTIVIDAD[a] }))}
      value={criterios.actividad}
      onChange={(v) => setCriterios((c) => ({ ...c, actividad: v as ActividadLabor | null }))}
      clearable
      disabled={laboresDelPotrero.length === 0}
    />
  );

  // ── Vacíos ───────────────────────────────────────────────────────────────
  const vacio = (icono: React.ReactNode, titulo: string, ayuda: React.ReactNode) => (
    <Paper withBorder radius="md" p="lg">
      <Stack gap={4} align="center">
        <ThemeIcon variant="light" color="gray" size={54} radius="xl">{icono}</ThemeIcon>
        <Text fw={700} ta="center" mt="xs">{titulo}</Text>
        <Text c="dimmed" ta="center">{ayuda}</Text>
      </Stack>
    </Paper>
  );

  // ── Una labor, en tarjeta, para celular ──────────────────────────────────
  /* Abajo de `sm` la tabla de cinco columnas no entra: la fila pasa a tarjeta y
     las acciones dejan de ser una columna apretada para ocupar el ancho, que es
     donde un dedo las puede tocar. */
  const tarjetaLabor = (labor: Labor) => (
    <Paper key={labor.id} withBorder radius="md" p="sm">
      <Group justify="space-between" wrap="nowrap" align="flex-start">
        <Group gap="xs" wrap="wrap">
          <Badge color="verde" variant="filled">{LABEL_ACTIVIDAD[labor.actividad]}</Badge>
          {labor.cultivo && <Badge color="dorado" variant="light">{labor.cultivo}</Badge>}
        </Group>
        <Text size="sm" c="dimmed" style={{ flexShrink: 0, whiteSpace: 'nowrap' }}>
          {formatoFecha(labor.fecha)}
        </Text>
      </Group>

      {labor.detalle && (
        <Text size="sm" mt="xs" c="gray.7" style={{ whiteSpace: 'pre-wrap' }}>
          {labor.detalle}
        </Text>
      )}

      {verPlata && (
        <Group
          justify="space-between"
          wrap="nowrap"
          mt="xs"
          pt="xs"
          style={{ borderTop: '1px solid var(--mantine-color-gray-2)' }}
        >
          <Text size="sm" c="dimmed">Costo</Text>
          {/* Sin costo va un guión y NUNCA "$ 0": cero es un dato, "no se cargó"
              es otro, y quien lee no puede distinguirlos si se ven igual. */}
          <Text size="lg" fw={800}>
            {labor.costo && labor.costo > 0 ? formatoARS(labor.costo) : '—'}
          </Text>
        </Group>
      )}

      {labor.creado_por_nombre_en_momento && (
        <Text size="sm" c="dimmed" mt={4}>Cargó: {labor.creado_por_nombre_en_momento}</Text>
      )}

      {/* Botones con TEXTO, no íconos pelados: ningún ícono de acción va solo.
          Lo que el rol no permite no se dibuja (no se deshabilita). */}
      {(puedeEditarLabor(rol, labor, userId) || esAdmin) && (
        <Group gap="xs" wrap="nowrap" mt="sm">
          {puedeEditarLabor(rol, labor, userId) && (
            <Button
              variant="light"
              style={{ flex: 1 }}
              leftSection={<IconEdit size={18} />}
              onClick={() => abrirEditarLabor(labor)}
            >
              Editar
            </Button>
          )}
          {esAdmin && (
            <Button
              variant="light"
              color="red"
              style={{ flex: 1 }}
              leftSection={<IconTrash size={18} />}
              onClick={() => onBorrarLabor(labor)}
            >
              Borrar
            </Button>
          )}
        </Group>
      )}
    </Paper>
  );

  // ── Un animal, en tarjeta, para celular ──────────────────────────────────
  /* Los MISMOS datos que la fila de escritorio y en el mismo orden: con dos
     armados distintos, el mismo animal se leería distinto según el aparato. */
  const tarjetaAnimal = (c: Caballo) => {
    const dias = diasEnPotrero(c);
    const parcela = nombreParcela(c.parcela_id);
    return (
      <Paper
        key={c.id}
        withBorder
        radius="md"
        p="sm"
        style={{ cursor: 'pointer' }}
        onClick={() => onVerFicha(c.id)}
      >
        <Group justify="space-between" wrap="nowrap" align="flex-start">
          <Text fw={700} size="lg" truncate>{c.nombre}</Text>
          <Text size="sm" c="dimmed" style={{ flexShrink: 0 }}>
            {textoCategoria(c.categoria)}
          </Text>
        </Group>

        <Group gap="xs" mt="xs" wrap="wrap">
          {/* En la tarjeta van TODOS los badges: acá apila y no hay renglón
              único que romper. */}
          {badgesDeEstado(c).map((b) => (
            <Badge key={b.texto} color={b.color} variant="light">{b.texto}</Badge>
          ))}
          {parcela ? (
            <Badge variant="outline" color="verde" leftSection={<IconMapPin size={10} />}>
              {parcela}
            </Badge>
          ) : (
            <Badge variant="outline" color="gray">Suelto en el potrero</Badge>
          )}
        </Group>

        <Group justify="space-between" wrap="nowrap" mt="xs">
          <Text size="sm" c="dimmed">{microchipCorto(c.microchip) ?? '—'}</Text>
          {/* Si no se puede saber desde cuándo está, no se muestra nada — un
              cero se leería como "entró hoy". */}
          {dias != null && (
            <Text size="sm" c="dimmed" style={{ flexShrink: 0 }}>{textoEntrada(dias)}</Text>
          )}
        </Group>
      </Paper>
    );
  };

  /**
   * Select para mover un animal de parcela.
   *
   * Sólo aparece si el potrero tiene parcelas: sin ninguna cargada sería un
   * desplegable que no despliega nada. "Suelto en el potrero" es una opción
   * explícita y no el vacío del clearable — sacar a un animal de una parcela es
   * una decisión, no la ausencia de una.
   */
  const selectorParcela = (c: Caballo) => (
    <Select
      aria-label={`Parcela de ${c.nombre}`}
      size="sm"
      w={190}
      comboboxProps={{ withinPortal: true }}
      data={[
        { value: '', label: 'Suelto en el potrero' },
        ...parcelasDelPotrero.map((p) => ({ value: p.id, label: p.nombre })),
      ]}
      value={c.parcela_id ?? ''}
      allowDeselect={false}
      // La fila entera abre la ficha del animal: sin esto, desplegar el select
      // navega a otra pantalla antes de poder elegir.
      onClick={(e) => e.stopPropagation()}
      onChange={(v) => onAsignarParcela(c.id, v || null)}
    />
  );

  return (
    <>
      {/* Escritorio: todo en una fila. Identidad del potrero a la izquierda,
          las acciones enfrentadas a la derecha. */}
      <Group justify="space-between" mb="md" visibleFrom="sm">
        <Group align="center" gap="sm" wrap="wrap">
          {/* La flecha sola no dice "volver" a quien no tiene el modelo mental
              del navegador: va con la palabra al lado. */}
          <Button
            variant="light"
            color="gray"
            onClick={onVolver}
            leftSection={<IconArrowLeft size={20} />}
          >
            Volver
          </Button>
          <ColorSwatch color={hexDeColor(potrero.color)} size={18} withShadow={false} />
          <Title order={3}>{potrero.nombre}</Title>
          {chips}
        </Group>
        {menuAdministrar}
      </Group>

      {/* Celular: tres renglones. Arriba la identidad, después los chips de
          estado, y abajo las acciones. */}
      <Stack gap="xs" mb="md" hiddenFrom="sm">
        <Group align="center" gap="xs" wrap="nowrap">
          <Button
            variant="light"
            color="gray"
            onClick={onVolver}
            leftSection={<IconArrowLeft size={20} />}
          >
            Volver
          </Button>
          <ColorSwatch
            color={hexDeColor(potrero.color)}
            size={16}
            withShadow={false}
            style={{ flexShrink: 0 }}
          />
          {/* `Title` no tiene prop `truncate` como `Text`: el recorte va por
              estilo. Sin él, un nombre largo empuja al botón Volver fuera de la
              pantalla en un teléfono. */}
          <Title
            order={4}
            style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
          >
            {potrero.nombre}
          </Title>
        </Group>
        <Group gap="xs" wrap="wrap">{chips}</Group>
        <Group>{menuAdministrar}</Group>
      </Stack>

      <Paper withBorder radius="md" p="md" bg="white">
        <Tabs
          defaultValue="labores"
          color="verde"
          variant="pills"
          keepMounted={false}
          classNames={{ tab: tabsCss.tab }}
          style={{
            '--tab-activo': 'var(--mantine-color-verde-6)',
            '--tab-activo-hover': 'var(--mantine-color-verde-7)',
          } as React.CSSProperties}
        >
          {/* Franja propia para las pestañas, pegada al techo de la caja: los
              márgenes negativos cancelan el `p="md"` del Paper para que el fondo
              llegue a los bordes. Es una franja y NO un Paper aparte — dos
              bordes uno encima del otro se leen como dos bloques sueltos, y acá
              lo que hay que mostrar es "selector arriba, su contenido abajo". */}
          <Box
            bg="gray.0"
            mt="calc(var(--mantine-spacing-md) * -1)"
            mx="calc(var(--mantine-spacing-md) * -1)"
            px="md"
            pt="md"
            pb="xs"
            mb="md"
            style={{
              borderTopLeftRadius: 'var(--mantine-radius-md)',
              borderTopRightRadius: 'var(--mantine-radius-md)',
              borderBottom: '1px solid var(--mantine-color-gray-3)',
            }}
          >
            <Tabs.List grow>
              {/* Etiquetas cortas a propósito: son tres pestañas y en un
                  teléfono de 390px se reparten ~119px cada una. */}
              <Tabs.Tab value="labores" leftSection={<IconLeaf size={18} />}>
                Labores ({laboresDelPotrero.length})
              </Tabs.Tab>
              <Tabs.Tab value="parcelas" leftSection={<IconMapPin size={18} />}>
                Parcelas ({parcelasDelPotrero.length})
              </Tabs.Tab>
              <Tabs.Tab value="tropa" leftSection={<IconUsersGroup size={18} />}>
                Tropa ({tropa.length})
              </Tabs.Tab>
            </Tabs.List>
          </Box>

          {/* ══ LABORES ═══════════════════════════════════════════════════ */}
          <Tabs.Panel value="labores">
            {/* Los filtros del historial a la izquierda y la acción que lo
                alimenta a la derecha, arriba de la lista que las dos cosas
                tocan. Encerradas en un Paper se leen como un bloque —"esto
                opera sobre la lista de abajo"— en vez de tres controles
                flotando sueltos.

                El botón va acá aunque no haya ninguna labor todavía: adentro
                del vacío, el potrero nuevo mostraría el cartel sin ninguna
                forma de salir de él. */}
            <Paper withBorder radius="md" p="sm" mb="md" visibleFrom="sm">
              <Group align="center" gap="sm" wrap="wrap">
                {buscadorLabor}
                {selectActividad}
                {selectRango}
                {camposEntreFechas}
                {conFiltro && (
                  <Button variant="subtle" color="gray" px="sm" onClick={limpiarFiltros}>
                    Limpiar
                  </Button>
                )}
                <Box style={{ marginLeft: 'auto', flexShrink: 0 }}>{btnRegistrarLabor()}</Box>
              </Group>
              {avisoInvertidas && <Box mt="xs">{avisoInvertidas}</Box>}
            </Paper>

            {/* Celular: la acción primero y al ancho completo —es la que se
                toca—, y abajo los filtros, cada uno en su renglón. Apretados en
                una fila de 390px el select queda de un ancho donde
                "Fertilización" no entra. */}
            <Stack gap="xs" mb="md" hiddenFrom="sm">
              {btnRegistrarLabor(true)}
              {laboresDelPotrero.length > 0 && (
                <>
                  {buscadorLabor}
                  {selectActividad}
                  {selectRango}
                  {/* Una punta por renglón: dos `type="date"` a la mitad de
                      390px dejan al calendario del sistema sin lugar para el
                      año en varios navegadores. */}
                  {camposEntreFechas}
                  {avisoInvertidas}
                  {conFiltro && (
                    <Button variant="subtle" color="gray" onClick={limpiarFiltros}>
                      Limpiar filtros
                    </Button>
                  )}
                </>
              )}
            </Stack>

            {laboresDelPotrero.length === 0 ? (
              vacio(
                <IconLeaf size={30} />,
                'Todavía no se registró ninguna labor acá',
                <>Usá <b>Registrar labor</b>, acá arriba.</>,
              )
            ) : laboresFiltradas.length === 0 ? (
              <Paper withBorder radius="md" p="lg">
                <Stack gap={4} align="center">
                  <ThemeIcon variant="light" color="gray" size={54} radius="xl">
                    <IconSearch size={30} />
                  </ThemeIcon>
                  <Text fw={700} ta="center" mt="xs">
                    Ninguna labor coincide con esos filtros
                  </Text>
                  <Button mt="sm" variant="light" color="gray" onClick={limpiarFiltros}>
                    Limpiar filtros
                  </Button>
                </Stack>
              </Paper>
            ) : (
              <>
                <Stack gap="sm" hiddenFrom="sm">
                  {laboresFiltradas.map(tarjetaLabor)}
                  {verPlata && (
                    <Paper bg="gray.0" radius="md" p="sm">
                      <Group justify="space-between" wrap="nowrap">
                        <Text fw={700}>
                          {conFiltro ? 'Gastado en lo filtrado' : 'Gastado en este potrero'}
                        </Text>
                        <Text fw={800} size="lg">{formatoARS(gastoMostrado)}</Text>
                      </Group>
                    </Paper>
                  )}
                </Stack>

                <Box visibleFrom="sm">
                  {/* Scrollea de costado ADENTRO de su tarjeta: la página nunca
                      se mueve, misma regla que el Registro de actividad. El
                      título va DENTRO del cuadro, en la banda petróleo: afuera
                      quedaba un rótulo suelto sobre el lienzo gris y la
                      planilla arrancaba en blanco sobre blanco. */}
                  <Planilla
                    titulo="Historial de labores"
                    icono={<IconLeaf size={20} />}
                    subtitulo={conFiltro
                      ? `${laboresFiltradas.length} de ${laboresDelPotrero.length} labores · filtrado`
                      : `${laboresDelPotrero.length} ${laboresDelPotrero.length === 1 ? 'labor registrada' : 'labores registradas'}`}
                    minWidth={720}
                  >
                    <Table.Thead>
                      <Table.Tr>
                        <Table.Th w={110}>Fecha</Table.Th>
                        <Table.Th w={230}>Labor</Table.Th>
                        <Table.Th>Detalle</Table.Th>
                        {/* El importe alineado a la derecha, que es la única
                            forma de poder recorrer los montos de arriba
                            abajo. */}
                        {verPlata && <Table.Th w={130} ta="right">Costo</Table.Th>}
                        <Table.Th w={190}>Acciones</Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      {laboresFiltradas.map((labor) => (
                        <Table.Tr key={labor.id}>
                          <Table.Td>
                            <Text size="sm" c="dimmed">{formatoFecha(labor.fecha)}</Text>
                          </Table.Td>
                          <Table.Td>
                            <Group gap={6} wrap="wrap">
                              <Badge color="verde" variant="filled">
                                {LABEL_ACTIVIDAD[labor.actividad]}
                              </Badge>
                              {labor.cultivo && (
                                <Badge color="dorado" variant="light">{labor.cultivo}</Badge>
                              )}
                            </Group>
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm" c="gray.7">{labor.detalle || '—'}</Text>
                            {labor.creado_por_nombre_en_momento && (
                              <Text size="sm" c="dimmed">
                                Cargó: {labor.creado_por_nombre_en_momento}
                              </Text>
                            )}
                          </Table.Td>
                          {verPlata && (
                            <Table.Td ta="right">
                              <Text size="sm" fw={700}>
                                {labor.costo && labor.costo > 0
                                  ? formatoARS(labor.costo)
                                  : '—'}
                              </Text>
                            </Table.Td>
                          )}
                          <Table.Td>
                            {/* "Editar · Borrar" a secas: van en la fila del
                                objeto, que ya dice cuál es. En `sm` (36px) y
                                no en compacto: era un toque chico pegado al
                                siguiente botón, y borrar pide confirmación
                                pero errarle igual abre una ventana de más. */}
                            <Group gap="xs" wrap="nowrap">
                              {puedeEditarLabor(rol, labor, userId) && (
                                <Button
                                  size="sm"
                                  variant="light"
                                  leftSection={<IconEdit size={16} />}
                                  onClick={() => abrirEditarLabor(labor)}
                                >
                                  Editar
                                </Button>
                              )}
                              {esAdmin && (
                                <Button
                                  size="sm"
                                  variant="light"
                                  color="red"
                                  leftSection={<IconTrash size={16} />}
                                  onClick={() => onBorrarLabor(labor)}
                                >
                                  Borrar
                                </Button>
                              )}
                            </Group>
                          </Table.Td>
                        </Table.Tr>
                      ))}
                    </Table.Tbody>
                    {verPlata && (
                      <Table.Tfoot>
                        <Table.Tr>
                          <Table.Td colSpan={3}>
                            {conFiltro ? 'Gastado en lo filtrado' : 'Gastado en este potrero'}
                          </Table.Td>
                          <Table.Td ta="right">
                            <Text fw={800} size="lg" c="petroleo.8">{formatoARS(gastoMostrado)}</Text>
                          </Table.Td>
                          <Table.Td />
                        </Table.Tr>
                      </Table.Tfoot>
                    )}
                  </Planilla>
                </Box>
              </>
            )}
          </Tabs.Panel>

          {/* ══ PARCELAS ══════════════════════════════════════════════════ */}
          <Tabs.Panel value="parcelas">
            {/* Mismo armado que la barra de Labores: el filtro de la lista a la
                izquierda y la acción que la alimenta a la derecha. */}
            <Paper withBorder radius="md" p="sm" mb="md" visibleFrom="sm">
              <Group align="center" gap="sm" wrap="wrap">
                <TextInput
                  aria-label="Buscar parcela por nombre"
                  placeholder="Buscar parcela por nombre"
                  leftSection={<IconSearch size={18} />}
                  style={{ flex: '1 1 240px' }}
                  value={buscarParcela}
                  onChange={(e) => setBuscarParcela(e.currentTarget.value)}
                  disabled={parcelasDelPotrero.length === 0}
                />
                <Button
                  variant="light"
                  leftSection={<IconPlus size={18} />}
                  onClick={abrirAltaParcela}
                >
                  Agregar parcela
                </Button>
              </Group>
            </Paper>

            <Stack gap="xs" mb="md" hiddenFrom="sm">
              <Button
                fullWidth
                variant="light"
                leftSection={<IconPlus size={18} />}
                onClick={abrirAltaParcela}
              >
                Agregar parcela
              </Button>
              {parcelasDelPotrero.length > 0 && (
                <TextInput
                  aria-label="Buscar parcela por nombre"
                  placeholder="Buscar parcela por nombre"
                  leftSection={<IconSearch size={18} />}
                  value={buscarParcela}
                  onChange={(e) => setBuscarParcela(e.currentTarget.value)}
                />
              )}
            </Stack>

            {parcelasDelPotrero.length === 0 ? (
              vacio(
                <IconMapPin size={30} />,
                'Sin parcelas: el potrero se usa entero',
                'Las parcelas sirven para dividirlo y saber en cuál está cada animal. No se dibujan en el mapa.',
              )
            ) : parcelasFiltradas.length === 0 ? (
              <Paper withBorder radius="md" p="lg">
                <Stack gap={4} align="center">
                  <ThemeIcon variant="light" color="gray" size={54} radius="xl">
                    <IconSearch size={30} />
                  </ThemeIcon>
                  <Text fw={700} ta="center" mt="xs">Ninguna parcela se llama así</Text>
                  <Button mt="sm" variant="light" color="gray" onClick={() => setBuscarParcela('')}>
                    Limpiar búsqueda
                  </Button>
                </Stack>
              </Paper>
            ) : (
              <>
                <Stack gap="sm" hiddenFrom="sm">
                  {parcelasFiltradas.map((parcela) => {
                    const adentro = tropa.filter((c) => c.parcela_id === parcela.id).length;
                    return (
                      <Paper key={parcela.id} withBorder radius="md" p="sm">
                        <Group justify="space-between" wrap="nowrap">
                          <Text fw={700} size="lg" truncate>{parcela.nombre}</Text>
                          <Badge color="gray" variant="outline">
                            {parcela.hectareas != null ? `${parcela.hectareas} ha` : 'Sin medir'}
                          </Badge>
                        </Group>
                        <Group justify="space-between" wrap="nowrap" mt="xs">
                          <Text size="sm" c="dimmed">Animales adentro</Text>
                          <Badge color="petroleo" variant="light">{adentro}</Badge>
                        </Group>
                        {/* En la tarjeta de la parcela: el objeto ya está nombrado arriba. */}
                        <Group gap="xs" wrap="nowrap" mt="sm">
                          <Button
                            variant="light"
                            style={{ flex: 1 }}
                            leftSection={<IconEdit size={18} />}
                            onClick={() => abrirEditarParcela(parcela)}
                          >
                            Editar
                          </Button>
                          <Button
                            variant="light"
                            color="red"
                            style={{ flex: 1 }}
                            leftSection={<IconTrash size={18} />}
                            onClick={() => onBorrarParcela(parcela)}
                          >
                            Borrar
                          </Button>
                        </Group>
                      </Paper>
                    );
                  })}
                </Stack>

                <Box visibleFrom="sm">
                  <Planilla
                    titulo="Parcelas del potrero"
                    icono={<IconMapPin size={20} />}
                    subtitulo={`${parcelasDelPotrero.length} ${parcelasDelPotrero.length === 1 ? 'parcela' : 'parcelas'} · no se dibujan en el mapa`}
                    minWidth={600}
                  >
                    <Table.Thead>
                      <Table.Tr>
                        <Table.Th>Nombre</Table.Th>
                        <Table.Th w={140}>Hectáreas</Table.Th>
                        <Table.Th w={180}>Animales adentro</Table.Th>
                        <Table.Th w={190}>Acciones</Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      {parcelasFiltradas.map((parcela) => {
                        const adentro = tropa.filter((c) => c.parcela_id === parcela.id).length;
                        return (
                          <Table.Tr key={parcela.id}>
                            <Table.Td fw={700}>{parcela.nombre}</Table.Td>
                            <Table.Td>
                              {/* Sin medir va con todas las letras y no un
                                  "0 ha", que se leería como una parcela de
                                  superficie nula. */}
                              {parcela.hectareas != null ? (
                                `${parcela.hectareas} ha`
                              ) : (
                                <Text size="sm" c="dimmed">Sin medir</Text>
                              )}
                            </Table.Td>
                            <Table.Td>
                              <Badge color="petroleo" variant="light">{adentro}</Badge>
                            </Table.Td>
                            <Table.Td>
                              <Group gap="xs" wrap="nowrap">
                                <Button
                                  size="sm"
                                  variant="light"
                                  leftSection={<IconEdit size={16} />}
                                  onClick={() => abrirEditarParcela(parcela)}
                                >
                                  Editar
                                </Button>
                                <Button
                                  size="sm"
                                  variant="light"
                                  color="red"
                                  leftSection={<IconTrash size={16} />}
                                  onClick={() => onBorrarParcela(parcela)}
                                >
                                  Borrar
                                </Button>
                              </Group>
                            </Table.Td>
                          </Table.Tr>
                        );
                      })}
                    </Table.Tbody>
                  </Planilla>
                </Box>
              </>
            )}
          </Tabs.Panel>

          {/* ══ TROPA ═════════════════════════════════════════════════════ */}
          <Tabs.Panel value="tropa">
            {tropa.length === 0 ? (
              vacio(
                <IconUsersGroup size={30} />,
                'No hay animales en este potrero',
                'Los animales se mueven de potrero desde su ficha o seleccionándolos en Hacienda.',
              )
            ) : (
              <Stack gap="sm">
                <TextInput
                  aria-label="Buscar animal por nombre, microchip o generación"
                  placeholder="Buscar por nombre, microchip o generación"
                  leftSection={<IconSearch size={18} />}
                  value={buscarAnimal}
                  onChange={(e) => setBuscarAnimal(e.currentTarget.value)}
                />

                {tropaFiltrada.length === 0 ? (
                  <Paper withBorder radius="md" p="lg">
                    <Stack gap={4} align="center">
                      <ThemeIcon variant="light" color="gray" size={54} radius="xl">
                        <IconSearch size={30} />
                      </ThemeIcon>
                      <Text fw={700} ta="center" mt="xs">Ningún animal coincide</Text>
                      <Button mt="sm" variant="light" color="gray" onClick={() => setBuscarAnimal('')}>
                        Limpiar búsqueda
                      </Button>
                    </Stack>
                  </Paper>
                ) : (
                  <>
                    <Stack gap="sm" hiddenFrom="sm">
                      {tropaFiltrada.map(tarjetaAnimal)}
                    </Stack>

                    <Box visibleFrom="sm">
                      <Planilla
                        titulo="Tropa en el potrero"
                        icono={<IconUsersGroup size={20} />}
                        subtitulo={buscarAnimal.trim() !== ''
                          ? `${tropaFiltrada.length} de ${tropa.length} animales · filtrado`
                          : `${tropa.length} ${tropa.length === 1 ? 'animal adentro' : 'animales adentro'}`}
                        minWidth={780}
                      >
                        {/* Anchos en PORCENTAJE y no en px: con columnas
                            fijas, el sobrante de la pantalla se lo queda
                            entero la primera y las otras quedan apretadas
                            contra el borde derecho. Suman 100. */}
                        <Table.Thead>
                          <Table.Tr>
                            <Table.Th w="22%">Animal</Table.Th>
                            <Table.Th w="16%">Categoría</Table.Th>
                            <Table.Th w="16%">Microchip</Table.Th>
                            <Table.Th w="18%">Estado</Table.Th>
                            <Table.Th w="16%">Parcela</Table.Th>
                            <Table.Th w="12%">Tiempo acá</Table.Th>
                          </Table.Tr>
                        </Table.Thead>
                        <Table.Tbody>
                          {tropaFiltrada.map((c) => {
                            const dias = diasEnPotrero(c);
                            const parcela = nombreParcela(c.parcela_id);
                            return (
                              <Table.Tr
                                key={c.id}
                                data-clickeable
                                onClick={() => onVerFicha(c.id)}
                              >
                                <Table.Td fw={700}>{c.nombre}</Table.Td>
                                <Table.Td>{textoCategoria(c.categoria)}</Table.Td>
                                <Table.Td>
                                  {/* Abreviado a los últimos cuatro, con "…"
                                      adelante: sin él, cuatro dígitos sueltos
                                      se leen como el chip entero. El completo
                                      queda en el `title`. */}
                                  <Text size="sm" title={c.microchip ?? undefined}>
                                    {microchipCorto(c.microchip) ?? '—'}
                                  </Text>
                                </Table.Td>
                                <Table.Td>
                                  <Group gap={4} wrap="nowrap">
                                    {badgesDeEstado(c).map((b) => (
                                      <Badge key={b.texto} color={b.color} variant="light">
                                        {b.texto}
                                      </Badge>
                                    ))}
                                  </Group>
                                </Table.Td>
                                <Table.Td>
                                  {parcelasDelPotrero.length > 0 ? (
                                    selectorParcela(c)
                                  ) : parcela ? (
                                    <Badge variant="outline" color="verde">{parcela}</Badge>
                                  ) : (
                                    <Text size="sm" c="dimmed">Suelto en el potrero</Text>
                                  )}
                                </Table.Td>
                                <Table.Td>
                                  {dias != null ? (
                                    <Text size="sm">{textoEntrada(dias)}</Text>
                                  ) : (
                                    // "Sin registro" y no un guión: el guión se
                                    // lee como "falta cargar este dato", y lo
                                    // cierto es que nunca se anotó cuándo entró.
                                    <Text size="sm" c="dimmed">Sin registro</Text>
                                  )}
                                </Table.Td>
                              </Table.Tr>
                            );
                          })}
                        </Table.Tbody>
                      </Planilla>
                    </Box>
                  </>
                )}
              </Stack>
            )}
          </Tabs.Panel>
        </Tabs>
      </Paper>

      {/* ══ MODALES ═════════════════════════════════════════════════════════ */}

      {/* Labor: alta y edición con los mismos campos, todos con LABEL VISIBLE.
          El placeholder como único rótulo desaparece al escribir y deja al
          usuario sin saber qué estaba cargando. */}
      <ModalFormulario
        opened={laborOpen}
        onClose={closeLabor}
        title={laborId ? 'Editar labor' : 'Registrar labor'}
      >
        <Stack gap="sm">
          <Select
            label="Actividad"
            required
            data={ACTIVIDADES_LABOR.map((a) => ({ value: a, label: LABEL_ACTIVIDAD[a] }))}
            value={laborForm.actividad}
            error={erroresLabor.actividad}
            allowDeselect={false}
            onChange={(v) => {
              setErroresLabor((e) => sinError(e, 'actividad'));
              setLaborForm((f) => ({ ...f, actividad: (v ?? f.actividad) as ActividadLabor }));
            }}
          />

          {/* El aviso del efecto va sólo cuando lo hay, y dice lo que
              REALMENTE va a pasar con el potrero: la siembra y la cosecha lo
              cambian de estado, y eso se ve después en la lista sin que nadie
              lo haya tocado a mano. */}
          {laborId === null && laborForm.actividad === 'SIEMBRA' && (
            <Text size="sm" c="gray.7">
              El potrero va a quedar como <b>sembrado</b>, con este cultivo.
            </Text>
          )}
          {laborId === null && laborForm.actividad === 'COSECHA' && (
            <Text size="sm" c="gray.7">
              El potrero va a volver a <b>descanso</b> y se limpia el cultivo.
            </Text>
          )}

          <TextInput
            label="Cultivo o producto"
            placeholder="Ej: Alfalfa"
            value={laborForm.cultivo}
            error={erroresLabor.cultivo}
            onChange={(e) => {
              const cultivo = e.currentTarget.value;
              setErroresLabor((x) => sinError(x, 'cultivo'));
              setLaborForm((f) => ({ ...f, cultivo }));
            }}
          />

          <TextInput
            label="Fecha"
            required
            type="date"
            value={laborForm.fecha}
            error={erroresLabor.fecha}
            onChange={(e) => {
              const fecha = e.currentTarget.value;
              setErroresLabor((x) => sinError(x, 'fecha'));
              setLaborForm((f) => ({ ...f, fecha }));
            }}
          />

          {/* Quien no administra carga el costo en el ALTA (el dato lo tiene
              quien estuvo en el campo), pero no lo vuelve a ver: al editar,
              el campo no aparece y el costo viaja sin tocar. */}
          {(verPlata || !laborId) && (
          <NumberInput
            label="Costo total"
            placeholder="0"
            min={0}
            thousandSeparator="."
            decimalSeparator=","
            prefix="$ "
            value={laborForm.costo === '' ? '' : Number(laborForm.costo)}
            error={erroresLabor.costo}
            onChange={(v) => {
              const costo = v === '' ? '' : String(v);
              setErroresLabor((x) => sinError(x, 'costo'));
              setLaborForm((f) => ({ ...f, costo }));
            }}
          />
          )}
          {(verPlata || !laborId) && Number(laborForm.costo) > 0 && (
            // La labor con costo inserta su movimiento en Caja, igual que un
            // evento con costo. Se dice acá porque el usuario no tiene por qué
            // saber que las dos pantallas están conectadas.
            <Text size="sm" c="dimmed" mt={-6}>
              El costo se registra como egreso en Caja.
            </Text>
          )}

          <Textarea
            label="Detalle"
            placeholder="Ej: 2 l/ha, con mosquito"
            autosize
            minRows={2}
            value={laborForm.detalle}
            error={erroresLabor.detalle}
            onChange={(e) => {
              const detalle = e.currentTarget.value;
              setErroresLabor((x) => sinError(x, 'detalle'));
              setLaborForm((f) => ({ ...f, detalle }));
            }}
          />

          <Group justify="flex-end" mt="xs">
            <Button variant="default" onClick={closeLabor} disabled={guardandoLabor}>
              Cancelar
            </Button>
            <Button loading={guardandoLabor} onClick={guardarLabor}>
              {laborId ? 'Guardar' : 'Registrar labor'}
            </Button>
          </Group>
        </Stack>
      </ModalFormulario>

      <ModalFormulario
        opened={parcelaOpen}
        onClose={closeParcela}
        title={parcelaId ? 'Editar parcela' : 'Nueva parcela interna'}
      >
        <Stack gap="sm">
          <TextInput
            label="Nombre o número"
            required
            placeholder="Ej: Parcela 1"
            value={parcelaForm.nombre}
            error={erroresParcela.nombre}
            onChange={(e) => {
              const nombre = e.currentTarget.value;
              setErroresParcela((x) => sinError(x, 'nombre'));
              setParcelaForm((f) => ({ ...f, nombre }));
            }}
          />
          <NumberInput
            label="Hectáreas"
            placeholder="0"
            min={0}
            decimalScale={1}
            value={parcelaForm.hectareas === '' ? '' : Number(parcelaForm.hectareas)}
            error={erroresParcela.hectareas}
            onChange={(v) => {
              const hectareas = v === '' ? '' : String(v);
              setErroresParcela((x) => sinError(x, 'hectareas'));
              setParcelaForm((f) => ({ ...f, hectareas }));
            }}
          />
          <Group justify="flex-end" mt="xs">
            <Button variant="default" onClick={closeParcela} disabled={guardandoParcela}>
              Cancelar
            </Button>
            <Button loading={guardandoParcela} onClick={guardarParcela}>
              {parcelaId ? 'Guardar' : 'Crear parcela'}
            </Button>
          </Group>
        </Stack>
      </ModalFormulario>
    </>
  );
}

export default VistaFichaPotrero;
