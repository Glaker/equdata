import EncabezadoVista from '../components/EncabezadoVista';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Box,
  Button,
  Center,
  Divider,
  Group,
  Paper,
  Progress,
  SimpleGrid,
  Stack,
  Text,
  ThemeIcon,
  Title,
  UnstyledButton,
} from '@mantine/core';
import {
  IconBrandWhatsapp,
  IconBuildingBank,
  IconBuildingWarehouse,
  IconCalendarEvent,
  IconCircleCheckFilled,
  IconChartBar,
  IconClipboardCheck,
  IconHorse,
  IconInfoCircle,
  IconLock,
  IconMail,
  IconSend,
} from '@tabler/icons-react';
import dayjs from 'dayjs';
import {
  colorUrgenciaSuscripcion,
  estaVencida,
  formatoFecha,
  mensajePedidoPlan,
  planAlcanza,
  planQueAlcanza,
  textoLimitesPlan,
  textoVencimiento,
  tituloDePlan,
  urgenciaSuscripcion,
  usoDelPlan,
} from '../suscripcion';
import { formatoARS } from '../formato';
import { ALIAS_COBRO, CBU_COBRO, EMAIL_SOPORTE, linkWhatsApp } from '../pago';
import { useSuscripcion } from '../hooks/useSuscripcion';
import type { LimiteResultado } from '../hooks/useSuscripcion';
import type { Plan, Suscripcion } from '../types';

interface Props {
  /** Suscripción del DUEÑO del campo activo, no la del usuario logueado. */
  suscripcion: Suscripcion | null;
  /** Catálogo de planes vendibles. Vacío mientras no estén definidos. */
  planes: Plan[];
  /** Usuario logueado. Comparado contra `suscripcion.user_id` para saber si paga él. */
  userId: string;
  campoId: string;
  nombreCampo: string;
  /**
   * Si el usuario tiene más campos además de éste. Sale de la lista ya cargada,
   * no de una consulta: sirve para no ofrecerle "cambiá de campo" a quien tiene
   * uno solo, que sería mandarlo a una puerta que no existe.
   */
  tieneOtrosCampos: boolean;
}

/**
 * Encabezado de tarjeta: medallón con ícono + título, y una bajada opcional.
 *
 * Es la misma pieza en las tres tarjetas de abajo. Repetir el medallón es lo
 * que las hace leer como una fila de hermanas y no como tres bloques sueltos
 * que quedaron uno al lado del otro.
 */
function TituloTarjeta({
  icono, color, texto, bajada,
}: {
  icono: ReactNode;
  color: string;
  texto: string;
  bajada?: ReactNode;
}) {
  return (
    <Stack gap={6}>
      <Group gap="sm" wrap="nowrap">
        <ThemeIcon size={38} radius="md" color={color} variant="light">
          {icono}
        </ThemeIcon>
        <Title order={4}>{texto}</Title>
      </Group>
      {bajada && <Text size="sm" c="dimmed">{bajada}</Text>}
    </Stack>
  );
}

/** Una barra de uso del cupo: cuánto se usa de cuánto. */
function BarraUso({
  icono, etiqueta, actual, limite,
}: {
  icono: ReactNode;
  etiqueta: string;
  actual: number;
  limite: number;
}) {
  const uso = usoDelPlan(actual, limite);
  return (
    <Group gap="sm" wrap="nowrap" align="center">
      <ThemeIcon size={40} radius="xl" color="petroleo" variant="light">
        {icono}
      </ThemeIcon>
      <Stack gap={6} style={{ flex: 1, minWidth: 0 }}>
        <Group justify="space-between" wrap="nowrap" gap="sm">
          <Text size="sm" c="gray.8">{etiqueta}</Text>
          {/* El número real nunca se recorta, aunque la barra sí: si el campo
              quedó por encima del límite, "23 de 20" es el dato que explica por
              qué no deja cargar más. */}
          <Text size="sm" fw={700} c="petroleo.7" style={{ whiteSpace: 'nowrap' }}>
            {uso.actual} de {uso.limite}
          </Text>
        </Group>
        <Progress
          value={uso.porcentaje}
          color={uso.alLimite ? 'orange' : 'petroleo'}
          size="md"
          radius="xl"
          aria-label={`${etiqueta}: ${uso.actual} de ${uso.limite}`}
        />
      </Stack>
    </Group>
  );
}

