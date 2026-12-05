import { IconBriefcase, IconBuilding, IconHorse, IconStethoscope, type Icon } from '@tabler/icons-react';
import type { RolCampo } from './types';

/**
 * El ícono de cada rol, igual que RodeoControl: el edificio para el campo
 * propio y uno por rol en los ajenos. Lo usa el selector de campo (filas y
 * disparador). Acompaña al texto del rol, nunca lo reemplaza.
 *
 * Fuera de `types.ts` a propósito: los scripts de `scripts/verificar-*`
 * importan ese archivo con Node pelado, y los íconos arrastran React.
 */
export const ICONO_ROL: Record<RolCampo, Icon> = {
  DUENO: IconBuilding,
  ADMINISTRADOR: IconBriefcase,
  VETERINARIO: IconStethoscope,
  PEON: IconHorse,
};
