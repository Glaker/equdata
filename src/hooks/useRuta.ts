import { useCallback, useEffect, useState } from 'react';
import type { VistaKey } from '../navegacion';
import { INICIO, leerRuta, rutaDe } from '../rutas';
import type { Ruta } from '../rutas';

/**
 * Qué pantalla está abierta, sincronizada con la barra de direcciones.
 *
 * - Al entrar, la pantalla sale de la dirección: un F5 en `/potreros` vuelve a
 *   Potreros, no a Inicio.
 * - Navegar escribe una entrada NUEVA en el historial, así el botón de atrás
 *   (y el gesto de atrás del celular) vuelve a la pantalla anterior.
 * - Una dirección que no es de la app (`/`, `/?ingresar`) se REEMPLAZA por la
 *   de Inicio en vez de apilarse: si no, atrás volvería a `/?ingresar`.
 *
 * `activa` es si ya se está adentro de la app. Mientras se ve el login, la
 * bienvenida o la contraseña nueva, la dirección no se toca: `?registro` la lee
 * LoginView y el hash del link de recuperación lo lee useAuth.
 */
export function useRuta(activa: boolean) {
  const [ruta, setRuta] = useState<Ruta>(
    () => leerRuta(window.location.pathname) ?? INICIO,
  );

  // Atrás / adelante del navegador: la pantalla sigue a la dirección.
  useEffect(() => {
    const alMoverse = () => setRuta(leerRuta(window.location.pathname) ?? INICIO);
    window.addEventListener('popstate', alMoverse);
    return () => window.removeEventListener('popstate', alMoverse);
  }, []);

  // La dirección sigue a la pantalla.
  useEffect(() => {
    if (!activa) return;
    const destino = rutaDe(ruta);
    const { pathname, search } = window.location;
    if (pathname === destino && !search) return;
    if (leerRuta(pathname)) {
      window.history.pushState(null, '', destino);
    } else {
      window.history.replaceState(null, '', destino);
    }
  }, [activa, ruta]);

  const ir = useCallback((vista: VistaKey, caballoId: string | null = null) => {
    setRuta({ vista, caballoId });
  }, []);

  /**
   * Al cerrar sesión: la dirección vuelve a la raíz y la pantalla a Inicio.
   * Si no, el login queda diciendo `/caja` —la última sección abierta— y quien
   * entra después (otra persona en el mismo aparato) arranca parado ahí. Se
   * REEMPLAZA y no se apila: atrás desde el login no tiene que volver a una
   * pantalla de la sesión que se cerró. Un F5 en `/` sigue en el login por la
   * marca `cd_cerro_sesion` de useAuth, no salta a la landing.
   *
   * Va DESPUÉS del signOut: con la sesión todavía abierta, el efecto de arriba
   * escribiría `/panel` encima.
   */
  const salir = useCallback(() => {
    setRuta(INICIO);
    window.history.replaceState(null, '', '/');
  }, []);

  return { vista: ruta.vista, caballoId: ruta.caballoId, ir, salir };
}
