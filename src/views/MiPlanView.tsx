import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Badge,
  Box,
  Button,
  Center,
  Group,
  Paper,
  Progress,
  Stack,
  Text,
  ThemeIcon,
  Title,
} from '@mantine/core';
import {
  IconBuildingWarehouse,
  IconCreditCard,
  IconHorse,
  IconLock,
  IconMail,
  IconBrandWhatsapp,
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
    <Stack gap={6}>
      <Group justify="space-between" wrap="nowrap" gap="sm">
        <Group gap={6} wrap="nowrap">
          {icono}
          <Text size="sm" c="dimmed">{etiqueta}</Text>
        </Group>
        {/* El número real nunca se recorta, aunque la barra sí: si el campo
            quedó por encima del límite, "23 de 20" es el dato que explica por
            qué no deja cargar más. */}
        <Text size="sm" fw={700}>
          {uso.actual} de {uso.limite}
        </Text>
      </Group>
      <Progress
        value={uso.porcentaje}
        color={uso.alLimite ? 'orange' : 'marino'}
        size="lg"
        radius="sm"
        aria-label={`${etiqueta}: ${uso.actual} de ${uso.limite}`}
      />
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
    <Stack gap="md">
      <Title order={3}>Mi Plan</Title>

      {/* ---- Estado actual ---- */}
      <Paper p="lg" radius="md" withBorder>
        <Stack gap="lg">
          <Group justify="space-between" align="flex-start" wrap="wrap" gap="sm">
            <Stack gap={4} style={{ minWidth: 0 }}>
              <Text size="sm" c="dimmed">Plan del campo {nombreCampo}</Text>
              <Title order={2}>{suscripcion.plan_nombre}</Title>
            </Stack>
            <Badge color={color} variant="dot" size="xl">
              {textoVencimiento(suscripcion.fecha_vencimiento, hoy)}
            </Badge>
          </Group>

          {suscripcion.fecha_vencimiento && (
            <Text size="sm" c="dimmed">
              Fecha de vencimiento: {formatoFecha(suscripcion.fecha_vencimiento)}
            </Text>
          )}

          {/* Fondo teñido = estado semántico, nunca decoración. Rojo/naranja
              piden una acción; sobre tinte el texto va en gray.7, no `dimmed`. */}
          {vencida && (
            <Box
              bg="red.0" p="md"
              style={{ borderLeft: '4px solid var(--mantine-color-red-6)', borderRadius: 4 }}
            >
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
            </Box>
          )}

          {!vencida && urgencia === 'porVencer' && (
            <Box
              bg="orange.0" p="md"
              style={{ borderLeft: '4px solid var(--mantine-color-orange-6)', borderRadius: 4 }}
            >
              <Text size="sm" c="gray.7">
                <b>{textoVencimiento(suscripcion.fecha_vencimiento, hoy)}.</b>{' '}
                Renovalo antes para no perder el acceso al campo.
              </Text>
            </Box>
          )}
        </Stack>
      </Paper>

      {/* ---- Uso del cupo ---- */}
      <Paper p="lg" radius="md" withBorder>
        <Stack gap="lg">
          <Stack gap={2}>
            <Title order={4}>Uso de tu plan</Title>
            {/* El límite de caballos es POR ESTABLECIMIENTO. Decirlo acá evita
                la lectura de que el número es la suma entre todos los campos. */}
            <Text size="sm" c="dimmed">
              El límite de caballos es por establecimiento, no la suma entre campos.
            </Text>
          </Stack>

          {/* Mientras no llegaron los conteos no se muestra una barra en cero:
              un "0 de 20" transitorio se lee como "no tenés animales", que es
              una afirmación falsa sobre los datos del usuario. */}
          {usoCaballos ? (
            <BarraUso
              icono={<IconHorse size={18} stroke={1.6} />}
              etiqueta={`Caballos activos en ${nombreCampo}`}
              actual={usoCaballos.actual}
              limite={usoCaballos.limite}
            />
          ) : (
            <Text size="sm" c="dimmed">Calculando el uso del campo…</Text>
          )}

          {usoCampos && (
            <BarraUso
              icono={<IconBuildingWarehouse size={18} stroke={1.6} />}
              etiqueta="Establecimientos propios"
              actual={usoCampos.actual}
              limite={usoCampos.limite}
            />
          )}

          <Text size="sm" c="dimmed">
            Los animales vendidos o muertos no ocupan lugar: son historial y no
            se cuentan contra el cupo.
          </Text>
        </Stack>
      </Paper>

      {/* ---- Catálogo ---- */}
      {hayCatalogo ? (
        <Paper p="lg" radius="md" withBorder>
          <Text c="dimmed">
            Hay {planes.length} plan(es) en el catálogo. La grilla de planes y el
            circuito de pago se agregan en la próxima etapa.
          </Text>
        </Paper>
      ) : (
        /* Planes sin definir. NO se muestran precios de relleno: un precio
           inventado termina en una transferencia por el monto equivocado, que es
           mucho peor que no mostrar nada. Mismo criterio que la grilla de
           RodeoControl cuando la consulta del catálogo falla. */
        <Paper p="xl" radius="md" withBorder>
          <Stack align="center" gap="md" ta="center">
            <ThemeIcon size={64} radius="xl" color="marino" variant="light">
              <IconCreditCard size={32} stroke={1.6} />
            </ThemeIcon>
            <Title order={2}>Planes a definir</Title>
            <Text c="dimmed" maw={460}>
              Todavía estamos armando los planes y sus precios. Mientras tanto,
              escribinos y activamos o extendemos tu cuenta a mano.
            </Text>
            <Group justify="center" gap="sm" mt="xs">
              <Button
                component="a"
                href={linkWhatsApp(mensajeContacto)}
                target="_blank"
                rel="noopener noreferrer"
                leftSection={<IconBrandWhatsapp size={20} />}
                color={vencida ? 'red' : 'marino'}
                size="md"
              >
                Escribir por WhatsApp
              </Button>
              <Button
                component="a"
                href={`mailto:${EMAIL_SOPORTE}?subject=${encodeURIComponent('Plan CabalData')}&body=${encodeURIComponent(mensajeContacto)}`}
                leftSection={<IconMail size={20} />}
                variant="light"
                color="marino"
                size="md"
              >
                Mandar un mail
              </Button>
            </Group>
          </Stack>
        </Paper>
      )}

      {/* ---- Datos de cobro ----
          Sólo para el titular: es el único que puede pagar, y mostrarle un CBU a
          un veterinario invitado lo invita a transferir por un campo que no es
          suyo. */}
      {esTitular && (
        <Paper p="lg" radius="md" withBorder>
          <Stack gap="sm">
            <Title order={4}>Datos para transferir</Title>
            <Group gap="xs" wrap="nowrap">
              <Text size="sm" c="dimmed" w={50}>CBU</Text>
              <Text fw={600} style={{ wordBreak: 'break-all' }}>{CBU_COBRO}</Text>
            </Group>
            <Group gap="xs" wrap="nowrap">
              <Text size="sm" c="dimmed" w={50}>Alias</Text>
              <Text fw={600}>{ALIAS_COBRO}</Text>
            </Group>
            <Text size="sm" c="dimmed">
              Después de transferir, mandanos el comprobante por WhatsApp y
              activamos el plan.
            </Text>
          </Stack>
        </Paper>
      )}

      {!esTitular && (
        <Paper p="lg" radius="md" withBorder>
          <Group gap="sm" wrap="nowrap" align="flex-start">
            <ThemeIcon size={40} radius="xl" color="gray" variant="light">
              <IconLock size={20} stroke={1.6} />
            </ThemeIcon>
            <Stack gap={2}>
              <Text fw={600}>El plan lo maneja el dueño del campo</Text>
              <Text size="sm" c="dimmed">
                Entrás a {nombreCampo} bajo su suscripción. Si necesitás más cupo
                o renovar, hablalo con él.
              </Text>
            </Stack>
          </Group>
        </Paper>
      )}
    </Stack>
  );
}

export default MiPlanView;
