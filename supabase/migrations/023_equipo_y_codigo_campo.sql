-- 023 — Equipo del campo: roles de RodeoControl + entrar con un CÓDIGO de 6 dígitos
--
-- Portado de RodeoControl (R97 de su docs/reglas-no-tocar.md), con una
-- diferencia pedida por Gero el 05/12/2026: acá NO hay link de invitación, sólo
-- el código. El dueño o un administrador saca 6 números y se los dicta por
-- teléfono a quien se suma.
--
-- 1. Roles: VETERINARIO / CUIDADOR pasan a ADMINISTRADOR / PEON / VETERINARIO,
--    los mismos de RodeoControl. CUIDADOR se reemplaza por PEON. Al aplicar
--    esto había 0 filas en `campo_miembros` y en `campo_invitaciones`, así que
--    no hay datos que mapear. El DUEÑO sigue sin fila: es `establecimientos.user_id`.
--
-- 2. `es_admin_del_campo()`: dueño o ADMINISTRADOR. El ADMINISTRADOR tiene la
--    misma mano que el dueño en todo lo que no es ESTRUCTURAL (crear, editar o
--    borrar el campo sigue siendo sólo del `user_id`).
--
-- 3. El código: lo sortea sólo `generar_codigo_campo` y se entra sólo por
--    `entrar_con_codigo_campo`. 48 h, un uso, 20 sin usar por campo, 5 intentos
--    fallidos por hora por cuenta — los mismos límites de RodeoControl.
--
-- 4. Lo que el peón y el veterinario NO ven: la caja. Pueden INSERTAR en ella
--    (un evento o una labor con costo genera su movimiento, y el dato lo tiene
--    quien está en el campo), pero no leerla, editarla ni borrarla.
--
-- 5. Labores: cada uno edita la suya; el admin, cualquiera. Borrar es de admin.
--    El sincronizado del costo con la caja al EDITAR una labor pasa a un
--    trigger: el peón no puede leer la caja, y desde el cliente no sabría si el
--    movimiento ya existe (insertaría uno duplicado).
--
-- 6. Vender es de admin: un trigger en `eventos` rechaza la VENTA de quien no
--    lo es. La interfaz ya no la ofrece; esto es la barrera de verdad.
--
-- `aceptar_invitacion` y `tiene_acceso_a_campo` NO se tocan (CLAUDE.md, "NO tocar").

-- ---------------------------------------------------------------------------
-- 1. Roles
-- ---------------------------------------------------------------------------
ALTER TABLE public.campo_miembros DROP CONSTRAINT IF EXISTS campo_miembros_rol_check;
ALTER TABLE public.campo_miembros ADD CONSTRAINT campo_miembros_rol_check
  CHECK (rol IN ('ADMINISTRADOR', 'PEON', 'VETERINARIO'));

ALTER TABLE public.campo_invitaciones DROP CONSTRAINT IF EXISTS campo_invitaciones_rol_check;
ALTER TABLE public.campo_invitaciones ADD CONSTRAINT campo_invitaciones_rol_check
  CHECK (rol IN ('ADMINISTRADOR', 'PEON', 'VETERINARIO'));

-- ---------------------------------------------------------------------------
-- 2. ¿Administra este campo? (dueño o ADMINISTRADOR)
-- ---------------------------------------------------------------------------
-- Espejo de `esAdminDelCampo()` de src/types.ts. SECURITY DEFINER por el mismo
-- motivo que `tiene_acceso_a_campo`: se usa dentro de las policies de
-- `campo_miembros`, y leyendo esa tabla con RLS entraría en recursión.
CREATE OR REPLACE FUNCTION public.es_admin_del_campo(p_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.establecimientos
    WHERE id = p_id AND user_id = auth.uid()
  ) OR EXISTS (
    SELECT 1 FROM public.campo_miembros
    WHERE establecimiento_id = p_id AND user_id = auth.uid() AND rol = 'ADMINISTRADOR'
  );
$$;

