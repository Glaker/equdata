import { mensajeDeError } from '../errores';
import { useCallback, useState } from 'react';
import { supabase } from '../supabase';
import { extensionDe, rutaFotoCroquis } from '../croquis';
import type { Croquis } from '../croquis';

/** Nombre del bucket. Lo crea la migración 010. */
const BUCKET = 'croquis';

/**
 * Cuánto vive la URL firmada de la foto, en segundos.
 *
 * El bucket es PRIVADO, así que la foto no se sirve por una URL pública: hay
 * que pedir una firmada cada vez. Una hora alcanza de sobra para mirar y
 * dibujar una ficha, y si el link se filtra deja de servir solo.
 */
const VIDA_URL = 3600;

/**
 * Guardado del croquis y subida de la foto de fondo.
 *
 * Aparte de `useCaballos` porque toca dos cosas que el resto de la app no
 * toca: la columna `croquis` y —único caso en todo el proyecto— Supabase
 * Storage.
 */
export function useCroquis() {
  const [guardando, setGuardando] = useState(false);
  const [subiendo, setSubiendo] = useState(false);

  /** Persiste los trazos. Devuelve el mensaje de error, o null si salió bien. */
  const guardar = useCallback(async (
    caballoId: string,
    croquis: Croquis,
  ): Promise<string | null> => {
    setGuardando(true);
    const { error } = await supabase
      .from('caballos')
      .update({ croquis })
      .eq('id', caballoId);
    setGuardando(false);
    return error ? mensajeDeError(error) : null;
  }, []);

  /**
   * Sube la foto y devuelve su RUTA dentro del bucket (no una URL).
   *
   * Se guarda la ruta y no la URL firmada porque la firma vence: una URL
   * guardada en la base deja de funcionar en una hora y la foto desaparece sin
   * que nadie haya borrado nada.
   */
  const subirFoto = useCallback(async (
    campoId: string,
    caballoId: string,
    archivo: File,
  ): Promise<{ ruta: string } | { error: string }> => {
    const extension = extensionDe(archivo.type);
    if (!extension) {
      return { error: 'La foto tiene que ser PNG, JPG o WEBP.' };
    }

    const ruta = rutaFotoCroquis(campoId, caballoId, extension);
    setSubiendo(true);
    const { error } = await supabase.storage
      .from(BUCKET)
      // upsert: volver a sacar la foto pisa la anterior en vez de dejar
      // archivos huérfanos acumulándose en el bucket.
      .upload(ruta, archivo, { upsert: true, contentType: archivo.type });
    setSubiendo(false);

    if (error) {
      // El caso más probable durante el primer tiempo: la migración 010
      // todavía no se aplicó y el bucket no existe. El mensaje crudo de
      // Supabase ("Bucket not found") no le dice nada a un veterinario.
      const falta = /bucket/i.test(error.message) && /not found|does not exist/i.test(error.message);
      return {
        error: falta
          ? 'Todavía no está habilitado el guardado de fotos. Avisale a soporte.'
          : mensajeDeError(error),
      };
    }
    return { ruta };
  }, []);

  /** URL temporal para mostrar la foto. null si la ruta ya no existe. */
  const urlDeFoto = useCallback(async (ruta: string): Promise<string | null> => {
    const { data, error } = await supabase.storage
      .from(BUCKET)
      .createSignedUrl(ruta, VIDA_URL);
    return error ? null : (data?.signedUrl ?? null);
  }, []);

  const borrarFoto = useCallback(async (ruta: string): Promise<void> => {
    // Best-effort, igual que la cascada de bajas: si el archivo no se pudo
    // borrar, el croquis igual tiene que poder volver a la plantilla. Un
    // huérfano en el bucket es mucho menos grave que una ficha trabada.
    await supabase.storage.from(BUCKET).remove([ruta]);
  }, []);

  return { guardar, subirFoto, urlDeFoto, borrarFoto, guardando, subiendo };
}