/**
 * Aviso con fondo teñido y filo del mismo color.
 *
 * Fondo teñido = estado semántico, nunca decoración: rojo y naranja piden una
 * acción, la suela es contexto que conviene saber. Sobre tinte el texto va en
 * `gray.7` y no en `dimmed`, que ahí queda por debajo del piso de contraste.
 */
function Aviso({
  color, icono, children,
}: {
  color: string;
  icono?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Box
      bg={`${color}.0`}
      p="sm"
      style={{
        border: `1px solid var(--mantine-color-${color}-2)`,
        borderRadius: 8,
      }}
    >
      <Group gap="xs" wrap="nowrap" align="flex-start">
        {icono && (
          <Box c={`${color}.7`} style={{ flexShrink: 0, lineHeight: 0, marginTop: 2 }}>
            {icono}
          </Box>
        )}
        <Box style={{ minWidth: 0 }}>{children}</Box>
      </Group>
    </Box>
  );
}

/**
 * Un plan del catálogo en una fila: título, precio y límites.
 *
 * Fila y no tarjeta de precio grande: los tres tienen que entrar en una columna
 * de la pantalla sin scrollear (regla de Mi Plan). Con `onElegir` es un botón
 * que se marca con borde y tilde —el tilde es la señal que no depende del
 * color—; sin él es sólo informativa.
 */
function FilaPlan({
  plan, actual, elegido, onElegir, animalesHoy, camposHoy,
}: {
  plan: Plan;
  /** Es el plan que tiene hoy la cuenta. */
  actual: boolean;
  elegido: boolean;
  onElegir?: () => void;
  /** Lo que la cuenta ya tiene cargado, para avisar si el plan le queda chico. */
  animalesHoy?: number;
  camposHoy?: number;
}) {
  const quedaChico = animalesHoy !== undefined && camposHoy !== undefined
    && !planAlcanza(plan, animalesHoy, camposHoy);

  const contenido = (
    <Box
      p="sm"
      bg={elegido ? 'petroleo.0' : undefined}
      style={{
        border: elegido
          ? '2px solid var(--mantine-color-petroleo-6)'
          : '1px solid var(--mantine-color-gray-3)',
        // Mismo alto con y sin selección: el borde de 2px se compensa con el
        // padding, si no la fila elegida empuja a las de abajo.
        margin: elegido ? 0 : 1,
        borderRadius: 8,
      }}
    >
      <Group justify="space-between" wrap="nowrap" gap="sm" align="flex-start">
        <Stack gap={2} style={{ minWidth: 0 }}>
          <Group gap={6} wrap="nowrap">
            {elegido && (
              <Box c="petroleo.6" style={{ lineHeight: 0, flexShrink: 0 }}>
                <IconCircleCheckFilled size={18} />
              </Box>
            )}
            <Text fw={700} c="gray.9">{plan.titulo}</Text>
            {actual && (
              <Text size="sm" fw={600} c="petroleo.6">· tu plan</Text>
            )}
          </Group>
          <Text size="sm" c="dimmed">{textoLimitesPlan(plan)}</Text>
          {quedaChico && (
            <Text size="sm" c="orange.6">
              Te queda chico: hoy tenés {animalesHoy} animales en {camposHoy}{' '}
              {camposHoy === 1 ? 'campo' : 'campos'}.
            </Text>
          )}
        </Stack>
        <Text fw={800} c="petroleo.7" style={{ whiteSpace: 'nowrap' }}>
          {formatoARS(plan.precio_mensual)}
          <Text span size="xs" fw={500} c="dimmed"> /mes</Text>
        </Text>
      </Group>
    </Box>
  );

  if (!onElegir) return contenido;
  // La fila entera es el área de toque: dos renglones más el padding pasan
  // de sobra los 44px, y el `mih` lo garantiza aunque se achique el texto.
  return (
    <UnstyledButton
      mih={44}
      onClick={onElegir}
      aria-pressed={elegido}
      aria-label={`Elegir el plan ${plan.titulo}, ${formatoARS(plan.precio_mensual)} por mes`}
      style={{ display: 'block', width: '100%' }}
    >
      {contenido}
    </UnstyledButton>
  );
}

/**
 * WhatsApp + mail con el mensaje ya escrito. Lo usan la grilla de planes y la
 * tarjeta de "Planes a definir": son el mismo contacto y no pueden separarse.
 */
