import type { CSSProperties } from 'react';
import { NavLink, Stack, Text } from '@mantine/core';
import { IconLock, IconMail } from '@tabler/icons-react';
import {
  DESTINOS,
  NAV_ACENTO,
  NAV_COLOR_ACTIVO,
  NAV_COLOR_INACTIVO,
  NAV_FONDO_ACTIVO,
  NAV_FONDO_HOVER,
  SECCIONES,
  destinoActivo,
} from '../navegacion';
import type { Vista, VistaKey } from '../navegacion';
import classes from './nav.module.css';

interface Props {
  vista: VistaKey;
  onNavegar: (v: Vista) => void;
  /**
   * Destinos que no se pueden abrir (hoy: plan vencido). Se DESHABILITAN en vez
   * de ocultarse, al revés del criterio general de la skill de diseño (1.3).
   *
   * El motivo de aquella regla es que un botón gris sin explicación genera la
   * pregunta "¿por qué no anda?" en un usuario que no la va a googlear. Acá esa
   * pregunta ya está contestada a pantalla completa: al vencerse el plan, la app
   * lleva sola a "Mi Plan", que dice qué pasó y cómo se arregla. Ocultar los
   * destinos, en cambio, haría parecer que la app perdió las secciones y los
   * datos con ellas — que es la lectura que hay que evitar.
   */
  deshabilitadas?: Vista[];
  /**
   * Destinos que NO se dibujan: los `soloAdmin` para el peón y el
   * veterinario. Se ocultan y no se deshabilitan porque a diferencia del plan
   * vencido no hay nada que el usuario pueda hacer para abrirlos. Una sección
   * que queda sin ningún ítem se va entera, con su título.
   */
  ocultas?: Vista[];
  /**
   * Abre el contacto con soporte (sección SOPORTE, al final). No es una vista:
   * es una ventana, así que no pasa por `navegacion.ts` ni tiene dirección.
   * Sin esto la sección no se dibuja.
   */
  onContacto?: () => void;
}

interface ItemNavProps {
  label: string;
  icono: (typeof DESTINOS)[number][1]['icono'];
  activo: boolean;
  bloqueado?: boolean;
  onClick: () => void;
}

/** Un renglón del menú. Lo usan los destinos y el Contacto de soporte. */
function ItemNav({ label, icono: Icono, activo, bloqueado = false, onClick }: ItemNavProps) {
  return (
    <NavLink
      label={label}
      leftSection={<Icono size={22} stroke={activo ? 2 : 1.6} />}
      active={activo}
      disabled={bloqueado}
      // El candado es lo que dice "esto está cerrado". La señal NO
      // puede ser la opacidad que Mantine le pone al `disabled`:
      // sobre el petróleo tira el contraste por debajo del piso de
      // 4.5:1, justo en el ítem que hay que poder leer para
      // entender qué pasó. Por eso más abajo se le devuelve
      // `opacity: 1` y el color inactivo de siempre.
      rightSection={bloqueado ? <IconLock size={18} stroke={1.6} /> : undefined}
      onClick={onClick}
      className={classes.item}
      styles={{
        root: {
          minHeight: 52,
          color: activo ? NAV_COLOR_ACTIVO : NAV_COLOR_INACTIVO,
          backgroundColor: activo ? NAV_FONDO_ACTIVO : undefined,
          // Ver el comentario del candado: se le gana al `opacity`
          // del estado disabled de Mantine para no bajar del piso
          // de contraste. El bloqueo se comunica con el ícono.
          opacity: 1,
          borderRadius: 8,
          borderLeft: `3px solid ${activo ? NAV_ACENTO : 'transparent'}`,
          // Pisa explícitamente el hover de Mantine (ver
          // nav.module.css): sin esto queda un overlay claro con
          // texto blanco encima, ilegible. El ítem activo conserva
          // su fondo al pasar el mouse porque el backgroundColor
          // inline de arriba le gana al del CSS module.
          '--nav-fondo-hover': NAV_FONDO_HOVER,
          '--nav-acento': NAV_ACENTO,
          // --nl-hover es la variable propia del NavLink de
          // Mantine para el hover del ítem activo.
          '--nl-hover': NAV_FONDO_ACTIVO,
        } as CSSProperties,
        section: { color: 'inherit' },
        label: {
          color: 'inherit',
          fontSize: 'var(--mantine-font-size-md)',
          fontWeight: activo ? 700 : 500,
        },
      }}
    />
  );
}

/** Título de una sección del menú, en versalitas. */
function TituloSeccion({ children }: { children: string }) {
  return (
    <Text
      size="xs" fw={700} px="xs"
      style={{ color: NAV_COLOR_INACTIVO, letterSpacing: '0.06em' }}
    >
      {children}
    </Text>
  );
}

/**
 * Navegación principal de desktop: siempre visible, nunca colapsable.
 * En mobile se reusa tal cual dentro del panel "Más" del BottomNav — no
 * duplicar esta lista en ningún otro componente.
 */
function SidebarNav({
  vista, onNavegar, deshabilitadas = [], ocultas = [], onContacto,
}: Props) {
  const visibles = DESTINOS.filter(([clave]) => !ocultas.includes(clave));
  return (
    <Stack gap="md">
      {SECCIONES.filter((seccion) => visibles.some(([, v]) => v.seccion === seccion)).map((seccion) => (
        <Stack key={seccion} gap={4}>
          <TituloSeccion>{seccion}</TituloSeccion>
          {visibles
            .filter(([, v]) => v.seccion === seccion)
            .map(([clave, v]) => {
              const activo = destinoActivo(vista) === clave;
              const bloqueado = deshabilitadas.includes(clave);
              return (
                <ItemNav
                  key={clave}
                  label={v.label}
                  icono={v.icono}
                  activo={activo}
                  bloqueado={bloqueado}
                  onClick={() => onNavegar(clave)}
                />
              );
            })}
        </Stack>
      ))}

      {/* Al final, como en RodeoControl: se busca cuando algo no anda, no
          todos los días. Nunca se bloquea ni se oculta — con el plan vencido
          o siendo peón, escribir a soporte es justamente lo que hace falta. */}
      {onContacto && (
        <Stack gap={4}>
          <TituloSeccion>SOPORTE</TituloSeccion>
          <ItemNav label="Contacto" icono={IconMail} activo={false} onClick={onContacto} />
        </Stack>
      )}
    </Stack>
  );
}

export default SidebarNav;
