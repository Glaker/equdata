import { useEffect, useState } from 'react';
import {
  ActionIcon,
  AppShell,
  Burger,
  Center,
  Group,
  Loader,
  Menu,
  NavLink,
  Select,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import {
  IconCalendarEvent,
  IconCash,
  IconHorse,
  IconLogout,
  IconMap,
  IconReportAnalytics,
  IconUserCircle,
} from '@tabler/icons-react';
import { useAuth } from './hooks/useAuth';
import { useEstablecimientos } from './hooks/useEstablecimientos';
import LoginView from './views/LoginView';
import CrearEstablecimientoView from './views/CrearEstablecimientoView';
import HaciendaView from './views/HaciendaView';
import AltaCaballoView from './views/AltaCaballoView';
import FichaCaballoView from './views/FichaCaballoView';
import PotrerosView from './views/PotrerosView';
import CajaView from './views/CajaView';
import AgendaView from './views/AgendaView';
import ActividadView from './views/ActividadView';

// Estado de UI puro: qué vista está activa. Los datos viven en hooks.
type Vista = 'hacienda' | 'agenda' | 'potreros' | 'caja' | 'actividad';
type VistaKey = Vista | 'altaCaballo' | 'fichaCaballo';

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
  const { session, user, loading: authLoading, signIn, signUp, signOut } = useAuth();
  const {
    establecimientos, campoId, setCampoId,
    loadEstablecimientos, loading: estLoading,
  } = useEstablecimientos();
  const [vista, setVista] = useState<VistaKey>('hacienda');
  const [refreshKey, setRefreshKey] = useState(0);
  const [caballoId, setCaballoId] = useState<string | null>(null);
  const [navbarAbierta, { toggle: toggleNavbar }] = useDisclosure();

  useEffect(() => {
    if (user?.id) void loadEstablecimientos(user.id);
  }, [user?.id]);

  if (authLoading || estLoading) {
    return (
      <Center h="100vh">
        <Loader />
      </Center>
    );
  }

  if (!session) {
    return <LoginView signIn={signIn} signUp={signUp} />;
  }

  if (establecimientos.length === 0) {
    return (
      <CrearEstablecimientoView
        userId={user!.id}
        onCreado={() => void loadEstablecimientos(user!.id)}
      />
    );
  }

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
      <AppShell.Header bg="marino.6">
        <Group h="100%" px="md" justify="space-between" wrap="nowrap">
          <Group wrap="nowrap">
            <Burger
              opened={navbarAbierta}
              onClick={toggleNavbar}
              hiddenFrom="sm"
              size="sm"
              color="white"
            />
            <Title order={3} c="white">EquData</Title>
            {establecimientos.length > 1 ? (
              <Select
                size="xs"
                value={campoId}
                onChange={(val) => val && setCampoId(val)}
                data={establecimientos.map((e) => ({ value: e.id, label: e.nombre }))}
                style={{ minWidth: 180 }}
                styles={{
                  input: {
                    color: 'white',
                    background: 'rgba(255,255,255,0.12)',
                    border: '1px solid rgba(255,255,255,0.25)',
                  },
                }}
              />
            ) : (
              <Text c="rgba(255,255,255,0.7)" size="sm">
                {establecimientos[0]?.nombre}
              </Text>
            )}
          </Group>

          <Menu shadow="md" width={200} position="bottom-end">
            <Menu.Target>
              <ActionIcon variant="subtle" size="lg" aria-label="Cuenta">
                <IconUserCircle size={22} color="white" stroke={1.5} />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Label>{user?.email}</Menu.Label>
              <Menu.Divider />
              <Menu.Item
                color="red"
                leftSection={<IconLogout size={16} />}
                onClick={() => void signOut()}
              >
                Cerrar sesión
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="xs" bg="marino.7">
        {SECCIONES.map((seccion) => (
          <Stack key={seccion} gap={0} mb="sm">
            <Text
              size="xs" fw={700} px="xs" py={4}
              style={{ color: 'rgba(255,255,255,0.4)', letterSpacing: '0.06em' }}
            >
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
                  styles={{
                    root: {
                      color: vista === clave
                        ? 'rgba(255,255,255,0.92)'
                        : 'rgba(255,255,255,0.52)',
                      backgroundColor: vista === clave
                        ? 'rgba(255,255,255,0.12)'
                        : undefined,
                      borderRadius: 6,
                    },
                    section: { color: 'inherit' },
                    label: { color: 'inherit' },
                  }}
                />
              ))}
          </Stack>
        ))}
      </AppShell.Navbar>

      <AppShell.Main>
        {vista === 'fichaCaballo' && caballoId ? (
          <FichaCaballoView
            caballoId={caballoId}
            campoId={campoId!}
            onVolver={() => setVista('hacienda')}
            onBaja={() => {
              setRefreshKey((k) => k + 1);
              setVista('hacienda');
            }}
          />
        ) : vista === 'altaCaballo' ? (
          <AltaCaballoView
            campoId={campoId!}
            onVolver={() => setVista('hacienda')}
            onCreado={() => {
              setRefreshKey((k) => k + 1);
              setVista('hacienda');
            }}
          />
        ) : vista === 'hacienda' ? (
          campoId ? (
            <HaciendaView
              key={`${campoId}-${refreshKey}`}
              campoId={campoId!}
              onNuevo={() => setVista('altaCaballo')}
              onVerFicha={(id) => { setCaballoId(id); setVista('fichaCaballo'); }}
            />
          ) : (
            <Center py="xl"><Text c="dimmed">Seleccioná un campo.</Text></Center>
          )
        ) : vista === 'potreros' ? (
          campoId ? (
            <PotrerosView
              campoId={campoId}
              onVerFicha={(id) => { setCaballoId(id); setVista('fichaCaballo'); }}
            />
          ) : (
            <Center py="xl"><Text c="dimmed">Seleccioná un campo.</Text></Center>
          )
        ) : vista === 'caja' ? (
          campoId ? (
            <CajaView campoId={campoId} />
          ) : (
            <Center py="xl"><Text c="dimmed">Seleccioná un campo.</Text></Center>
          )
        ) : vista === 'agenda' ? (
          campoId ? (
            <AgendaView campoId={campoId} />
          ) : (
            <Center py="xl"><Text c="dimmed">Seleccioná un campo.</Text></Center>
          )
        ) : vista === 'actividad' ? (
          campoId ? (
            <ActividadView campoId={campoId} />
          ) : (
            <Center py="xl"><Text c="dimmed">Seleccioná un campo.</Text></Center>
          )
        ) : (
          <>
            <Title order={4} mb="xs">{VISTAS[vista as keyof typeof VISTAS]?.label}</Title>
            <Text c="dimmed" size="sm">Vista en construcción.</Text>
          </>
        )}
      </AppShell.Main>
    </AppShell>
  );
}

export default App;