function BotonesContacto({
  mensaje, textoWhatsApp, urgente,
}: {
  mensaje: string;
  textoWhatsApp: string;
  /** Con el plan vencido el botón va en rojo: es la acción que destraba el campo. */
  urgente: boolean;
}) {
  return (
    <Stack gap="sm" w="100%">
      <Button
        component="a"
        href={linkWhatsApp(mensaje)}
        target="_blank"
        rel="noopener noreferrer"
        leftSection={<IconBrandWhatsapp size={20} />}
        color={urgente ? 'red' : 'petroleo'}
        size="md"
        fullWidth
      >
        {textoWhatsApp}
      </Button>
      <Button
        component="a"
        href={`mailto:${EMAIL_SOPORTE}?subject=${encodeURIComponent('Plan CabalData')}&body=${encodeURIComponent(mensaje)}`}
        leftSection={<IconMail size={20} />}
        variant="default"
        size="md"
        fullWidth
      >
        Mandar un mail
      </Button>
    </Stack>
  );
}

/**
 * "Mi Plan": qué plan tiene el campo activo, cuánto le queda y cuánto del cupo
 * está usando.
 *
 * La suscripción que se muestra es la del DUEÑO del campo activo. Un
 * veterinario invitado ve acá el plan del campo donde trabaja, no uno suyo —
 * por eso todo lo que sea "pagar" queda sólo para el titular.
 *
 * Todavía NO tiene el circuito de pago (solicitud + comprobante + aprobación):
 * el titular elige un plan de la grilla y lo pide por WhatsApp o mail con el
 * precio escrito; la activación se hace a mano. Si el catálogo viene vacío,
 * vuelve la card "Planes a definir" con el mismo contacto.
 */
