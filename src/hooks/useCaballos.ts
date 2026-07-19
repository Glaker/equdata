import { useState } from 'react';
import type { Caballo } from '../types';

// TODO: implementar en la próxima sesión. Recordar: la lista incluye
// todos los estados; para vistas de hacienda activa filtrar con
// esCaballoActivo() de types.ts, nunca a mano.
export function useCaballos() {
  const [caballos] = useState<Caballo[]>([]);
  const [loading] = useState(false);

  const fetchCaballos = async (establecimientoId: string): Promise<void> => {
    // TODO: select con joins padre/madre, filtrado por establecimientoId
    void establecimientoId;
  };

  return { caballos, loading, fetchCaballos };
}
