import { useState } from 'react';
import type { Establecimiento, RolCampo } from '../types';

// Estado global del campo activo y el rol del usuario en cada campo.
// TODO: implementar en la próxima sesión (fetch de establecimientos
// propios + membresías, y derivar rolActual del campo seleccionado).
export function useEstablecimientos() {
  const [establecimientos] = useState<Establecimiento[]>([]);
  const [rolesPorCampo] = useState<Record<string, RolCampo>>({});
  const [campoId, setCampoId] = useState<string | null>(null);

  const rolActual: RolCampo | null =
    campoId != null ? (rolesPorCampo[campoId] ?? null) : null;

  const loadEstablecimientos = async (): Promise<void> => {
    // TODO: query a establecimientos (dueño) + campo_miembros (invitado)
  };

  return {
    establecimientos,
    rolesPorCampo,
    rolActual,
    campoId,
    setCampoId,
    loadEstablecimientos,
  };
}
