import { useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../supabase';
import { PERFIL_VACIO } from '../types';
import type { PerfilUsuario } from '../types';

/**
 * Marca que Supabase deja en la URL al volver del link de recuperación de
 * contraseña. Se mira a mano además de escuchar el evento `PASSWORD_RECOVERY`
 * porque el cliente procesa la URL al construirse —antes de que este hook
 * llegue a suscribirse—, así que el evento puede pasar sin que nadie lo oiga.
 */
const MARCA_RECUPERACION = 'type=recovery';

/**
 * Quien cerró sesión en este aparato vuelve al login y no a la landing: el
 * salto de `index.html` lee esta marca. Se borra al ingresar.
 */
const MARCA_CERRO_SESION = 'cd_cerro_sesion';

/** A dónde vuelve el usuario desde un mail de Supabase. */
const urlDeRetorno = () => window.location.origin;

/**
 * Perfil a partir de `user_metadata`, que es un JSON libre: cualquier clave
 * puede no estar o venir con otro tipo. Todo lo que no sea un texto con algo
 * adentro se toma como "no cargado" en vez de confiar en lo que haya.
 */
function leerPerfil(user: User | null): PerfilUsuario {
  if (!user) return PERFIL_VACIO;
  const meta = user.user_metadata ?? {};
  const texto = (valor: unknown): string | null =>
    typeof valor === 'string' && valor.trim() !== '' ? valor.trim() : null;

  return {
    nombre: texto(meta.nombre),
    apellido: texto(meta.apellido),
    telefono: texto(meta.telefono),
  };
}

export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [recuperandoPassword, setRecuperandoPassword] = useState(
    () => window.location.hash.includes(MARCA_RECUPERACION),
  );

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      // El link del mail deja una sesión abierta igual que un login normal: sin
      // este evento el usuario aterriza en el dashboard y nunca llega a elegir
      // la contraseña nueva.
      if (event === 'PASSWORD_RECOVERY') setRecuperandoPassword(true);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (!error) localStorage.removeItem(MARCA_CERRO_SESION);
    return { error };
  };

  const signUp = async (email: string, password: string) => {
    // Con `emailRedirectTo`, el link de "confirmá tu cuenta" vuelve a donde
    // se creó la cuenta (igual que el de recuperar la contraseña). Sin él cae
    // en la Site URL del dashboard: desde localhost, el mail mandaba a
    // producción.
    const { error } = await supabase.auth.signUp({
      email, password, options: { emailRedirectTo: urlDeRetorno() },
    });
    return { error };
  };

  const signOut = async () => {
    localStorage.setItem(MARCA_CERRO_SESION, '1');
    await supabase.auth.signOut();
  };

  /**
   * Guarda nombre, apellido y teléfono en `user_metadata`. No toca ninguna
   * tabla: no hace falta migración ni política RLS, y sólo el dueño de la
   * sesión puede escribir la suya.
   *
   * `updateUser` dispara `USER_UPDATED`, que el listener de arriba ya escucha,
   * así que el nombre del header se actualiza solo — no hay que recargar nada.
   */
  const actualizarPerfil = async (perfil: PerfilUsuario) => {
    const { error } = await supabase.auth.updateUser({ data: { ...perfil } });
    return { error };
  };

  /**
   * Pide el cambio de email. OJO: no cambia nada todavía — Supabase manda un
   * mail de confirmación y hasta que el usuario no lo abre sigue entrando con
   * el email viejo. Quien llame a esto tiene que decírselo en pantalla.
   */
  const cambiarEmail = async (email: string) => {
    const { error } = await supabase.auth.updateUser(
      { email },
      { emailRedirectTo: urlDeRetorno() },
    );
    return { error };
  };

  /**
   * Manda el mail con el link para elegir una contraseña nueva.
   *
   * Sirve para los dos casos: el que está adentro y quiere cambiarla, y el que
   * no puede entrar porque se la olvidó.
   *
   * Las *Redirect URLs* del proyecto de Supabase tienen que incluir este
   * origen; si no, el link del mail rebota y el usuario queda a pie.
   */
  const enviarResetPassword = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: urlDeRetorno(),
    });
    return { error };
  };

  /** Escribe la contraseña nueva. Requiere la sesión que dejó el link. */
  const cambiarPassword = async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password });
    if (!error) {
      setRecuperandoPassword(false);
      // La marca vive en la URL: sin limpiarla, recargar la página vuelve a
      // pedir una contraseña nueva que el usuario ya eligió.
      window.history.replaceState(null, '', window.location.pathname);
    }
    return { error };
  };

  const user: User | null = session?.user ?? null;

  return {
    session, user, loading,
    perfil: leerPerfil(user),
    recuperandoPassword,
    signIn, signUp, signOut,
    actualizarPerfil, cambiarEmail, enviarResetPassword, cambiarPassword,
  };
}