function MiPlanView({
  suscripcion, planes, userId, campoId, nombreCampo, tieneOtrosCampos,
}: Props) {
  const { verificarLimite, verificarLimiteEstablecimientos } = useSuscripcion();
  const [usoCaballos, setUsoCaballos] = useState<LimiteResultado | null>(null);
  const [usoCampos, setUsoCampos] = useState<LimiteResultado | null>(null);
  /** Plan tocado en la grilla. `null` = todavía no eligió (ver `planElegido`). */
  const [elegido, setElegido] = useState<string | null>(null);

  /**
   * Los conteos salen de `verificarLimite` / `verificarLimiteEstablecimientos`,
   * las mismas funciones que deciden si se puede dar de alta. Reusarlas —en vez
   * de contar acá con otra query— es lo que garantiza que la barra diga
   * exactamente lo mismo que el candado del alta: si esta pantalla dijera "18
   * de 20" y el alta cortara igual, el usuario no tendría cómo entenderlo.
   */
  useEffect(() => {
    let vigente = true;
    void (async () => {
      const [caballos, campos] = await Promise.all([
        verificarLimite(campoId),
        verificarLimiteEstablecimientos(userId),
      ]);
      if (!vigente) return;
      setUsoCaballos(caballos);
      setUsoCampos(campos);
    })();
    return () => { vigente = false; };
  }, [campoId, userId]);

  if (!suscripcion) {
    return (
      <Center py="xl">
        <Text c="dimmed">No pudimos leer el plan de este campo.</Text>
      </Center>
    );
  }

  // Se calcula con la fecha local y no con `new Date().toISOString()`: después
  // de las 21hs el ISO ya está en el día siguiente y el plan se daría por
  // vencido una noche antes.
  const hoy = dayjs().format('YYYY-MM-DD');
  const vencida = estaVencida(suscripcion.fecha_vencimiento, hoy);
  const urgencia = urgenciaSuscripcion(suscripcion.fecha_vencimiento, hoy);
  const color = colorUrgenciaSuscripcion[urgencia];

  /**
   * Quién paga. La policy de escritura de `suscripciones` no existe para nadie
   * y el futuro circuito de pago va a exigir `user_id = auth.uid()`, así que un
   * invitado no puede regularizar el plan de otro ni por accidente. Para él, el
   * camino es avisarle al dueño.
   */
  const esTitular = !!userId && userId === suscripcion.user_id;
  const hayCatalogo = planes.length > 0;

  /**
   * El plan elegido en la grilla. Hasta que el titular toque uno, se DERIVA:
   * el que tiene si está en el catálogo y si no el más chico que le alcanza
   * para lo que ya cargó. Derivado y no puesto con un efecto, así no queda
   * clavado en el primero mientras los conteos todavía no llegaron.
   */
  const planElegido =
    planes.find((p) => p.nombre === elegido)
    ?? planes.find((p) => p.nombre === suscripcion.plan_nombre)
    ?? (usoCaballos && usoCampos
      ? planQueAlcanza(planes, usoCaballos.actual, usoCampos.actual)
      : null)
    ?? planes[0]
    ?? null;

  const mensajeContacto = esTitular
    ? `Hola! Quiero activar un plan en CabalData. Mi campo es "${nombreCampo}" y mi ID de cuenta es ${userId.substring(0, 8)}.`
    : `Hola! Consulto por el plan del campo "${nombreCampo}" en CabalData.`;

  return (
    /* `h="100%"` + la grilla con `flex: 1`: la vista usa el alto que hay y las
       tarjetas se estiran hasta el pie en vez de dejar un hueco abajo. NO se
       corta el desborde a la fuerza: en una pantalla chica es preferible
       scrollear a que el CBU quede recortado fuera de la caja. */
    <Stack gap="md" h="100%">
      {/* ---- Encabezado de la sección ---- */}
      {/* El encabezado va contenido a propósito: es el rótulo de la sección,
          no el dato. Lo que se viene a mirar es el plan y el cupo, y con un
          título grande esas dos cosas empezaban abajo del borde de la pantalla
          y había que scrollear para ver lo que importa. */}
      <EncabezadoVista
        titulo="Mi Plan"
        subtitulo="Gestioná tu suscripción y el uso de tu plan actual."
      />

      {/* ---- Tarjeta principal: el plan de un vistazo ----
          Fondo teñido en petróleo y no blanco: es el dato que se viene a mirar, y
          separarlo del resto por color evita tener que leer los títulos para
          encontrarlo. */}
      <Paper
        p="md"
        radius="lg"
        bg="petroleo.0"
        style={{
          border: '1px solid var(--mantine-color-petroleo-2)',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {/* Círculos de fondo, decorativos. Van con `pointerEvents: none` y
            detrás de todo: no tienen que interceptar un click ni tapar texto. */}
        <Box
          aria-hidden
          style={{
            position: 'absolute',
            right: -80,
            bottom: -120,
            width: 320,
            height: 320,
            borderRadius: '50%',
            border: '2px solid var(--mantine-color-petroleo-1)',
            pointerEvents: 'none',
          }}
        />
        <Box
          aria-hidden
          style={{
            position: 'absolute',
            right: 40,
            bottom: -60,
            width: 200,
            height: 200,
            borderRadius: '50%',
            border: '2px solid var(--mantine-color-petroleo-1)',
            pointerEvents: 'none',
          }}
        />

        <Group
          justify="space-between"
          align="flex-start"
          wrap="wrap"
          gap="md"
          style={{ position: 'relative' }}
        >
          <Stack gap="sm" style={{ minWidth: 0 }}>
            <Stack gap={2}>
              <Text size="sm" fw={700} c="petroleo.6">Tu plan actual</Text>
              <Text c="gray.8">Plan del campo {nombreCampo}</Text>
              {/* El nombre del plan en grande: es LA respuesta de esta
                  pantalla, y en cuerpo de título se lee sin buscarla. */}
              <Text fz="2rem" fw={800} lh={1.05} c="petroleo.7">
                {tituloDePlan(planes, suscripcion.plan_nombre)}
              </Text>
            </Stack>

            {suscripcion.fecha_vencimiento && (
              <Group gap="sm" wrap="nowrap">
                <ThemeIcon size={36} radius="md" color="petroleo" variant="light">
                  <IconCalendarEvent size={18} stroke={1.8} />
                </ThemeIcon>
                <Stack gap={0}>
                  <Text size="sm" c="dimmed">Fecha de vencimiento</Text>
                  <Text fw={700} c="gray.8">
                    {formatoFecha(suscripcion.fecha_vencimiento)}
                  </Text>
                </Stack>
              </Group>
            )}
          </Stack>

          {/* La pastilla del vencimiento arriba a la derecha, en blanco y con
              el punto del color de la urgencia. El color viene de
              `colorUrgenciaSuscripcion`, la misma fuente que usa el resto de
              la app: verde vigente, naranja por vencer, rojo vencida. */}
          <Paper
            radius="xl"
            px="md"
            py={8}
            bg="white"
            style={{ border: '1px solid var(--mantine-color-gray-3)', flexShrink: 0 }}
          >
            <Group gap={8} wrap="nowrap">
              <Box
                w={9}
                h={9}
                bg={`${color}.6`}
                style={{ borderRadius: '50%', flexShrink: 0 }}
              />
              <Text size="sm" fw={700} c={`${color}.8`} tt="uppercase">
                {textoVencimiento(suscripcion.fecha_vencimiento, hoy)}
              </Text>
            </Group>
          </Paper>
        </Group>
      </Paper>

      {/* Los avisos de estado quedan FUERA de la tarjeta principal y arriba de
          las tres columnas: cuando el plan venció, es lo primero que hay que
          leer, y adentro de la tarjeta competía con el nombre del plan. */}
      {vencida && (
        <Aviso color="red" icono={<IconInfoCircle size={18} />}>
          <Text fw={700} c="gray.7" mb={4}>
            {esTitular ? 'Tu plan venció' : 'El plan de este campo venció'}
          </Text>
          <Text size="sm" c="gray.7">
            {esTitular
              ? 'Mientras no lo renueves no vas a poder entrar a este campo. Tus datos están intactos: vuelven a aparecer apenas se regularice el pago.'
              : 'El dueño del campo tiene que renovarlo para que puedas seguir trabajando. Avisale para que lo regularice.'}
          </Text>
          {/* Sólo aparece si tiene a dónde ir: decirle "cambiá de campo" a
              quien tiene uno solo es mandarlo a una puerta que no existe. */}
          {tieneOtrosCampos && (
            <Text size="sm" c="gray.7" mt="xs">
              Podés seguir trabajando en los otros campos que tengas al día
              usando el selector de arriba.
            </Text>
          )}
        </Aviso>
      )}

      {!vencida && urgencia === 'porVencer' && (
        <Aviso color="orange" icono={<IconInfoCircle size={18} />}>
          <Text size="sm" c="gray.7">
            <b>{textoVencimiento(suscripcion.fecha_vencimiento, hoy)}.</b>{' '}
            Renovalo antes para no perder el acceso al campo.
          </Text>
        </Aviso>
      )}

      {/* ---- Las tres columnas ----
          En escritorio van a la par porque son tres cosas que se consultan de
          un vistazo y ninguna manda sobre las otras. En mobile se apilan en
          este orden: primero cuánto cupo queda, después a quién escribir. */}
      <SimpleGrid cols={{ base: 1, md: 3 }} spacing="md" style={{ flex: 1 }}>
        {/* ---- Uso del cupo ---- */}
        <Paper p="md" radius="md" withBorder h="100%">
          <Stack gap="md" justify="space-between" h="100%">
            <Stack gap="md">
              <TituloTarjeta
                icono={<IconChartBar size={22} stroke={1.8} />}
                color="petroleo"
                texto="Uso de tu plan"
                /* El cupo de animales es el TOTAL de la cuenta (migración
                   022). Decirlo acá explica por qué el número no es el de
                   este campo solo. */
                bajada={esTitular
                  ? 'El límite de animales es el total entre todos tus campos.'
                  : 'El límite de animales es el total entre todos los campos del dueño.'}
              />

              {/* Mientras no llegaron los conteos no se muestra una barra en
                  cero: un "0 de 20" transitorio se lee como "no tenés
                  animales", que es una afirmación falsa sobre sus datos. */}
              {usoCaballos ? (
                <BarraUso
                  icono={<IconHorse size={20} stroke={1.6} />}
                  etiqueta="Animales activos, todos los campos"
                  actual={usoCaballos.actual}
                  limite={usoCaballos.limite}
                />
              ) : (
                <Text size="sm" c="dimmed">Calculando el uso del plan…</Text>
              )}

              {usoCampos && (
                <BarraUso
                  icono={<IconBuildingWarehouse size={20} stroke={1.6} />}
                  etiqueta="Establecimientos propios"
                  actual={usoCampos.actual}
                  limite={usoCampos.limite}
                />
              )}
            </Stack>

            <Aviso color="suela" icono={<IconInfoCircle size={18} />}>
              <Text size="sm" c="gray.7">
                Los animales vendidos o muertos no ocupan lugar: son historial y
                no se cuentan contra el cupo.
              </Text>
            </Aviso>
          </Stack>
        </Paper>

        {/* ---- Catálogo ---- */}
        {hayCatalogo ? (
          <Paper p="md" radius="md" withBorder h="100%">
            <Stack gap="md" justify="space-between" h="100%">
              <Stack gap="sm">
                <TituloTarjeta
                  icono={<IconClipboardCheck size={22} stroke={1.8} />}
                  color="petroleo"
                  texto="Planes"
                  bajada={esTitular
                    ? 'Precio por mes. Elegí uno y escribinos: lo activamos cuando llega la transferencia.'
                    : 'Precio por mes. Los planes los contrata el dueño del campo.'}
                />
                {planes.map((plan) => (
                  <FilaPlan
                    key={plan.nombre}
                    plan={plan}
                    actual={plan.nombre === suscripcion.plan_nombre}
                    /* Sólo el titular elige: a un invitado no se le ofrece
                       pedir un plan para un campo que no es suyo. */
                    elegido={esTitular && plan.nombre === planElegido?.nombre}
                    onElegir={esTitular ? () => setElegido(plan.nombre) : undefined}
                    /* "Te queda chico" sólo para el titular: los campos que se
                       cuentan son los SUYOS, y para un invitado ese número no
                       es el del dueño. */
                    animalesHoy={esTitular ? usoCaballos?.actual : undefined}
                    camposHoy={esTitular ? usoCampos?.actual : undefined}
                  />
                ))}
              </Stack>

              <BotonesContacto
                mensaje={esTitular && planElegido
                  ? mensajePedidoPlan(planElegido, nombreCampo, userId)
                  : mensajeContacto}
                textoWhatsApp={esTitular && planElegido
                  ? `Pedir el plan ${planElegido.titulo}`
                  : 'Escribir por WhatsApp'}
                urgente={vencida}
              />
            </Stack>
          </Paper>
        ) : (
          /* Planes sin definir. NO se muestran precios de relleno: un precio
             inventado termina en una transferencia por el monto equivocado, que
             es mucho peor que no mostrar nada. */
          <Paper p="lg" radius="md" withBorder h="100%">
            <Stack gap="md" align="center" ta="center" justify="space-between" h="100%">
              <Stack gap="md" align="center">
                <TituloTarjeta
                  icono={<IconClipboardCheck size={22} stroke={1.8} />}
                  color="suela"
                  texto="Planes a definir"
                />
                <ThemeIcon size={72} radius="xl" bg="suela.0" c="suela.6">
                  <IconClipboardCheck size={38} stroke={1.4} />
                </ThemeIcon>
                <Text size="sm" c="dimmed" maw={320}>
                  Todavía estamos armando los planes y sus precios. Mientras
                  tanto, escribinos y activamos o extendemos tu cuenta a mano.
                </Text>
              </Stack>

              <BotonesContacto
                mensaje={mensajeContacto}
                textoWhatsApp="Escribir por WhatsApp"
                urgente={vencida}
              />
            </Stack>
          </Paper>
        )}

        {/* ---- Datos de cobro ----
            Sólo para el titular: es el único que puede pagar, y mostrarle un
            CBU a un veterinario invitado lo invita a transferir por un campo
            que no es suyo. */}
        {esTitular && (
          <Paper p="lg" radius="md" withBorder h="100%">
            <Stack gap="md" justify="space-between" h="100%">
              <Stack gap="md">
                <TituloTarjeta
                  icono={<IconBuildingBank size={22} stroke={1.8} />}
                  color="petroleo"
                  texto="Datos para transferir"
                />
                <Stack gap={2}>
                  <Text size="sm" c="dimmed">CBU</Text>
                  <Text fw={700} style={{ wordBreak: 'break-all' }}>{CBU_COBRO}</Text>
                </Stack>
                <Divider />
                <Stack gap={2}>
                  <Text size="sm" c="dimmed">Alias</Text>
                  <Text fw={700}>{ALIAS_COBRO}</Text>
                </Stack>
              </Stack>

              <Aviso color="petroleo" icono={<IconSend size={18} />}>
                <Text size="sm" c="gray.7">
                  Después de transferir, mandanos el comprobante por WhatsApp y
                  activamos el plan.
                </Text>
              </Aviso>
            </Stack>
          </Paper>
        )}

        {!esTitular && (
          <Paper p="lg" radius="md" withBorder h="100%">
            <Stack gap="md">
              <TituloTarjeta
                icono={<IconLock size={22} stroke={1.8} />}
                color="gray"
                texto="Lo maneja el dueño"
              />
              <Text size="sm" c="dimmed">
                Entrás a {nombreCampo} bajo su suscripción. Si necesitás más
                cupo o renovar, hablalo con él.
              </Text>
            </Stack>
          </Paper>
        )}
      </SimpleGrid>
    </Stack>
  );
}

export default MiPlanView;
