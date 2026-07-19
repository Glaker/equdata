-- EquData — Migración 002: RLS y políticas
-- Requiere 001_schema_inicial.sql aplicada.

-- Función central de acceso. SECURITY DEFINER para evitar recursión de RLS
-- entre establecimientos y campo_miembros. NO modificar sin revisar todas
-- las políticas que dependen de ella.
CREATE OR REPLACE FUNCTION tiene_acceso_a_campo(p_id UUID)
RETURNS BOOLEAN LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM establecimientos
    WHERE id = p_id AND user_id = auth.uid()
  ) OR EXISTS (
    SELECT 1 FROM campo_miembros
    WHERE establecimiento_id = p_id AND user_id = auth.uid()
  );
$$;

ALTER TABLE establecimientos ENABLE ROW LEVEL SECURITY;
ALTER TABLE caballos ENABLE ROW LEVEL SECURITY;
ALTER TABLE potreros ENABLE ROW LEVEL SECURITY;
ALTER TABLE eventos ENABLE ROW LEVEL SECURITY;
ALTER TABLE imagenes ENABLE ROW LEVEL SECURITY;
ALTER TABLE agenda ENABLE ROW LEVEL SECURITY;
ALTER TABLE caja ENABLE ROW LEVEL SECURITY;
ALTER TABLE suscripciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE campo_miembros ENABLE ROW LEVEL SECURITY;
ALTER TABLE campo_invitaciones ENABLE ROW LEVEL SECURITY;

-- Tablas hijas de establecimiento: acceso pleno para dueño y miembros.
CREATE POLICY caballos_acceso ON caballos FOR ALL
  USING (tiene_acceso_a_campo(establecimiento_id))
  WITH CHECK (tiene_acceso_a_campo(establecimiento_id));

CREATE POLICY potreros_acceso ON potreros FOR ALL
  USING (tiene_acceso_a_campo(establecimiento_id))
  WITH CHECK (tiene_acceso_a_campo(establecimiento_id));

CREATE POLICY eventos_acceso ON eventos FOR ALL
  USING (tiene_acceso_a_campo(establecimiento_id))
  WITH CHECK (tiene_acceso_a_campo(establecimiento_id));

CREATE POLICY imagenes_acceso ON imagenes FOR ALL
  USING (tiene_acceso_a_campo(establecimiento_id))
  WITH CHECK (tiene_acceso_a_campo(establecimiento_id));

CREATE POLICY agenda_acceso ON agenda FOR ALL
  USING (tiene_acceso_a_campo(establecimiento_id))
  WITH CHECK (tiene_acceso_a_campo(establecimiento_id));

CREATE POLICY caja_acceso ON caja FOR ALL
  USING (tiene_acceso_a_campo(establecimiento_id))
  WITH CHECK (tiene_acceso_a_campo(establecimiento_id));

-- establecimientos: miembros pueden ver; solo el dueño escribe.
CREATE POLICY establecimientos_select ON establecimientos FOR SELECT
  USING (user_id = auth.uid() OR tiene_acceso_a_campo(id));

CREATE POLICY establecimientos_insert ON establecimientos FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY establecimientos_update ON establecimientos FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY establecimientos_delete ON establecimientos FOR DELETE
  USING (user_id = auth.uid());

-- suscripciones: el dueño ve la suya; los miembros ven la del dueño
-- del campo al que pertenecen (para conocer límites/vencimiento).
CREATE POLICY suscripciones_select ON suscripciones FOR SELECT
  USING (
    user_id = auth.uid() OR user_id IN (
      SELECT e.user_id FROM establecimientos e
      JOIN campo_miembros cm ON cm.establecimiento_id = e.id
      WHERE cm.user_id = auth.uid()
    )
  );

CREATE POLICY suscripciones_insert ON suscripciones FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY suscripciones_update ON suscripciones FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY suscripciones_delete ON suscripciones FOR DELETE
  USING (user_id = auth.uid());

-- campo_miembros: cada uno ve su propia membresía; el dueño ve y
-- administra las de sus establecimientos.
CREATE POLICY campo_miembros_select ON campo_miembros FOR SELECT
  USING (
    user_id = auth.uid() OR
    establecimiento_id IN (
      SELECT id FROM establecimientos WHERE user_id = auth.uid()
    )
  );

CREATE POLICY campo_miembros_insert ON campo_miembros FOR INSERT
  WITH CHECK (
    establecimiento_id IN (
      SELECT id FROM establecimientos WHERE user_id = auth.uid()
    )
  );

CREATE POLICY campo_miembros_delete ON campo_miembros FOR DELETE
  USING (
    establecimiento_id IN (
      SELECT id FROM establecimientos WHERE user_id = auth.uid()
    )
  );

-- campo_invitaciones: solo el dueño crea y ve. No hay política de
-- UPDATE: marcar como usada ocurre vía RPC aceptar_invitacion
-- (SECURITY DEFINER, migración 003).
CREATE POLICY campo_invitaciones_select ON campo_invitaciones FOR SELECT
  USING (
    creado_por = auth.uid() OR
    establecimiento_id IN (
      SELECT id FROM establecimientos WHERE user_id = auth.uid()
    )
  );

CREATE POLICY campo_invitaciones_insert ON campo_invitaciones FOR INSERT
  WITH CHECK (
    establecimiento_id IN (
      SELECT id FROM establecimientos WHERE user_id = auth.uid()
    )
  );
