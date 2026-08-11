-- EquData — Migración 006: borrado de un establecimiento
-- Requiere 001 (schema) y 002 (RLS) aplicadas.
--
-- Comportamiento real de las FK que apuntan a establecimientos(id), verificado
-- contra 001_schema_inicial.sql — TODAS son ON DELETE CASCADE:
--
--   caballos.establecimiento_id            CASCADE
--   potreros.establecimiento_id            CASCADE
--   eventos.establecimiento_id             CASCADE
--   imagenes.establecimiento_id            CASCADE
--   agenda.establecimiento_id              CASCADE
--   caja.establecimiento_id                CASCADE
--   campo_miembros.establecimiento_id      CASCADE
--   campo_invitaciones.establecimiento_id  CASCADE
--
-- `suscripciones` NO referencia establecimientos (cuelga de auth.users): la
-- suscripción del usuario sobrevive al borrado de un campo, que es lo correcto
-- — sigue teniendo plan aunque se quede sin establecimientos.
--
-- Por eso un único DELETE alcanza para borrar todo de forma completa y
-- atómica; no hace falta borrar tablas hijas a mano. Las auto-referencias de
-- `caballos` (padre_id / madre_id / receptora_id / dador_id) son SET NULL, así
-- que un animal de OTRO campo que apuntaba a uno de éstos queda con el vínculo
-- en NULL en vez de bloquear el borrado.
--
-- La función existe igual (en vez de un .delete() desde el cliente) porque es
-- la barrera real de ownership: la UI esconde el botón, pero eso no es una
-- garantía. SECURITY DEFINER + chequeo explícito de auth.uid(), mismo patrón
-- que aceptar_invitacion.
CREATE OR REPLACE FUNCTION eliminar_establecimiento(p_establecimiento_id UUID)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_user_id UUID;
  v_dueno UUID;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'No autenticado');
  END IF;

  SELECT user_id INTO v_dueno FROM establecimientos
    WHERE id = p_establecimiento_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'El establecimiento no existe');
  END IF;

  -- La función corre como definer, así que RLS no la frena: este chequeo es
  -- el único que impide que un miembro borre el campo de otro.
  IF v_dueno <> v_user_id THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', 'Solo el dueño puede eliminar el establecimiento'
    );
  END IF;

  DELETE FROM establecimientos WHERE id = p_establecimiento_id;

  RETURN jsonb_build_object('ok', true);
END;
$$;

-- Nadie sin sesión tiene por qué poder invocar un borrado.
REVOKE EXECUTE ON FUNCTION eliminar_establecimiento(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION eliminar_establecimiento(UUID) TO authenticated;
