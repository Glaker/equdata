import Cargando from './components/Cargando';
import { useEffect, useState } from 'react';
import { useDisclosure } from '@mantine/hooks';
import {
  ActionIcon,
  AppShell,
  Badge,
  Center,
  Group,
  Menu,
  ScrollArea,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { IconLogout, IconUserCircle, IconUserCog } from '@tabler/icons-react';
import dayjs from 'dayjs';
import { useAuth } from './hooks/useAuth';
import { useEstablecimientos } from './hooks/useEstablecimientos';
import { useRuta } from './hooks/useRuta';
import { useSuscripcion } from './hooks/useSuscripcion';
import { estaVencida } from './suscripcion';
import LoginView from './views/LoginView';
import NuevaPasswordView from './views/NuevaPasswordView';
import MiCuentaView from './views/MiCuentaView';
import BienvenidaView from './views/BienvenidaView';
import InicioView from './views/InicioView';
import HaciendaView from './views/HaciendaView';
import LotesView from './views/LotesView';
import MasivosView from './views/MasivosView';
import AltaCaballoView from './views/AltaCaballoView';
import FichaCaballoView from './views/FichaCaballoView';
import PotrerosView from './views/PotrerosView';
import CajaView from './views/CajaView';
import AgendaView from './views/AgendaView';
import ActividadView from './views/ActividadView';
import MisEstablecimientosView from './views/MisEstablecimientosView';
import MiPlanView from './views/MiPlanView';
import EquipoView from './views/EquipoView';
import SelectorCampo from './components/SelectorCampo';
import ModalContacto from './components/ModalContacto';
import SidebarNav from './components/SidebarNav';
import BottomNav from './components/BottomNav';
import CampanaNotificaciones from './components/CampanaNotificaciones';
import LogoCabalData from './components/LogoCabalData';
import AvatarUsuario from './components/AvatarUsuario';
import { LABEL_ROL, nombreParaMostrar, tituloPestana } from './formato';
import { colorRol, esAdminDelCampo } from './types';
import { LIENZO } from './theme';
// Estado de UI puro: qué vista está activa. Los datos viven en hooks.
// El catálogo de destinos vive en ./navegacion (fuente única para sidebar
// de desktop y bottom nav de mobile).
import {
  ALTO_HEADER,
  ANCHO_NAVBAR,
  DESTINOS_BLOQUEABLES,
  DESTINOS_SOLO_ADMIN,
  NAV_ACENTO,
  NAV_COLOR_INACTIVO,
  nombreDePantalla,
  VISTAS_SIN_SUSCRIPCION,
} from './navegacion';
import type { Vista, VistaKey } from './navegacion';
import type { AccionGuia } from './bienvenida';

/**
 * El `px="md"` del header, en píxeles (Mantine: md = 1rem = 16px).
 * Hace falta como número para alinear la barra separadora con el borde del
 * navbar: si cambia el padding del header, cambia acá también.
 */
const PADDING_HEADER = 16;

/**
 * Ancho de la barra separadora del header. Se descuenta del ancho de la marca
 * para que la barra ocupe los ÚLTIMOS píxeles del sidebar (no los primeros del
 * cuerpo) y el nombre del campo arranque en ANCHO_NAVBAR + PADDING_HEADER, el
 * mismo x que los títulos de las vistas.
 */
const ANCHO_BARRA = 2;

/**
 * El `p="sm"` del navbar, en píxeles (Mantine: sm = 12px). Hace falta como
 * número para que el pie del sidebar cancele ese padding con márgenes
 * negativos y llegue a los bordes: si cambia el padding del navbar, cambia acá.
 */
const PADDING_NAVBAR = 12;

function App() {
  const {
    session, user, perfil, loading: authLoading, recuperandoPassword,
    signIn, signUp, signOut,
    actualizarPerfil, cambiarEmail, enviarResetPassword, cambiarPassword,
  } = useAuth();
  const {
    establecimientos, rolesPorCampo, rolActual, campoId, setCampoId,
    loadEstablecimientos, entrarConCodigo, loading: estLoading,
  } = useEstablecimientos();
  const {
    suscripcion, planes, cargarSuscripcion, cargarPlanes,
  } = useSuscripcion();
  // La pantalla abierta vive en la dirección (`/hacienda`, `/agenda`…): F5,
  // atrás y un link compartido llegan a la misma pantalla. Sólo se escribe en
  // la barra ya adentro de la app — el login necesita su `?registro` intacto.
  const { vista, caballoId, ir: setVista, salir } = useRuta(
    !authLoading && !estLoading && !!session && !recuperandoPassword && establecimientos.length > 0,
  );
  const cerrarSesion = async () => {
    await signOut();
    salir();
  };
  const [refreshKey, setRefreshKey] = useState(0);
  const [contactoAbierto, { open: abrirContacto, close: cerrarContacto }] = useDisclosure(false);
  // A dónde vuelve el botón "Volver" de la ficha: quien entró desde los
  // Archivados espera volver a los Archivados, no a una lista donde ese animal
  // no está. Es `VistaKey` y no `Vista` justamente por los Archivados, que no
  // son un destino del navbar.
  const [origenFicha, setOrigenFicha] = useState<VistaKey>('hacienda');
  // Atajos de Inicio ("Nueva tarea" y la guía "¿Qué querés hacer?"): la vista
  // de destino —Agenda, Potreros o Lotes— se monta con el formulario de alta
  // abierto. Se limpia al navegar por la barra para que no reaparezca solo.
  const [abrirFormAlEntrar, setAbrirFormAlEntrar] = useState(false);
  /*
    Los animales que Hacienda o Lotes le PASAN a Masivos ya marcados.

    Es la selección INICIAL y no la selección: una vez adentro, Masivos es
    dueño de lo que está marcado y se puede corregir sin volver. `sesionMasivos`
    se incrementa en cada envío y va en la `key` de la vista, así que traer un
    grupo nuevo la remonta y pisa lo que hubiera adentro — que es exactamente lo
    que uno espera de "llevar estos a Masivos". Sin ese contador, mandar dos
    veces la misma lista no haría nada la segunda.
  */
  const [seleccionMasivos, setSeleccionMasivos] = useState<string[]>([]);
  const [sesionMasivos, setSesionMasivos] = useState(0);

  const navegar = (v: Vista) => {
    setAbrirFormAlEntrar(false);
    setVista(v);
  };

  /**
   * Mi cuenta no es un destino del navbar: se entra por el menú del círculo.
   * Limpia el atajo de la agenda igual que `navegar`, que no la acepta porque
   * su tipo son los destinos de la navegación.
   */
  const irAMiCuenta = () => {
    setAbrirFormAlEntrar(false);
    setVista('miCuenta');
  };

  /**
   * Lleva un grupo de animales a Eventos Masivos, ya marcados.
   *
   * Es lo que reemplazó al modal que Hacienda tenía adentro: la acción no se
   * sacó, cambió de destino. Y es lo que hace que el "registro de eventos del
   * lote" de RodeoControl no haga falta — el grupo se lleva entero y el evento
   * se escribe de verdad en el historial de cada animal.
   */
  const llevarAMasivos = (ids: string[]) => {
    setSeleccionMasivos(ids);
    setSesionMasivos((n) => n + 1);
    setAbrirFormAlEntrar(false);
    setVista('masivos');
  };

  /**
   * Lo que se elige en la guía "¿Qué querés hacer?" de Inicio. Un solo lugar
   * que lo ejecuta, igual que `elegirAccionBienvenida` en RodeoControl: la
   * guía dice QUÉ, App sabe CÓMO se llega.
   */
  const elegirAccionGuia = (accion: AccionGuia) => {
    switch (accion) {
      case 'animal': setAbrirFormAlEntrar(false); setVista('altaCaballo'); break;
      case 'tarea': setAbrirFormAlEntrar(true); setVista('agenda'); break;
      case 'potrero': setAbrirFormAlEntrar(true); setVista('potreros'); break;
      case 'lote': setAbrirFormAlEntrar(true); setVista('lotes'); break;
      case 'masivos': navegar('masivos'); break;
      case 'plan': navegar('miPlan'); break;
    }
  };

  /** Abre la ficha recordando desde qué listado se entró. */
  const abrirFicha = (id: string, origen: VistaKey = 'hacienda') => {
    setOrigenFicha(origen);
    setVista('fichaCaballo', id);
  };

  useEffect(() => {
    if (user?.id) void loadEstablecimientos(user.id);
  }, [user?.id]);

  /**
   * Dueño del campo activo. La suscripción que gobierna el acceso es la SUYA,
   * no la del usuario logueado: por eso un veterinario invitado a un campo al
   * día trabaja normalmente aunque su propio campo esté vencido, y por eso
   * cambiar de campo en el selector puede cambiar el estado de bloqueo.
   */
  const duenoCampoActivo =
    establecimientos.find((e) => e.id === campoId)?.user_id ?? null;

  useEffect(() => {
    void cargarSuscripcion(duenoCampoActivo);
  }, [duenoCampoActivo, cargarSuscripcion]);

  // El catálogo no depende del campo: se trae una vez por sesión y no dentro
  // del efecto de `campoId`, que se repetiría en cada cambio de campo.
  useEffect(() => {
    void cargarPlanes();
  }, [cargarPlanes]);

  // Se calcula una vez: lo consumen el header y las vistas que lo imprimen en
  // los informes. Antes el mismo `find` estaba repetido en tres lugares.
  const nombreCampo =
    establecimientos.find((e) => e.id === campoId)?.nombre
    ?? establecimientos[0]?.nombre
    ?? '';

  // La pestaña del navegador dice con qué campo se está trabajando. Va acá,
  // entre los demás hooks y ANTES de cualquier return temprano: un hook que
  // queda después de un return no corre siempre en el mismo orden y React lo
  // rechaza.
  //
  // Y va en App y no en cada vista porque el título es de la VENTANA, no de la
  // pantalla: si lo tocara cada vista, cambiar de sección lo pisaría.
  useEffect(() => {
    document.title = tituloPestana(nombreCampo);
  }, [nombreCampo]);

  // Con la fecha local, nunca con `toISOString()`: pasadas las 21hs el ISO ya
  // está en el día siguiente y el plan se daría por vencido una noche antes.
  const planVencido =
    !!suscripcion && estaVencida(suscripcion.fecha_vencimiento, dayjs().format('YYYY-MM-DD'));

  /**
   * Con el plan vencido la app muestra "Mi Plan" pase lo que pase. Es lo que
   * convierte los candados del nav en algo entendible: el usuario no se queda
   * mirando ítems cerrados sin explicación, aterriza en la pantalla que dice
   * qué pasó y cómo se arregla.
   *
   * Se DERIVA en vez de forzarse con un `setVista` dentro de un efecto, por dos
   * razones. La técnica: setear estado en un efecto dispara un render en
   * cascada (lo marca el lint). La de comportamiento: así `vista` conserva
   * dónde estaba el usuario, y apenas el campo vuelve a estar al día —o se
   * cambia a otro campo con el selector— vuelve solo a esa pantalla en vez de
   * quedar varado en "Mi Plan".
   */
  const vistaPorPlan: VistaKey =
    planVencido && !VISTAS_SIN_SUSCRIPCION.includes(vista) ? 'miPlan' : vista;

  /**
   * ¿Administra el campo ACTIVO? Dueño o ADMINISTRADOR (migración 023). Es el
   * rol en el campo activo, así que cambiar de campo en el selector cambia qué
   * se ve.
   */
  const esAdmin = esAdminDelCampo(rolActual);

  /**
   * Quien no administra no entra a Caja, Equipo ni Mi Plan, y se deriva igual
   * que el plan vencido, sin `setVista` en un efecto: un veterinario que
   * estaba en Caja de su propio campo y cambia a uno donde es invitado cae en
   * Inicio, y al volver al suyo vuelve a Caja.
   *
   * La excepción es Mi Plan con el plan VENCIDO: es la pantalla que explica
   * el corte, y la ve todo el mundo (para quien no es el titular ya dice "el
   * plan de este campo venció").
   */
  const vistaEfectiva: VistaKey =
    !esAdmin && !planVencido && (DESTINOS_SOLO_ADMIN as VistaKey[]).includes(vistaPorPlan)
      ? 'inicio'
      : vistaPorPlan;

  if (authLoading || estLoading) {
    return (
      <Cargando que="CabalData" h="100vh" />
    );
  }

  // Antes que cualquier otra cosa: el link de recuperación deja una sesión
  // abierta igual que un login normal. Sin este corte, el usuario aterriza en
  // el dashboard y nunca llega a elegir la contraseña nueva.
  if (recuperandoPassword) {
    return <NuevaPasswordView email={user?.email} cambiarPassword={cambiarPassword} />;
  }

  if (!session) {
    return (
      <LoginView
        signIn={signIn}
        signUp={signUp}
        enviarResetPassword={enviarResetPassword}
      />
    );
  }

  if (establecimientos.length === 0) {
    return (
      <BienvenidaView
        userId={user!.id}
        perfil={perfil}
        actualizarPerfil={actualizarPerfil}
        signOut={cerrarSesion}
        onTerminar={() => void loadEstablecimientos(user!.id)}
        onEntrarConCodigo={(codigo) => entrarConCodigo(user!.id, codigo)}
      />
    );
  }

  const tituloVista = nombreDePantalla(vistaEfectiva);
  const variosCampos = establecimientos.length > 1;

  // Vacío mientras el plan esté al día: no hay nada bloqueado que mostrar.
  const destinosBloqueados = planVencido ? DESTINOS_BLOQUEABLES : [];
  // Se ocultan (no se bloquean): no hay nada que el usuario pueda hacer para abrirlos.
  const destinosOcultos = esAdmin ? [] : DESTINOS_SOLO_ADMIN;

  // Selector de campo en el pie del menú — igual que RodeoControl. Lo usan
  // el sidebar de escritorio y el panel "Secciones" del celular (el que abre
  // "Más"), fijo abajo en los dos. Sólo si hay más de uno: con un solo
  // establecimiento es un desplegable que no despliega nada, y el nombre ya
  // está en el header. Los márgenes negativos cancelan el padding del menú
  // (12px en los dos) para que el pie llegue a los bordes; el fondo apenas
  // más oscuro y la línea de arriba lo separan de la lista sin agregar un
  // color nuevo a la paleta. NO va dentro de SidebarNav: el panel del celular
  // lo reusa y necesita el pie FUERA de lo que scrollea.
  // `alCambiar`: en el celular cierra el panel "Secciones" al elegir otro
  // campo — cambiarlo recarga la pantalla de atrás, y con el panel encima no
  // se ve que el cambio entró.
  const pieSelectorCampo = (alCambiar?: () => void) => (variosCampos ? (
    <div
      style={{
        flexShrink: 0,
        margin: `0 ${-PADDING_NAVBAR}px ${-PADDING_NAVBAR}px`,
        // Más aire arriba que abajo del selector: contra el borde inferior de
        // la ventana el ojo ya tiene un límite, contra la lista de secciones
        // no — sin ese respiro el pie se lee pegado al último ítem.
        padding: `18px ${PADDING_NAVBAR}px 16px`,
        borderTop: '1px solid rgba(255,255,255,0.15)',
        backgroundColor: 'rgba(0,0,0,0.12)',
      }}
    >
      <Text
        size="xs"
        fw={700}
        mb={10}
        px={4}
        style={{ color: NAV_COLOR_INACTIVO, letterSpacing: '0.06em' }}
      >
        {/* "Campo activo" y no "Establecimiento": ése ya es el nombre de una
            sección del menú (Potreros, Caja, Equipo), y dos rótulos iguales
            en la misma columna se leían como la misma cosa. Éste dice lo que
            muestra: en qué campo estás parado. */}
        CAMPO ACTIVO
      </Text>
      <SelectorCampo
        establecimientos={establecimientos}
        rolesPorCampo={rolesPorCampo}
        campoId={campoId}
        onCambiarCampo={(id) => {
          alCambiar?.();
          setCampoId(id);
        }}
      />
    </div>
  ) : null);

  return (
    <AppShell
      header={{ height: ALTO_HEADER }}
      navbar={{
        width: ANCHO_NAVBAR,
        breakpoint: 'sm',
        // Nunca colapsable: en desktop siempre visible, en mobile la
        // navegación vive en el bottom nav.
        collapsed: { mobile: true },
      }}
      footer={{ height: { base: 76, sm: 0 } }}
      padding="md"
    >
      {/* Filo suela abajo del header: lo separa del cuerpo con el mismo
          acento de la rayita de al lado y del filo de las planillas (la suela
          es filo, nunca fondo). 2px, el ancho de la rayita separadora: con 3
          se leía pesada sobre el petróleo oscuro del menú.
          Cabe adentro de los 64px: el logo de 52 sigue entrando. */}
      <AppShell.Header
        bg="petroleo.8"
        style={{
          borderBottom: `2px solid ${NAV_ACENTO}`,
          // Sombra suave debajo del filo: sobre el sidebar no se ve (oscuro
          // sobre oscuro), sobre el lienzo le marca el borde de abajo a la
          // línea. Sin ella el dorado se funde con el gris claro y la línea
          // PARECE más fina sobre el cuerpo que sobre el menú, aunque mide
          // 2px en los dos lados.
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.10)',
        }}
      >
        <Group h="100%" px="md" justify="space-between" wrap="nowrap" gap="sm">
          {/* Desktop: marca | campo actual.
              La marca ocupa exactamente el ancho del sidebar menos el padding
              del header, así la barra separadora cae justo sobre el borde
              derecho del navbar y las dos columnas se leen alineadas.
              Va dibujada como elemento y no como el carácter "|": la posición
              de un glifo dentro de su caja depende de la fuente y no se puede
              clavar al pixel. */}
          <Group wrap="nowrap" visibleFrom="sm" gap={0} style={{ minWidth: 0 }}>
            {/* Marca: logo a 52px (el máximo con aire en los 64 del header) y
                el nombre a 27px, un escalón por encima de los títulos de la
                app. "Cabal" pesado en blanco y "Data" liviano en la suela del
                acento (pedido de Gero, 10/12/2026): la palabra se lee como
                logotipo y no como un texto más del header. */}
            <Group
              wrap="nowrap" gap={10}
              style={{ width: ANCHO_NAVBAR - PADDING_HEADER - ANCHO_BARRA, flexShrink: 0 }}
            >
              <LogoCabalData size={52} sobreOscuro />
              <Text
                component="span"
                c="white"
                style={{ fontSize: 27, lineHeight: 1, letterSpacing: '-0.01em' }}
              >
                <span style={{ fontWeight: 800 }}>Cabal</span>
                <span style={{ fontWeight: 400, color: NAV_ACENTO }}>Data</span>
              </Text>
            </Group>

            <div
              aria-hidden
              style={{
                width: ANCHO_BARRA,
                height: 32,
                flexShrink: 0,
                backgroundColor: NAV_ACENTO,
                borderRadius: 1,
              }}
            />

            {/* En desktop el header dice EN QUÉ campo estás; CAMBIARLO se hace
                en el pie del sidebar (ver AppShell.Navbar). Son dos cosas
                distintas y por eso están en dos lugares: el nombre se lee todo
                el tiempo, el cambio de campo se usa una vez por sesión. Con el
                selector acá arriba, el dato más consultado de la pantalla vivía
                adentro de un control desplegable.
                Blanco al 82%: se lee un escalón por debajo de la marca sin
                bajar del piso de contraste que fija la skill. No usar un
                valor menor. */}
            <Text
              c={NAV_COLOR_INACTIVO}
              size="lg"
              fw={700}
              style={{
                marginLeft: PADDING_HEADER,
                // Sin esto el flex item no encoge y el nombre largo empuja
                // el ícono de cuenta fuera del header en vez de recortarse.
                minWidth: 0,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {nombreCampo}
            </Text>
            {/* El rol, sólo en un campo ajeno: dice con qué mano se está
                adentro (por qué no hay Caja, por ejemplo). En los propios
                sería la misma etiqueta siempre y no informa nada. El color
                va con su palabra, nunca solo. */}
            {rolActual && rolActual !== 'DUENO' && (
              <Badge color={colorRol(rolActual)} variant="white" ml="sm" style={{ flexShrink: 0 }}>
                {LABEL_ROL[rolActual]}
              </Badge>
            )}
          </Group>

          {/* Mobile: el nombre del campo, sólo texto — mismo criterio que el
              header de escritorio (pedido de Gero, 10/12/2026). CAMBIARLO se
              hace en el pie del panel "Secciones" (botón "Más"), igual que en
              el sidebar de escritorio: el dato más leído de la pantalla no
              tiene que vivir adentro de un desplegable. La vista actual ya se
              ve marcada en la barra de abajo. */}
          <Group wrap="nowrap" hiddenFrom="sm" gap="xs" style={{ flex: 1, minWidth: 0 }}>
            <Title
              order={4}
              c="white"
              style={{
                minWidth: 0,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {nombreCampo}
            </Title>
            {rolActual && rolActual !== 'DUENO' && (
              <Badge color={colorRol(rolActual)} variant="white" style={{ flexShrink: 0 }}>
                {LABEL_ROL[rolActual]}
              </Badge>
            )}
          </Group>

          <Group wrap="nowrap" gap={4}>
            {campoId && user && (
              <CampanaNotificaciones
                key={campoId}
                campoId={campoId}
                userId={user.id}
                esAdmin={esAdmin}
                onNavegar={navegar}
              />
            )}

            <Menu shadow="md" width={220} position="bottom-end">
              <Menu.Target>
                {/* Excepción a "ningún ícono de acción va solo", junto con la
                    campana y el cuadrado de ordenar del celular: el círculo de
                    usuario arriba a la derecha es una convención que se
                    reconoce sin texto, y en el header de 360px no entra una
                    palabra al lado. Lo que abre sí dice quién sos. */}
                <ActionIcon variant="subtle" aria-label="Cuenta">
                  <IconUserCircle size={28} color="white" stroke={1.5} />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                {/* Quién sos, antes de las acciones: con dos cuentas (la
                    propia y la del campo de un familiar) el email suelto no
                    alcanzaba para saber con cuál estabas adentro. */}
                <Group gap="sm" p="xs" wrap="nowrap">
                  <AvatarUsuario perfil={perfil} email={user?.email} size={40} />
                  <Stack gap={0} style={{ minWidth: 0 }}>
                    <Text fw={700} size="sm" truncate>
                      {nombreParaMostrar(perfil, user?.email)}
                    </Text>
                    <Text size="xs" c="dimmed" truncate>{user?.email}</Text>
                  </Stack>
                </Group>
                <Menu.Divider />
                <Menu.Item
                  leftSection={<IconUserCog size={18} />}
                  onClick={irAMiCuenta}
                >
                  Mi cuenta
                </Menu.Item>
                <Menu.Item
                  color="red"
                  leftSection={<IconLogout size={18} />}
                  onClick={() => void cerrarSesion()}
                >
                  Cerrar sesión
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </Group>
        </Group>
      </AppShell.Header>

      {/* Columna flex: la lista de secciones scrollea y el pie queda anclado
          abajo. Sin el flex, el pie flota pegado al último ítem y arriba del
          hueco vacío, que se lee como un ítem más de la lista. */}
      {/* Sin borde: el de Mantine es una línea gris clara (gray.3) en el
          último píxel del petróleo, que hacía que el cuerpo pareciera empezar
          un píxel antes y la barra del header quedara corrida respecto del
          corte. El petróleo contra el lienzo ya recorta solo. */}
      <AppShell.Navbar
        p="sm"
        bg="petroleo.9"
        withBorder={false}
        style={{ display: 'flex', flexDirection: 'column' }}
      >
        <ScrollArea style={{ flex: 1 }} offsetScrollbars>
          <SidebarNav
            vista={vistaEfectiva}
            onNavegar={navegar}
            deshabilitadas={destinosBloqueados}
            ocultas={destinosOcultos}
            onContacto={abrirContacto}
          />
        </ScrollArea>

        {pieSelectorCampo()}
      </AppShell.Navbar>

      <AppShell.Footer hiddenFrom="sm" bg="petroleo.9" withBorder={false}>
        <BottomNav
          vista={vistaEfectiva}
          onNavegar={navegar}
          deshabilitadas={destinosBloqueados}
          ocultas={destinosOcultos}
          pie={pieSelectorCampo}
          onContacto={abrirContacto}
        />
      </AppShell.Footer>

      <ModalContacto
        opened={contactoAbierto}
        onClose={cerrarContacto}
        nombreCampo={nombreCampo}
        nombreUsuario={[perfil.nombre, perfil.apellido].filter(Boolean).join(' ')}
      />

      {/* Lienzo apenas gris: sin esto las tarjetas blancas no tienen contra
          qué recortarse y todo se lee como una sola hoja. Afecta a todas las
          vistas a propósito — el contraste tarjeta/fondo tiene que ser igual
          en toda la app. */}
      <AppShell.Main bg={LIENZO}>
        {vistaEfectiva === 'fichaCaballo' && caballoId ? (
          <FichaCaballoView
            caballoId={caballoId}
            campoId={campoId!}
            nombreCampo={nombreCampo}
            esAdmin={esAdmin}
            // El enlace dice a DÓNDE vuelve: la ficha se abre desde Hacienda,
            // Bajas, Agenda y Actividad, y un "Volver a Hacienda Activa" fijo
            // mentía en las otras tres.
            textoVolver={nombreDePantalla(origenFicha)}
            onVolver={() => setVista(origenFicha)}
            onBaja={() => {
              setRefreshKey((k) => k + 1);
              setVista(origenFicha);
            }}
          />
        ) : vistaEfectiva === 'altaCaballo' ? (
          <AltaCaballoView
            campoId={campoId!}
            onVolver={() => setVista('hacienda')}
            onCreado={() => {
              setRefreshKey((k) => k + 1);
              setVista('hacienda');
            }}
          />
        ) : vistaEfectiva === 'inicio' ? (
          campoId ? (
            <InicioView
              key={`${campoId}-${refreshKey}`}
              campoId={campoId}
              nombreUsuario={perfil.nombre}
              esDueno={rolesPorCampo[campoId] === 'DUENO'}
              verPlata={esAdmin}
              onElegirGuia={elegirAccionGuia}
              onNavegar={navegar}
              onNuevoAnimal={() => setVista('altaCaballo')}
              onNuevaTarea={() => { setAbrirFormAlEntrar(true); setVista('agenda'); }}
              onVerFicha={(id) => abrirFicha(id)}
            />
          ) : (
            <Center py="xl"><Text c="dimmed">Seleccioná un campo.</Text></Center>
          )
        ) : vistaEfectiva === 'hacienda' || vistaEfectiva === 'archivados' ? (
          campoId ? (
            /*
              La hacienda y sus Archivados son la MISMA vista con otro recorte,
              como en RodeoControl: se ven, se buscan y se filtran igual, y se
              pasa de una a la otra con el botón del encabezado. La `key` lleva
              el modo para que cambiar de uno al otro arranque sin filtros
              puestos — un filtro de la hacienda activa no tiene por qué seguir
              puesto en el archivo.
            */
            <HaciendaView
              key={`${campoId}-${refreshKey}-${vistaEfectiva}`}
              campoId={campoId!}
              nombreCampo={nombreCampo}
              archivo={vistaEfectiva === 'archivados'}
              onCambiarModo={(archivo) => setVista(archivo ? 'archivados' : 'hacienda')}
              onNuevo={() => setVista('altaCaballo')}
              onVerFicha={(id) => abrirFicha(id, vistaEfectiva)}
              onLlevarAMasivos={llevarAMasivos}
            />
          ) : (
            <Center py="xl"><Text c="dimmed">Seleccioná un campo.</Text></Center>
          )
        ) : vistaEfectiva === 'masivos' ? (
          campoId ? (
            <MasivosView
              key={`${campoId}-${sesionMasivos}`}
              campoId={campoId}
              seleccionInicial={seleccionMasivos}
              onVerFicha={(id) => abrirFicha(id)}
            />
          ) : (
            <Center py="xl"><Text c="dimmed">Seleccioná un campo.</Text></Center>
          )
        ) : vistaEfectiva === 'lotes' ? (
          campoId ? (
            <LotesView
              key={campoId}
              campoId={campoId}
              onVerFicha={(id) => abrirFicha(id)}
              onLlevarAMasivos={llevarAMasivos}
              abrirNuevo={abrirFormAlEntrar}
            />
          ) : (
            <Center py="xl"><Text c="dimmed">Seleccioná un campo.</Text></Center>
          )
        ) : vistaEfectiva === 'potreros' ? (
          campoId ? (
            <PotrerosView
              campoId={campoId}
              rol={rolActual}
              onVerFicha={(id) => abrirFicha(id)}
              abrirNuevo={abrirFormAlEntrar}
            />
          ) : (
            <Center py="xl"><Text c="dimmed">Seleccioná un campo.</Text></Center>
          )
        ) : vistaEfectiva === 'caja' ? (
          campoId ? (
            <CajaView campoId={campoId} nombreCampo={nombreCampo} />
          ) : (
            <Center py="xl"><Text c="dimmed">Seleccioná un campo.</Text></Center>
          )
        ) : vistaEfectiva === 'equipo' ? (
          campoId ? (
            <EquipoView key={campoId} campoId={campoId} nombreCampo={nombreCampo} />
          ) : (
            <Center py="xl"><Text c="dimmed">Seleccioná un campo.</Text></Center>
          )
        ) : vistaEfectiva === 'agenda' ? (
          campoId ? (
            <AgendaView
              campoId={campoId}
              abrirNuevaTarea={abrirFormAlEntrar}
              onVerFicha={(id) => abrirFicha(id, 'agenda')}
            />
          ) : (
            <Center py="xl"><Text c="dimmed">Seleccioná un campo.</Text></Center>
          )
        ) : vistaEfectiva === 'misEstablecimientos' ? (
          // No depende de campoId: administra los campos, no lo que hay
          // adentro de uno. Si se borra el último, la recarga deja la lista
          // vacía y App vuelve solo a BienvenidaView.
          <MisEstablecimientosView
            userId={user!.id}
            establecimientos={establecimientos}
            rolesPorCampo={rolesPorCampo}
            onCambios={() => loadEstablecimientos(user!.id)}
            onEntrarConCodigo={(codigo) => entrarConCodigo(user!.id, codigo)}
          />
        ) : vistaEfectiva === 'miPlan' ? (
          campoId ? (
            <MiPlanView
              suscripcion={suscripcion}
              planes={planes}
              userId={user!.id}
              campoId={campoId}
              nombreCampo={nombreCampo}
              tieneOtrosCampos={establecimientos.length > 1}
            />
          ) : (
            <Center py="xl"><Text c="dimmed">Seleccioná un campo.</Text></Center>
          )
        ) : vistaEfectiva === 'miCuenta' ? (
          // No depende de campoId: son los datos de la persona, no del campo.
          <MiCuentaView
            email={user!.email!}
            perfil={perfil}
            actualizarPerfil={actualizarPerfil}
            cambiarEmail={cambiarEmail}
            enviarResetPassword={enviarResetPassword}
          />
        ) : vistaEfectiva === 'actividad' ? (
          campoId ? (
            <ActividadView
              campoId={campoId}
              nombreCampo={nombreCampo}
              verPlata={esAdmin}
              // La ficha recuerda desde dónde se entró: el "volver" tiene que
              // devolver al registro, no a Hacienda.
              onVerFicha={(id) => abrirFicha(id, 'actividad')}
            />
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
