-- 022 — Catálogo de planes + el cupo de animales pasa a ser TOTAL de la cuenta
--
-- 1. Se cargan los tres planes vendibles (decisión de Gero, 05/12/2026).
--    PRUEBA sigue afuera del catálogo: no se vende y sus límites los pone el
--    trigger de alta (20 animales, 1 campo, 30 días).
--
-- 2. `limite_caballos` deja de ser POR ESTABLECIMIENTO y pasa a contar el TOTAL
--    de animales activos de todos los campos del dueño (revierte la decisión del
--    13/08/2026). Los planes se definieron por tamaño de hacienda —hasta 50,
--    hasta 100, hasta 300—, y con la regla anterior un Pro de 3 campos admitía
--    300 animales por el precio de 100.
--
--    El conteo va en una función SECURITY DEFINER y no en el cliente: un
--    veterinario invitado a UNO de los campos del dueño no ve los otros por RLS,
--    así que contando desde el navegador le daría un total más bajo que el real
--    y lo dejaría cargar por encima del cupo.
--
-- Las suscripciones existentes NO se tocan (pedido explícito de Gero): conservan
-- sus límites aunque no coincidan con ningún plan del catálogo.

-- ---------------------------------------------------------------------------
-- 1. Catálogo
-- ---------------------------------------------------------------------------
-- `nombre` es la clave que se guarda en `suscripciones.plan_nombre`; `titulo` es
-- lo que se lee en pantalla. Precio entero en pesos, por mes.
INSERT INTO public.planes
  (nombre, titulo, precio_mensual, limite_caballos, limite_establecimientos, color, orden)
VALUES
  ('BASICO',      'Básico',       60000,  50, 1, 'petroleo', 1),
  ('PRO',         'Pro',          80000, 100, 3, 'petroleo', 2),
  ('PROFESIONAL', 'Profesional', 150000, 300, 7, 'petroleo', 3)
ON CONFLICT (nombre) DO UPDATE SET
  titulo                  = EXCLUDED.titulo,
  precio_mensual          = EXCLUDED.precio_mensual,
  limite_caballos         = EXCLUDED.limite_caballos,
  limite_establecimientos = EXCLUDED.limite_establecimientos,
  color                   = EXCLUDED.color,
  orden                   = EXCLUDED.orden;

-- ---------------------------------------------------------------------------
-- 2. Cupo de animales del DUEÑO de un campo
-- ---------------------------------------------------------------------------
-- Devuelve el límite de la suscripción del dueño de `p_establecimiento_id` y
-- cuántos animales ACTIVOS tiene entre TODOS sus campos. Sólo devuelve números:
-- quien la llama no ve ningún dato de los otros campos.
--
-- "Activo" = estado fuera de VENDIDO / MUERTO / ELIMINADO. Es el espejo de
-- `ESTADOS_INACTIVOS` en src/types.ts: si se agrega un estado allá, va acá.
--
-- Sin fila de suscripción el límite es 20, el mismo DEFAULT de la columna y de
-- `LIMITE_CABALLOS_DEFAULT` en useSuscripcion.ts.
CREATE OR REPLACE FUNCTION public.cupo_caballos(p_establecimiento_id uuid)
RETURNS TABLE (limite integer, actual integer)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_dueno uuid;
BEGIN
  IF NOT public.tiene_acceso_a_campo(p_establecimiento_id) THEN
    RAISE EXCEPTION 'Sin acceso a este establecimiento' USING ERRCODE = '42501';
  END IF;

  SELECT e.user_id INTO v_dueno
  FROM public.establecimientos e
  WHERE e.id = p_establecimiento_id;

  RETURN QUERY
  SELECT
    COALESCE(
      (SELECT s.limite_caballos FROM public.suscripciones s WHERE s.user_id = v_dueno),
      20
    )::integer,
    (SELECT count(*)
       FROM public.caballos c
       JOIN public.establecimientos e ON e.id = c.establecimiento_id
      WHERE e.user_id = v_dueno
        AND c.estado NOT IN ('VENDIDO', 'MUERTO', 'ELIMINADO'))::integer;
END;
$$;

-- Migración 008: EXECUTE revocado de PUBLIC y grant explícito a la app.
REVOKE ALL ON FUNCTION public.cupo_caballos(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cupo_caballos(uuid) TO authenticated;
