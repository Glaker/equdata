import { useState } from 'react';
import {
  AppShell,
  Burger,
  Center,
  Group,
  Loader,
  NavLink,
  Paper,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import {
  IconCalendarEvent,
  IconCash,
  IconHorse,
  IconMap,
  IconReportAnalytics,
} from '@tabler/icons-react';
import { useAuth } from './hooks/useAuth';
import { useEstablecimientos } from './hooks/useEstablecimientos';

// Estado de UI puro: qué vista está activa. Los datos viven en hooks.
type Vista = 'hacienda' | 'agenda' | 'potreros' | 'caja' | 'actividad';

const VISTAS: Record<
  Vista,
  { label: string; seccion: string; icono: typeof IconHorse }
> = {
  hacienda: { label: 'Hacienda Activa', seccion: 'EQUINOS', icono: IconHorse },
  agenda: { label: 'Agenda / Tareas', seccion: 'EQUINOS', icono: IconCalendarEvent },
  potreros: { label: 'Potreros y Mapa', seccion: 'ESTABLECIMIENTO', icono: IconMap },
  caja: { label: 'Caja / Economía', seccion: 'ESTABLECIMIENTO', icono: IconCash },
  actividad: { label: 'Registro de Actividad', seccion: 'REPORTES', icono: IconReportAnalytics },
};

const SECCIONES = ['EQUINOS', 'ESTABLECIMIENTO', 'REPORTES'];

function App() {
  const { session, loading } = useAuth();
  const { campoId } = useEstablecimientos();
  const [vista, setVista] = useState<Vista>('hacienda');
  const [navbarAbierta, { toggle: toggleNavbar }] = useDisclosure();

  if (loading) {
    return (
      <Center h="100vh">
        <Loader />
      </Center>
    );
  }

  if (!session) {
    return (
      <Center h="100vh">
        <Paper withBorder shadow="md" p="xl" radius="md" w={360}>
          <Stack gap="xs">
            <Title order={2}>EquData</Title>
            <Text c="dimmed" size="sm">
              Gestión veterinaria equina
            </Text>
            <Text size="sm" mt="md">
              Pantalla de login — próximamente.
            </Text>
          </Stack>
        </Paper>
      </Center>
    );
  }

  const VistaActual = VISTAS[vista];

  return (
    <AppShell
      header={{ height: 56 }}
      navbar={{
        width: 260,
        breakpoint: 'sm',
        collapsed: { mobile: !navbarAbierta },
      }}
      padding="md"
    >
      <AppShell.Header>
        <Group h="100%" px="md">
          <Burger
            opened={navbarAbierta}
            onClick={toggleNavbar}
            hiddenFrom="sm"
            size="sm"
          />
          <Title order={3}>EquData</Title>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="xs">
        {SECCIONES.map((seccion) => (
          <Stack key={seccion} gap={0} mb="sm">
            <Text size="xs" fw={700} c="dimmed" px="xs" py={4}>
              {seccion}
            </Text>
            {(Object.entries(VISTAS) as [Vista, (typeof VISTAS)[Vista]][])
              .filter(([, v]) => v.seccion === seccion)
              .map(([clave, v]) => (
                <NavLink
                  key={clave}
                  label={v.label}
                  leftSection={<v.icono size={18} stroke={1.5} />}
                  active={vista === clave}
                  onClick={() => setVista(clave)}
                />
              ))}
          </Stack>
        ))}
      </AppShell.Navbar>

      <AppShell.Main>
        <Title order={4} mb="xs">
          {VistaActual.label}
        </Title>
        <Text c="dimmed" size="sm">
          Vista en construcción.
          {campoId == null && ' Sin campo activo seleccionado.'}
        </Text>
      </AppShell.Main>
    </AppShell>
  );
}

export default App;
