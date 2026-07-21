import { useState } from 'react';
import { supabase } from '../supabase';
import type { Establecimiento, RolCampo } from '../types';

// Estado global del campo activo y el rol del usuario en cada campo.
export function useEstablecimientos() {
  const [establecimientos, setEstablecimientos] = useState<Establecimiento[]>([]);
  const [rolesPorCampo, setRolesPorCampo] = useState<Record<string, RolCampo>>({});
  const [campoId, setCampoId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const rolActual: RolCampo | null =
    campoId != null ? (rolesPorCampo[campoId] ?? null) : null;

  const loadEstablecimientos = async (userId: string): Promise<void> => {
    setLoading(true);

    const [{ data: propios }, { data: membresias }] = await Promise.all([
      supabase
        .from('establecimientos')
        .select('*')
        .eq('user_id', userId),
      supabase
        .from('campo_miembros')
        .select('rol, establecimientos(*)')
        .eq('user_id', userId),
    ]);

    const lista: Establecimiento[] = [
      ...(propios ?? []),
      ...((membresias ?? []).map((m) => m.establecimientos as unknown as Establecimiento)),
    ];

    const mapa: Record<string, RolCampo> = {};
    for (const e of propios ?? []) mapa[e.id] = 'DUENO';
    for (const m of membresias ?? []) {
      const est = m.establecimientos as unknown as Establecimiento;
      if (est?.id) mapa[est.id] = m.rol as RolCampo;
    }

    setEstablecimientos(lista);
    setRolesPorCampo(mapa);
    if (lista.length === 1) setCampoId(lista[0].id);
    setLoading(false);
  };

  return {
    establecimientos,
    rolesPorCampo,
    rolActual,
    campoId,
    setCampoId,
    loadEstablecimientos,
    loading,
  };
}
