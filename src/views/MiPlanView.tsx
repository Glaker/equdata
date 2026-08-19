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
} from '@mantine/core';
import {
  IconBrandWhatsapp,
  IconBuildingBank,
  IconBuildingWarehouse,
  IconCalendarEvent,
  IconChartBar,
  IconClipboardCheck,
  IconCrown,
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
  textoVencimiento,
  urgenciaSuscripcion,
  usoDelPlan,
} from '../suscripcion';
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
      <ThemeIcon size={40} radius="xl" color="marino" variant="light">
        {icono}
      </ThemeIcon>
      <Stack gap={6} style={{ flex: 1, minWidth: 0 }}>
        <Group justify="space-between" wrap="nowrap" gap="sm">
          <Text size="sm" c="gray.8">{etiqueta}</Text>
          {/* El número real nunca se recorta, aunque la barra sí: si el campo
              quedó por encima del límite, "23 de 20" es el dato que explica por
              qué no deja cargar más. */}
          <Text size="sm" fw={700} c="marino.7" style={{ whiteSpace: 'nowrap' }}>
            {uso.actual} de {uso.limite}
          </Text>
        </Group>
        <Progress
          value={uso.porcentaje}
          color={uso.alLimite ? 'orange' : 'marino'}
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
 * acción, el dorado es contexto que conviene saber. Sobre tinte el texto va en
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
 * "Mi Plan": qué plan tiene el campo activo, cuánto le queda y cuánto del cupo
 * está usando.
 *
 * La suscripción que se muestra es la del DUEÑO del campo activo. Un
 * veterinario invitado ve acá el plan del campo donde trabaja, no uno suyo —
 * por eso todo lo que sea "pagar" queda sólo para el titular.
 *
 * Todavía NO tiene el circuito de pago (solicitud + comprobante + aprobación):
 * los planes no están definidos, y sin precio no hay monto que transferir. En
 * su lugar va la card "Planes a definir" y el contacto directo.
 */
function MiPlanView({
  suscripcion, planes, userId, campoId, nombreCampo, tieneOtrosCampos,
}: Props) {
  const { verificarLimite, verificarLimiteEstablecimientos } = useSuscripcion();
  const [usoCaballos, setUsoCaballos] = useState<LimiteResultado | null>(null);
  const [usoCampos, setUsoCampos] = useState<LimiteResultado | null>(null);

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
      <Group gap="sm" wrap="nowrap" align="center">
        <ThemeIcon size={38} radius="xl" bg="dorado.1" c="marino.7">
          <IconCrown size={20} stroke={1.8} />
        </ThemeIcon>
        <Stack gap={0}>
          <Title order={3}>Mi Plan</Title>
          <Text size="sm" c="dimmed">
            Gestioná tu suscripción y el uso de tu plan actual.
          </Text>
        </Stack>
      </Group>

      {/* ---- Tarjeta principal: el plan de un vistazo ----
          Fondo teñido en marino y no blanco: es el dato que se viene a mirar, y
          separarlo del resto por color evita tener que leer los títulos para
          encontrarlo. */}
      <Paper
        p="md"
        radius="lg"
        bg="marino.0"
        style={{
          border: '1px solid var(--mantine-color-marino-2)',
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
            border: '2px solid var(--mantine-color-marino-1)',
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
            border: '2px solid var(--mantine-color-marino-1)',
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
              <Text size="sm" fw={700} c="marino.6">Tu plan actual</Text>
              <Text c="gray.8">Plan del campo {nombreCampo}</Text>
              {/* El nombre del plan en grande: es LA respuesta de esta
                  pantalla, y en cuerpo de título se lee sin buscarla. */}
              <Text fz="2rem" fw={800} lh={1.05} c="marino.7">
                {suscripcion.plan_nombre}
              </Text>
            </Stack>

            {suscripcion.fecha_vencimiento && (
              <Group gap="sm" wrap="nowrap">
                <ThemeIcon size={36} radius="md" color="marino" variant="light">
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
                color="marino"
                texto="Uso de tu plan"
                /* El límite de caballos es POR ESTABLECIMIENTO. Decirlo acá
                   evita la lectura de que el número es la suma entre campos. */
                bajada="El límite de caballos es por establecimiento, no la suma entre campos."
              />

              {/* Mientras no llegaron los conteos no se muestra una barra en
                  cero: un "0 de 20" transitorio se lee como "no tenés
                  animales", que es una afirmación falsa sobre sus datos. */}
              {usoCaballos ? (
                <BarraUso
                  icono={<IconHorse size={20} stroke={1.6} />}
                  etiqueta={`Caballos activos en ${nombreCampo}`}
                  actual={usoCaballos.actual}
                  limite={usoCaballos.limite}
                />
              ) : (
                <Text size="sm" c="dimmed">Calculando el uso del campo…</Text>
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

            <Aviso color="dorado" icono={<IconInfoCircle size={18} />}>
              <Text size="sm" c="gray.7">
                Los animales vendidos o muertos no ocupan lugar: son historial y
                no se cuentan contra el cupo.
              </Text>
            </Aviso>
          </Stack>
        </Paper>

        {/* ---- Catálogo ---- */}
        {hayCatalogo ? (
          <Paper p="lg" radius="md" withBorder h="100%">
            <Text c="dimmed">
              Hay {planes.length} plan(es) en el catálogo. La grilla de planes y
              el circuito de pago se agregan en la próxima etapa.
            </Text>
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
                  color="dorado"
                  texto="Planes a definir"
                />
                <ThemeIcon size={72} radius="xl" bg="dorado.0" c="dorado.5">
                  <IconClipboardCheck size={38} stroke={1.4} />
                </ThemeIcon>
                <Text size="sm" c="dimmed" maw={320}>
                  Todavía estamos armando los planes y sus precios. Mientras
                  tanto, escribinos y activamos o extendemos tu cuenta a mano.
                </Text>
              </Stack>

              <Stack gap="sm" w="100%">
                <Button
                  component="a"
                  href={linkWhatsApp(mensajeContacto)}
                  target="_blank"
                  rel="noopener noreferrer"
                  leftSection={<IconBrandWhatsapp size={20} />}
                  color={vencida ? 'red' : 'marino'}
                  size="md"
                  fullWidth
                >
                  Escribir por WhatsApp
                </Button>
                <Button
                  component="a"
                  href={`mailto:${EMAIL_SOPORTE}?subject=${encodeURIComponent('Plan CabalData')}&body=${encodeURIComponent(mensajeContacto)}`}
                  leftSection={<IconMail size={20} />}
                  variant="default"
                  size="md"
                  fullWidth
                >
                  Mandar un mail
                </Button>
              </Stack>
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
                  color="marino"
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

              <Aviso color="marino" icono={<IconSend size={18} />}>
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
