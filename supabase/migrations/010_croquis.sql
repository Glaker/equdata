-- CabalData — Migración 010: croquis (reseña gráfica) del caballo
--
-- Dos piezas:
--   1. La columna `caballos.croquis`, donde viven los TRAZOS del dibujo.
--   2. El bucket de Storage `croquis`, para la foto OPCIONAL sobre la que se
--      dibuja. Es el primer bucket del proyecto: hasta hoy la app no subía
--      ningún archivo.
--
-- POR QUÉ LOS TRAZOS VAN COMO DATOS Y NO COMO IMAGEN APLASTADA: un croquis se
-- corrige. Guardado como PNG con las marcas quemadas encima, cambiar una marca
-- obliga a rehacerlo entero. Es el mismo criterio que `potreros.geometria`,
-- que guarda GeoJSON y no una captura del mapa.

-- ---------------------------------------------------------------------------
-- 1. Los trazos
-- ---------------------------------------------------------------------------

ALTER TABLE caballos
  ADD COLUMN IF NOT EXISTS croquis JSONB;

-- El CHECK mira sólo lo grueso —que sea un objeto con la forma esperada—, no
-- cada punto: validar el array entero en cada UPDATE es caro y no protege de
-- nada que importe. La validación fina vive en `esCroquisValido()` de
-- src/croquis.ts, que corre SIEMPRE antes de dibujar justamente porque esto
-- deja pasar cosas.
ALTER TABLE caballos
  DROP CONSTRAINT IF EXISTS caballos_croquis_forma;

ALTER TABLE caballos
  ADD CONSTRAINT caballos_croquis_forma CHECK (
    croquis IS NULL OR (
      jsonb_typeof(croquis) = 'object'
      AND croquis ? 'version'
      AND jsonb_typeof(croquis -> 'trazos') = 'array'
    )
  );

COMMENT ON COLUMN caballos.croquis IS
  'Reseña gráfica: { version, fotoUrl, trazos[] }. Los puntos van NORMALIZADOS '
  '0..1 sobre el ancho y el alto — en píxeles, un croquis dibujado en un '
  'celular se ve corrido en una computadora. Ver src/croquis.ts.';

-- Los privilegios de tabla ya otorgados a `authenticated` alcanzan a las
-- columnas nuevas (un GRANT de tabla no es por columna), así que la app puede
-- escribirla sin un grant extra. Se deja dicho para no salir a buscarlo: la
-- regla del proyecto es que todo lo NUEVO otorgue permisos explícitos, y una
-- columna no es una tabla nueva.

-- ---------------------------------------------------------------------------
-- 2. La foto opcional — primer bucket de Storage del proyecto
-- ---------------------------------------------------------------------------

-- PRIVADO a propósito (`public = false`). Un bucket público sirve los archivos
-- a cualquiera que tenga la URL, sin sesión y sin RLS: la foto de un animal
-- deja de estar detrás del login y las URLs son adivinables si alguien conoce
-- un id. Con el bucket privado, la app pide URLs firmadas y de corta vida.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'croquis',
  'croquis',
  false,
  5242880,  -- 5 MB: una foto de celular entra de sobra y frena la subida de un video por error
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- CONVENCIÓN DE RUTA, y de esto depende TODA la seguridad de abajo:
--
--     {establecimiento_id}/{caballo_id}.{ext}
--
-- La primera carpeta es el id del campo, y las policies lo leen de ahí con
-- `storage.foldername(name)`. Si alguien sube con otra estructura, el archivo
-- queda fuera del alcance de estas reglas — por eso la app arma la ruta en un
-- solo lugar (rutaFotoCroquis() en src/croquis.ts) y no concatenando
-- strings en cada componente.

DROP POLICY IF EXISTS "croquis: ver los del campo" ON storage.objects;
CREATE POLICY "croquis: ver los del campo"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'croquis'
    AND tiene_acceso_a_campo(((storage.foldername(name))[1])::uuid)
  );

DROP POLICY IF EXISTS "croquis: subir a los del campo" ON storage.objects;
CREATE POLICY "croquis: subir a los del campo"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'croquis'
    AND tiene_acceso_a_campo(((storage.foldername(name))[1])::uuid)
  );

-- UPDATE además de INSERT: subir de nuevo la foto del mismo caballo pisa el
-- archivo existente (upsert), y eso es un UPDATE, no un INSERT. Sin esta
-- policy, reemplazar una foto mal sacada fallaba con un error de permisos que
-- no explicaba nada.
DROP POLICY IF EXISTS "croquis: reemplazar los del campo" ON storage.objects;
CREATE POLICY "croquis: reemplazar los del campo"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'croquis'
    AND tiene_acceso_a_campo(((storage.foldername(name))[1])::uuid)
  );

DROP POLICY IF EXISTS "croquis: borrar los del campo" ON storage.objects;
CREATE POLICY "croquis: borrar los del campo"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'croquis'
    AND tiene_acceso_a_campo(((storage.foldername(name))[1])::uuid)
  );

-- `anon` no recibe NADA, igual que en el resto del schema (migración 008):
-- ninguna pantalla anterior al login muestra fotos.