REVOKE ALL ON FUNCTION public.es_admin_del_campo(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.es_admin_del_campo(uuid) TO authenticated;

-- ---------------------------------------------------------------------------
-- 3. El código del campo
-- ---------------------------------------------------------------------------
UPDATE public.campo_invitaciones SET usado = false WHERE usado IS NULL;
ALTER TABLE public.campo_invitaciones ALTER COLUMN usado SET NOT NULL;

ALTER TABLE public.campo_invitaciones ADD COLUMN IF NOT EXISTS codigo text;
ALTER TABLE public.campo_invitaciones DROP CONSTRAINT IF EXISTS campo_invitaciones_codigo_check;
ALTER TABLE public.campo_invitaciones ADD CONSTRAINT campo_invitaciones_codigo_check
  CHECK (codigo IS NULL OR codigo ~ '^[0-9]{6}$');

-- Un número vigente no puede estar en dos campos a la vez: es lo que permite
-- entrar sólo con el código, sin decir a qué campo.
CREATE UNIQUE INDEX IF NOT EXISTS campo_invitaciones_codigo_vigente
  ON public.campo_invitaciones (codigo)
  WHERE usado = false AND codigo IS NOT NULL;

COMMENT ON COLUMN public.campo_invitaciones.codigo IS
  'Código del campo de 6 dígitos (migración 023). Lo escribe SÓLO generar_codigo_campo: '
  'si el cliente pudiera elegirlo, el índice único le diría qué números están vigentes '
  'en otros campos.';

-- Intentos fallidos, para el tope de 5 por hora. Sin policies ni GRANTs: sólo
-- la escribe y la lee `entrar_con_codigo_campo`.
CREATE TABLE IF NOT EXISTS public.intentos_codigo_campo (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS intentos_codigo_campo_user_idx
  ON public.intentos_codigo_campo (user_id, created_at DESC);
ALTER TABLE public.intentos_codigo_campo ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.intentos_codigo_campo FROM PUBLIC, anon, authenticated;

-- Un código usado o anulado no vuelve a estar vigente. Anular es marcar
-- `usado = true` desde la app; revivirlo reabriría un número que alguien ya
-- tiene anotado.
CREATE OR REPLACE FUNCTION public.campo_invitaciones_no_revivir()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF OLD.usado AND NOT NEW.usado THEN
    RAISE EXCEPTION 'Una invitación usada o anulada no vuelve a estar vigente'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.campo_invitaciones_no_revivir() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_campo_invitaciones_no_revivir ON public.campo_invitaciones;
CREATE TRIGGER trg_campo_invitaciones_no_revivir
  BEFORE UPDATE OF usado ON public.campo_invitaciones
  FOR EACH ROW EXECUTE FUNCTION public.campo_invitaciones_no_revivir();

-- Sortea un código para `p_rol`. Sólo dueño o administrador (42501), rol de
-- los tres (22023). Devuelve {ok, codigo, expira} o {ok:false, motivo:'demasiados_codigos'}.
CREATE OR REPLACE FUNCTION public.generar_codigo_campo(p_establecimiento_id uuid, p_rol text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_codigo text;
  v_expira timestamptz := now() + interval '48 hours';
  v_vigentes integer;
  v_n integer;
  v_vueltas integer := 0;
  v_bytes bytea;
BEGIN
  IF auth.uid() IS NULL OR NOT public.es_admin_del_campo(p_establecimiento_id) THEN
    RAISE EXCEPTION 'Sólo el dueño o un administrador puede invitar' USING ERRCODE = '42501';
  END IF;
  IF p_rol IS NULL OR p_rol NOT IN ('ADMINISTRADOR', 'PEON', 'VETERINARIO') THEN
    RAISE EXCEPTION 'Rol inválido: %', p_rol USING ERRCODE = '22023';
  END IF;

  -- Los vencidos sin usar se marcan como usados: liberan el número (el índice
  -- único es de TODOS los campos) y no cuentan para el tope.
  UPDATE public.campo_invitaciones
     SET usado = true
   WHERE usado = false AND codigo IS NOT NULL AND expires_at <= now();

  SELECT count(*) INTO v_vigentes
    FROM public.campo_invitaciones
   WHERE establecimiento_id = p_establecimiento_id AND usado = false AND codigo IS NOT NULL;
  IF v_vigentes >= 20 THEN
    RETURN jsonb_build_object('ok', false, 'motivo', 'demasiados_codigos');
  END IF;

  LOOP
    v_vueltas := v_vueltas + 1;
    -- 3 bytes al azar (0..16.777.215). Se descartan los de arriba de 15.999.999
    -- para que el módulo no favorezca ningún número.
    LOOP
      v_bytes := extensions.gen_random_bytes(3);
      v_n := (get_byte(v_bytes, 0) << 16) | (get_byte(v_bytes, 1) << 8) | get_byte(v_bytes, 2);
      EXIT WHEN v_n < 16000000;
    END LOOP;
    v_codigo := lpad((v_n % 1000000)::text, 6, '0');

    BEGIN
      INSERT INTO public.campo_invitaciones (establecimiento_id, rol, creado_por, codigo, expires_at)
      VALUES (p_establecimiento_id, p_rol, auth.uid(), v_codigo, v_expira);
      EXIT;
    EXCEPTION WHEN unique_violation THEN
      -- El número ya está vigente en otro campo: se sortea otro.
      IF v_vueltas >= 20 THEN RAISE; END IF;
    END;
  END LOOP;

  RETURN jsonb_build_object('ok', true, 'codigo', v_codigo, 'expira', v_expira);
END;
$$;

REVOKE ALL ON FUNCTION public.generar_codigo_campo(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generar_codigo_campo(uuid, text) TO authenticated;

-- Entra al campo con el código. Devuelve {ok, rol, establecimiento_id} o
-- {ok:false, motivo} con motivo en: no_autenticado | formato |
-- demasiados_intentos | codigo_invalido | es_dueno | ya_miembro.
--
-- El intento fallido se guarda DEVOLVIENDO un resultado y no con RAISE: un
-- RAISE desharía el INSERT del intento y el tope no contaría nunca.
-- Inexistente, vencido o usado dan el MISMO `codigo_invalido`: distinguirlos le
-- diría a quien prueba números cuáles existieron.
CREATE OR REPLACE FUNCTION public.entrar_con_codigo_campo(p_codigo text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_codigo text;
  v_fallidos integer;
  v_inv public.campo_invitaciones%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'motivo', 'no_autenticado');
  END IF;

  -- Como lo pegan o lo dictan: "482 913", "482-913".
  v_codigo := regexp_replace(coalesce(p_codigo, ''), '[^0-9]', '', 'g');
  IF length(v_codigo) <> 6 THEN
    RETURN jsonb_build_object('ok', false, 'motivo', 'formato');
  END IF;

  SELECT count(*) INTO v_fallidos
    FROM public.intentos_codigo_campo
   WHERE user_id = v_uid AND created_at > now() - interval '1 hour';
  IF v_fallidos >= 5 THEN
    RETURN jsonb_build_object('ok', false, 'motivo', 'demasiados_intentos');
  END IF;

  -- FOR UPDATE: dos personas con el mismo código a la vez → entra una sola.
  SELECT * INTO v_inv
    FROM public.campo_invitaciones
   WHERE codigo = v_codigo AND usado = false AND expires_at > now()
   FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.intentos_codigo_campo (user_id) VALUES (v_uid);
    RETURN jsonb_build_object('ok', false, 'motivo', 'codigo_invalido');
  END IF;

  -- Ninguno de los dos gasta el código: sigue sirviéndole a quien iba dirigido.
  IF EXISTS (SELECT 1 FROM public.establecimientos
              WHERE id = v_inv.establecimiento_id AND user_id = v_uid) THEN
    RETURN jsonb_build_object('ok', false, 'motivo', 'es_dueno');
  END IF;
  IF EXISTS (SELECT 1 FROM public.campo_miembros
              WHERE establecimiento_id = v_inv.establecimiento_id AND user_id = v_uid) THEN
    RETURN jsonb_build_object('ok', false, 'motivo', 'ya_miembro');
  END IF;

  INSERT INTO public.campo_miembros (establecimiento_id, user_id, rol, invitado_por)
  VALUES (v_inv.establecimiento_id, v_uid, v_inv.rol, v_inv.creado_por);
  UPDATE public.campo_invitaciones SET usado = true WHERE id = v_inv.id;

  RETURN jsonb_build_object('ok', true, 'rol', v_inv.rol,
                            'establecimiento_id', v_inv.establecimiento_id);
END;
$$;

REVOKE ALL ON FUNCTION public.entrar_con_codigo_campo(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.entrar_con_codigo_campo(text) TO authenticated;

-- ---------------------------------------------------------------------------
-- 4. Quién ve y toca el equipo
-- ---------------------------------------------------------------------------
-- La lista del equipo, con nombre, apellido y teléfono de "Mi cuenta" (viven en
-- `auth.users`, que el cliente no lee). Sólo para admins: antes cualquier
-- miembro veía los emails de todos.
DROP FUNCTION IF EXISTS public.obtener_miembros_campo(uuid);
CREATE FUNCTION public.obtener_miembros_campo(p_campo_id uuid)
RETURNS TABLE (
  user_id uuid, email text, rol text, apodo text,
  nombre text, apellido text, telefono text, created_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.es_admin_del_campo(p_campo_id) THEN RETURN; END IF;
  RETURN QUERY
    SELECT cm.user_id, au.email::text, cm.rol, cm.apodo,
           nullif(btrim(au.raw_user_meta_data ->> 'nombre'), ''),
           nullif(btrim(au.raw_user_meta_data ->> 'apellido'), ''),
           nullif(btrim(au.raw_user_meta_data ->> 'telefono'), ''),
           cm.created_at
      FROM public.campo_miembros cm
      JOIN auth.users au ON au.id = cm.user_id
     WHERE cm.establecimiento_id = p_campo_id
     ORDER BY cm.created_at;
END;
$$;

REVOKE ALL ON FUNCTION public.obtener_miembros_campo(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.obtener_miembros_campo(uuid) TO authenticated;

-- campo_miembros: nadie inserta desde el cliente (se entra SÓLO por el código);
-- el admin cambia el apodo y saca gente.
REVOKE ALL ON public.campo_miembros FROM anon, authenticated;
GRANT SELECT, DELETE ON public.campo_miembros TO authenticated;
GRANT UPDATE (apodo) ON public.campo_miembros TO authenticated;

DROP POLICY IF EXISTS campo_miembros_select ON public.campo_miembros;
DROP POLICY IF EXISTS campo_miembros_insert ON public.campo_miembros;
DROP POLICY IF EXISTS campo_miembros_update ON public.campo_miembros;
DROP POLICY IF EXISTS campo_miembros_delete ON public.campo_miembros;

CREATE POLICY campo_miembros_select ON public.campo_miembros FOR SELECT
  USING (user_id = auth.uid() OR public.es_admin_del_campo(establecimiento_id));
CREATE POLICY campo_miembros_update ON public.campo_miembros FOR UPDATE
  USING (public.es_admin_del_campo(establecimiento_id))
  WITH CHECK (public.es_admin_del_campo(establecimiento_id));
CREATE POLICY campo_miembros_delete ON public.campo_miembros FOR DELETE
  USING (public.es_admin_del_campo(establecimiento_id));

-- campo_invitaciones: el admin ve los códigos de su campo y los anula
-- (`usado = true`). Nadie inserta desde el cliente ni escribe `codigo` o
-- `expires_at`.
REVOKE ALL ON public.campo_invitaciones FROM anon, authenticated;
GRANT SELECT ON public.campo_invitaciones TO authenticated;
GRANT UPDATE (usado) ON public.campo_invitaciones TO authenticated;

DROP POLICY IF EXISTS campo_invitaciones_select ON public.campo_invitaciones;
DROP POLICY IF EXISTS campo_invitaciones_insert ON public.campo_invitaciones;
DROP POLICY IF EXISTS campo_invitaciones_update ON public.campo_invitaciones;

CREATE POLICY campo_invitaciones_select ON public.campo_invitaciones FOR SELECT
  USING (public.es_admin_del_campo(establecimiento_id));
CREATE POLICY campo_invitaciones_update ON public.campo_invitaciones FOR UPDATE
  USING (public.es_admin_del_campo(establecimiento_id))
  WITH CHECK (public.es_admin_del_campo(establecimiento_id));

-- ---------------------------------------------------------------------------
-- 5. Caja: el peón y el veterinario cargan, no leen
-- ---------------------------------------------------------------------------
-- Ojo con un INSERT que pida la fila de vuelta (`.select()`): necesita SELECT y
-- a un no-admin le fallaría. Los tres inserts de la app (evento, evento en
-- lote, labor) no la piden.
DROP POLICY IF EXISTS caja_acceso ON public.caja;
DROP POLICY IF EXISTS caja_select ON public.caja;
DROP POLICY IF EXISTS caja_insert ON public.caja;
DROP POLICY IF EXISTS caja_update ON public.caja;
DROP POLICY IF EXISTS caja_delete ON public.caja;

CREATE POLICY caja_select ON public.caja FOR SELECT
  USING (public.es_admin_del_campo(establecimiento_id));
CREATE POLICY caja_insert ON public.caja FOR INSERT
  WITH CHECK (public.tiene_acceso_a_campo(establecimiento_id));
CREATE POLICY caja_update ON public.caja FOR UPDATE
  USING (public.es_admin_del_campo(establecimiento_id))
  WITH CHECK (public.es_admin_del_campo(establecimiento_id));
CREATE POLICY caja_delete ON public.caja FOR DELETE
  USING (public.es_admin_del_campo(establecimiento_id));

-- ---------------------------------------------------------------------------
-- 6. Labores: cada uno edita la suya, borrar es de admin
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS labores_acceso ON public.labores;
DROP POLICY IF EXISTS labores_select ON public.labores;
DROP POLICY IF EXISTS labores_insert ON public.labores;
DROP POLICY IF EXISTS labores_update ON public.labores;
DROP POLICY IF EXISTS labores_delete ON public.labores;

CREATE POLICY labores_select ON public.labores FOR SELECT
  USING (public.tiene_acceso_a_campo(establecimiento_id));
-- `creado_por` lo manda el cliente: no puede firmar a nombre de otro, o se
-- regalaría el permiso de editar las labores ajenas.
CREATE POLICY labores_insert ON public.labores FOR INSERT
  WITH CHECK (public.tiene_acceso_a_campo(establecimiento_id)
              AND (creado_por IS NULL OR creado_por = auth.uid()));
CREATE POLICY labores_update ON public.labores FOR UPDATE
  USING (public.tiene_acceso_a_campo(establecimiento_id)
         AND (public.es_admin_del_campo(establecimiento_id) OR creado_por = auth.uid()))
  WITH CHECK (public.tiene_acceso_a_campo(establecimiento_id)
              AND (public.es_admin_del_campo(establecimiento_id) OR creado_por = auth.uid()));
CREATE POLICY labores_delete ON public.labores FOR DELETE
  USING (public.es_admin_del_campo(establecimiento_id));

-- El gasto de una labor EDITADA se sincroniza acá y no en el cliente: quien no
-- es admin no lee la caja, así que desde el navegador no sabría si el
-- movimiento existe y lo duplicaría. El ALTA sigue en el cliente (INSERT, que
-- todos pueden). Mismas reglas que tenía `updateLabor`: costo en cero BORRA el
-- movimiento (un egreso de $0 es ruido) y uno que faltaba se crea.
CREATE OR REPLACE FUNCTION public.sincronizar_caja_de_labor()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.costo > 0 THEN
    UPDATE public.caja
       SET fecha = NEW.fecha,
           categoria = NEW.actividad,
           detalle = coalesce(nullif(NEW.detalle, ''), nullif(NEW.cultivo, ''), NEW.actividad),
           monto = NEW.costo
     WHERE labor_id = NEW.id;
    IF NOT FOUND THEN
      INSERT INTO public.caja (establecimiento_id, fecha, tipo, categoria, detalle, monto, labor_id)
      VALUES (NEW.establecimiento_id, NEW.fecha, 'EGRESO', NEW.actividad,
              coalesce(nullif(NEW.detalle, ''), nullif(NEW.cultivo, ''), NEW.actividad),
              NEW.costo, NEW.id);
    END IF;
  ELSE
    DELETE FROM public.caja WHERE labor_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.sincronizar_caja_de_labor() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_labores_sincronizar_caja ON public.labores;
CREATE TRIGGER trg_labores_sincronizar_caja
  AFTER UPDATE OF fecha, actividad, cultivo, detalle, costo ON public.labores
  FOR EACH ROW
  WHEN (OLD.fecha IS DISTINCT FROM NEW.fecha
        OR OLD.actividad IS DISTINCT FROM NEW.actividad
        OR OLD.cultivo IS DISTINCT FROM NEW.cultivo
        OR OLD.detalle IS DISTINCT FROM NEW.detalle
        OR OLD.costo IS DISTINCT FROM NEW.costo)
  EXECUTE FUNCTION public.sincronizar_caja_de_labor();

-- ---------------------------------------------------------------------------
-- 7. Vender es de admin
-- ---------------------------------------------------------------------------
-- La venta mete plata en la caja y saca al animal de la hacienda: en
-- RodeoControl es de dueño y administrador, y acá también. La ficha ya no le
-- ofrece VENTA al peón ni al veterinario; esto la frena por cualquier otro
-- camino. La BAJA (muerte, descarte) sigue abierta: no mueve plata.
CREATE OR REPLACE FUNCTION public.eventos_venta_solo_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.tipo = 'VENTA' AND auth.uid() IS NOT NULL
     AND NOT public.es_admin_del_campo(NEW.establecimiento_id) THEN
    RAISE EXCEPTION 'Sólo el dueño o un administrador puede registrar una venta'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.eventos_venta_solo_admin() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_eventos_venta_solo_admin ON public.eventos;
CREATE TRIGGER trg_eventos_venta_solo_admin
  BEFORE INSERT OR UPDATE OF tipo ON public.eventos
  FOR EACH ROW EXECUTE FUNCTION public.eventos_venta_solo_admin();
