import { useCallback, useState } from 'react';

/**
 * Animales marcados como favoritos, para fijarlos arriba de la lista.
 *
 * VIVE EN EL NAVEGADOR, no en la base: marcar un favorito es una preferencia
 * de quien mira la pantalla, no un dato del animal, y agregarle una columna a
 * `caballos` requiere una migración (tarea de Gero). La consecuencia hay que
 * saberla: **es por dispositivo**. Si el mismo usuario entra desde la compu y
 * desde el celular, cada uno tiene sus favoritos.
 *
 * Mismo criterio que el estado de leído de las notificaciones. El día que haya
 * columna en la base, cambia sólo este hook.
 *
 * La clave lleva el campo: los favoritos de un establecimiento no tienen por
 * qué aparecer marcados en otro.
 */

const claveDe = (campoId: string) => `equdata:favoritos:${campoId}`;

function leer(clave: string): string[] {
  try {
    const crudo = localStorage.getItem(clave);
    const datos = crudo ? JSON.parse(crudo) : [];
    // Se valida la forma: una clave tocada a mano o de una versión vieja no
    // puede romper la lista entera de hacienda.
    return Array.isArray(datos) ? datos.filter((v) => typeof v === 'string') : [];
  } catch {
    // localStorage bloqueado o JSON corrupto: se degrada a "sin favoritos",
    // que es el lado inofensivo (la lista se ve completa, sin nada fijado).
    return [];
  }
}

export function useFavoritos(campoId: string) {
  // El campo se guarda JUNTO con la lista para poder releer al cambiar de
  // establecimiento sin un efecto. Con `useEffect` + `setState` el primer
  // render mostraría los favoritos del campo anterior y recién el segundo los
  // correctos — además de que ese patrón dispara un error de lint por
  // renders en cascada. Ajustar el estado durante el render es el camino que
  // recomienda React para "reaccionar a un prop que cambió".
  const [estado, setEstado] = useState(() => ({
    campoId,
    ids: leer(claveDe(campoId)),
  }));

  if (estado.campoId !== campoId) {
    setEstado({ campoId, ids: leer(claveDe(campoId)) });
  }

  const favoritos = estado.campoId === campoId ? estado.ids : [];

  const alternar = useCallback((caballoId: string) => {
    setEstado((previo) => {
      const siguientes = previo.ids.includes(caballoId)
        ? previo.ids.filter((id) => id !== caballoId)
        : [...previo.ids, caballoId];
      try {
        localStorage.setItem(claveDe(campoId), JSON.stringify(siguientes));
      } catch {
        // Sin localStorage el favorito vale para esta sesión y se pierde al
        // recargar. Molesto, pero no rompe nada.
      }
      return { campoId, ids: siguientes };
    });
  }, [campoId]);

  const esFavorito = useCallback(
    (caballoId: string) => favoritos.includes(caballoId),
    [favoritos],
  );

  return { favoritos, esFavorito, alternar };
}
