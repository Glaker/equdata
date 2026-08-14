import { Avatar } from '@mantine/core';
import { inicialesDe } from '../formato';
import type { PerfilUsuario } from '../types';

interface Props {
  perfil: PerfilUsuario;
  email: string | null | undefined;
  /** Diámetro en píxeles. 36 en el header, 88 en la tarjeta de Mi cuenta. */
  size?: number;
}

/**
 * Iniciales del usuario sobre marino.
 *
 * PLACEHOLDER de la foto de perfil: subirla necesita un bucket de Supabase
 * Storage, que todavía no existe. Cuando exista, la foto se agrega **sólo
 * acá** —un `src` cuando haya URL, las iniciales como respaldo— y el header y
 * Mi cuenta se enteran solos.
 */
function AvatarUsuario({ perfil, email, size = 36 }: Props) {
  return (
    <Avatar
      size={size}
      radius="xl"
      color="white"
      variant="filled"
      // El fondo marino se pone a mano porque el color del theme se aplicaría
      // también al texto y las iniciales quedarían marino sobre marino.
      styles={{
        placeholder: {
          backgroundColor: 'var(--mantine-color-marino-6)',
          color: 'white',
          fontWeight: 700,
          fontSize: Math.round(size * 0.4),
        },
      }}
      aria-hidden
    >
      {inicialesDe(perfil, email)}
    </Avatar>
  );
}

export default AvatarUsuario;
