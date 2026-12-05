import Cargando from './Cargando';
import { useEffect } from 'react';
import {
  ActionIcon,
  Badge,
  Button,
  Divider,
  Group,
  Indicator,
  Popover,
  ScrollArea,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import dayjs from 'dayjs';
import { IconBell, IconCircleCheck } from '@tabler/icons-react';
import { useNotificaciones } from '../hooks/useNotificaciones';
import { colorSeveridad } from '../types';
import type { Notificacion } from '../types';
import type { Vista } from '../navegacion';

interface Props {
  campoId: string;
  userId: string;
  /** Dueño o administrador: los avisos del cupo y del "por vencer" son suyos. */
  esAdmin: boolean;
  onNavegar: (v: Vista) => void;
}

/** A dónde lleva tocar un aviso. El tipo no sabe de navegación: se mapea acá. */
const destino: Record<Notificacion['origen'], Vista> = {
  AGENDA: 'agenda',
  SANIDAD: 'inicio',
  SUSCRIPCION: 'hacienda',
};

const etiquetaOrigen: Record<Notificacion['origen'], string> = {
  AGENDA: 'Agenda',
  SANIDAD: 'Sanidad',
  SUSCRIPCION: 'Plan',
};

/**
 * Campana de avisos del header. Los avisos son derivados (ver
 * useNotificaciones): no hay push del servidor, se recalculan al abrir la app
 * y al cambiar de campo.
 */
function CampanaNotificaciones({ campoId, userId, esAdmin, onNavegar }: Props) {
  const { avisos, noLeidas, loading, fetchNotificaciones, marcarTodasLeidas } =
    useNotificaciones();
  const [abierto, { toggle, close }] = useDisclosure(false);

  useEffect(() => {
    void fetchNotificaciones(campoId, userId, esAdmin);
  }, [campoId, userId, esAdmin]);

  const abrirDestino = (a: Notificacion) => {
    marcarTodasLeidas(campoId, userId);
    close();
    onNavegar(destino[a.origen]);
  };

  return (
    <Popover
      opened={abierto}
      onChange={(v) => { if (!v) close(); }}
      position="bottom-end"
      width={340}
      shadow="md"
      withArrow
    >
      <Popover.Target>
        {/* El contador es la etiqueta visible del ícono: un número, no un
            punto de color, para que se entienda sin interpretar. */}
        <Indicator
          label={noLeidas > 9 ? '9+' : String(noLeidas)}
          size={22}
          color="red"
          offset={6}
          disabled={noLeidas === 0}
          styles={{ indicator: { fontSize: '0.8125rem', fontWeight: 700 } }}
        >
          <ActionIcon
            variant="subtle"
            onClick={toggle}
            aria-label={noLeidas > 0 ? `Avisos: ${noLeidas} sin leer` : 'Avisos'}
            aria-expanded={abierto}
          >
            <IconBell size={26} color="white" stroke={1.5} />
          </ActionIcon>
        </Indicator>
      </Popover.Target>

      <Popover.Dropdown p={0}>
        <Group justify="space-between" px="md" py="sm" wrap="nowrap">
          <Title order={5}>Avisos</Title>
          {noLeidas > 0 && (
            <Button
              size="sm"
              variant="subtle"
              onClick={() => marcarTodasLeidas(campoId, userId)}
            >
              Marcar leídos
            </Button>
          )}
        </Group>
        <Divider />

        {loading ? (
          <Cargando que="los avisos" chico />
        ) : avisos.length === 0 ? (
          <Stack align="center" gap={6} py="xl" px="md">
            <IconCircleCheck size={32} stroke={1.6} color="var(--mantine-color-verde-6)" />
            <Text c="dimmed" ta="center">
              No hay nada pendiente en este campo.
            </Text>
          </Stack>
        ) : (
          <ScrollArea.Autosize mah={360}>
            <Stack gap={0}>
              {avisos.map((a, i) => (
                <div key={a.id}>
                  {i > 0 && <Divider />}
                  <Group
                    px="md" py="sm" gap="sm" wrap="nowrap" align="flex-start"
                    role="button"
                    tabIndex={0}
                    onClick={() => abrirDestino(a)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        abrirDestino(a);
                      }
                    }}
                    style={{ cursor: 'pointer', minHeight: 56 }}
                  >
                    <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
                      <Group gap={8} wrap="wrap">
                        <Text fw={700} size="md">{a.titulo}</Text>
                        <Badge color={colorSeveridad[a.severidad]} variant="light">
                          {etiquetaOrigen[a.origen]}
                        </Badge>
                      </Group>
                      {a.detalle && <Text size="sm" c="dimmed">{a.detalle}</Text>}
                      <Text size="sm" c="dimmed">
                        {dayjs(a.fecha + 'T00:00:00').format('DD/MM/YYYY')}
                      </Text>
                    </Stack>
                  </Group>
                </div>
              ))}
            </Stack>
          </ScrollArea.Autosize>
        )}
      </Popover.Dropdown>
    </Popover>
  );
}

export default CampanaNotificaciones;
