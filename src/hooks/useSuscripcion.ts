import { useState } from 'react';
import type { Suscripcion } from '../types';

// TODO: implementar en la próxima sesión. La suscripción consultada es
// la del DUEÑO del campo activo (ownerUserId), no la del usuario logueado:
// veterinarios y cuidadores acceden bajo la suscripción del dueño.
export function useSuscripcion() {
  const [datosSuscripcion] = useState<Suscripcion | null>(null);

  const estaVencido: boolean =
    datosSuscripcion?.fecha_vencimiento != null &&
    new Date(datosSuscripcion.fecha_vencimiento) < new Date();

  const fetchSuscripcion = async (ownerUserId: string): Promise<void> => {
    // TODO: select de suscripciones por user_id del dueño
    void ownerUserId;
  };

  return { datosSuscripcion, estaVencido, fetchSuscripcion };
}
