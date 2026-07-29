import { useEffect, useState } from 'react';
import {
  ActionIcon,
  AppShell,
  Center,
  Group,
  Loader,
  Menu,
  Select,
  Text,
  Title,
} from '@mantine/core';
import { IconLogout, IconUserCircle } from '@tabler/icons-react';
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
import SidebarNav from './components/SidebarNav';
import BottomNav from './components/BottomNav';
// Estado de UI puro: qué vista está activa. Los datos viven en hooks.
// El catálogo de destinos vive en ./navegacion (fuente única para sidebar
// de desktop y bottom nav de mobile).
import { VISTAS } from './navegacion';
import type { VistaKey } from './navegacion';

function App() {
  const { session, user, loading: authLoading, signIn, signUp, signOut } = useAuth();
  const {
    establecimientos, campoId, setCampoId,
    loadEstablecimientos, loading: estLoading,
  } = useEstablecimientos();
  const [vista, setVista] = useState<VistaKey>('hacienda');
  const [refreshKey, setRefreshKey] = useState(0);
  const [caballoId, setCaballoId] = useState<string | null>(null);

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

  const tituloVista = VISTAS[vista as keyof typeof VISTAS]?.label ?? 'EquData';
  const variosCampos = establecimientos.length > 1;

  const selectorCampo = (
    <Select
      value={campoId}
      onChange={(val) => val && setCampoId(val)}
      data={establecimientos.map((e) => ({ value: e.id, label: e.nombre }))}
      allowDeselect={false}
      aria-label="Establecimiento"
      styles={{
        input: {
          color: 'white',
          fontWeight: 600,
          background: 'rgba(255,255,255,0.16)',
          border: '1px solid rgba(255,255,255,0.45)',
        },
        section: { color: 'white' },
      }}
    />
  );

  return (
    <AppShell
      header={{ height: 64 }}
      navbar={{
        width: 300,
        breakpoint: 'sm',
        // Nunca colapsable: en desktop siempre visible, en mobile la
        // navegación vive en el bottom nav.
        collapsed: { mobile: true },
      }}
      footer={{ height: { base: 76, sm: 0 } }}
      padding="md"
    >
      <AppShell.Header bg="marino.6">
        <Group h="100%" px="md" justify="space-between" wrap="nowrap" gap="sm">
          {/* Desktop: marca + campo actual */}
          <Group wrap="nowrap" visibleFrom="sm" gap="md" style={{ minWidth: 0 }}>
            <Title order={4} c="white">EquData</Title>
            {variosCampos ? (
              <div style={{ minWidth: 220 }}>{selectorCampo}</div>
            ) : (
              <Text c="white" size="md" fw={500}>
                {establecimientos[0]?.nombre}
              </Text>
            )}
          </Group>

          {/* Mobile: título de la vista actual, o el selector de campo si hay
              más de un establecimiento (la vista actual ya se ve marcada en el
              bottom nav). */}
          <Group wrap="nowrap" hiddenFrom="sm" style={{ flex: 1, minWidth: 0 }}>
            {variosCampos ? (
              <div style={{ flex: 1, minWidth: 0 }}>{selectorCampo}</div>
            ) : (
              <Title
                order={4}
                c="white"
                style={{
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {tituloVista}
              </Title>
            )}
          </Group>

          <Menu shadow="md" width={220} position="bottom-end">
            <Menu.Target>
              <ActionIcon variant="subtle" aria-label="Cuenta">
                <IconUserCircle size={28} color="white" stroke={1.5} />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Label>{user?.email}</Menu.Label>
              <Menu.Divider />
              <Menu.Item
                color="red"
                leftSection={<IconLogout size={18} />}
                onClick={() => void signOut()}
              >
                Cerrar sesión
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="sm" bg="marino.7">
        <SidebarNav vista={vista} onNavegar={setVista} />
      </AppShell.Navbar>

      <AppShell.Footer hiddenFrom="sm" bg="marino.7" withBorder={false}>
        <BottomNav vista={vista} onNavegar={setVista} />
      </AppShell.Footer>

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
            <Title order={4} mb="xs">{tituloVista}</Title>
            <Text c="dimmed">Vista en construcción.</Text>
          </>
        )}
      </AppShell.Main>
    </AppShell>
  );
}

export default App;
