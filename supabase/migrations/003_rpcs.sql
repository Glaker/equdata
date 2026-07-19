-- EquData — Migración 003: RPCs con SECURITY DEFINER
-- Requiere 001 y 002 aplicadas.

-- Acepta una invitación por token. SECURITY DEFINER porque el invitado
-- no tiene acceso RLS a campo_invitaciones ni permiso de INSERT en
-- campo_miembros. NO modificar sin revisar el flujo de invitaciones.
CREATE OR REPLACE FUNCTION aceptar_invitacion(p_token TEXT)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_inv campo_invitaciones%ROWTYPE;
  v_user_id UUID;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'No autenticado');
  END IF;
  SELECT * INTO v_inv FROM campo_invitaciones
    WHERE token = p_token AND usado = false AND expires_at > NOW();
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Invitación inválida o vencida');
  END IF;
  IF EXISTS (SELECT 1 FROM campo_miembros
    WHERE establecimiento_id = v_inv.establecimiento_id
    AND user_id = v_user_id) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Ya sos miembro');
  END IF;
  INSERT INTO campo_miembros (establecimiento_id, user_id, rol, invitado_por)
    VALUES (v_inv.establecimiento_id, v_user_id, v_inv.rol, v_inv.creado_por);
  UPDATE campo_invitaciones SET usado = true WHERE token = p_token;
  RETURN jsonb_build_object('ok', true, 'rol', v_inv.rol,
    'establecimiento_id', v_inv.establecimiento_id);
END;
$$;

-- Lista miembros de un campo con su email. SECURITY DEFINER porque
-- auth.users no es accesible desde el cliente.
CREATE OR REPLACE FUNCTION obtener_miembros_campo(p_campo_id UUID)
RETURNS TABLE(user_id UUID, email TEXT, rol TEXT, apodo TEXT)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
BEGIN
  IF NOT tiene_acceso_a_campo(p_campo_id) THEN RETURN; END IF;
  RETURN QUERY
    SELECT cm.user_id, au.email::TEXT, cm.rol, cm.apodo
    FROM campo_miembros cm
    JOIN auth.users au ON au.id = cm.user_id
    WHERE cm.establecimiento_id = p_campo_id;
END;
$$;
