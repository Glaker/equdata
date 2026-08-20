-- CabalData — Migración 011: desde cuándo está el animal en su potrero
--
-- La ficha muestra "Días en el potrero actual". Ese dato NO se podía calcular:
-- `caballos.potrero_id` guarda dónde está el animal HOY y nada más, así que no
-- había forma de saber desde cuándo.
--
-- Se resuelve con una columna y un TRIGGER, no escribiendo la fecha desde el
-- cliente. El motivo es concreto: el potrero se cambia desde la edición de la
-- ficha, pero mañana puede cambiarse desde una carga masiva, desde el mapa o
-- desde una RPC, y cada uno de esos caminos tendría que acordarse de tocar la
-- fecha. En la base, el dato no se puede desincronizar aunque el que escriba
-- ni sepa que la columna existe.

ALTER TABLE caballos
  ADD COLUMN IF NOT EXISTS potrero_desde TIMESTAMPTZ;

COMMENT ON COLUMN caballos.potrero_desde IS
  'Cuándo se asignó el potrero actual. La escribe el trigger '
  'trg_caballos_potrero_desde, NUNCA el cliente. NULL = el animal no tiene '
  'potrero, o lo tiene desde antes de esta migración.';

-- ---------------------------------------------------------------------------
-- Relleno de lo que ya estaba — VA ANTES DEL TRIGGER, Y NO ES UN DETALLE
-- ---------------------------------------------------------------------------

-- Para los animales ya cargados no se sabe cuándo entraron a su potrero. Se usa
-- `created_at` como mejor aproximación disponible: es una cota —el animal no
-- pudo entrar antes de existir en el sistema— y no un invento.
--
-- Los que no tienen potrero quedan en NULL, y la ficha les muestra un guión en
-- vez de un cero. Un "0 días en el potrero" para un animal sin potrero es
-- sencillamente falso.
--
-- ⚠️ EL ORDEN IMPORTA: este UPDATE tiene que correr ANTES de crear el trigger.
-- El trigger es BEFORE UPDATE y, cuando el potrero no cambió, pisa
-- `NEW.potrero_desde` con `OLD.potrero_desde` — que acá es NULL. Con el relleno
-- después del trigger, el UPDATE corre, no falla, no avisa, y deja la columna
-- exactamente como estaba: en NULL para todos. Un BEFORE trigger que modifica
-- NEW le gana siempre al SET de la sentencia.
UPDATE caballos
SET potrero_desde = created_at
WHERE potrero_id IS NOT NULL
  AND potrero_desde IS NULL;

-- ---------------------------------------------------------------------------
-- El trigger
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION marcar_potrero_desde()
RETURNS TRIGGER
LANGUAGE plpgsql
-- SET search_path: sin esto la función resuelve los nombres sin calificar con
-- el search_path de quien la llama (regla del proyecto para TODA función nueva).
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- Un animal que nace con potrero lo tiene desde su alta.
    IF NEW.potrero_id IS NOT NULL THEN
      NEW.potrero_desde := NOW();
    END IF;
    RETURN NEW;
  END IF;

  -- IS DISTINCT FROM y no <>: con <>, pasar de un potrero a NULL (o al revés)
  -- da NULL en vez de true y el cambio se escapaba sin actualizar la fecha.
  IF NEW.potrero_id IS DISTINCT FROM OLD.potrero_id THEN
    NEW.potrero_desde := CASE WHEN NEW.potrero_id IS NULL THEN NULL ELSE NOW() END;
  ELSE
    -- El potrero no cambió: se conserva la fecha original. Sin este ELSE, un
    -- UPDATE de cualquier otro campo —corregir el microchip— reseteaba el
    -- contador y el animal aparecía recién llegado al potrero.
    NEW.potrero_desde := OLD.potrero_desde;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_caballos_potrero_desde ON caballos;
CREATE TRIGGER trg_caballos_potrero_desde
  BEFORE INSERT OR UPDATE ON caballos
  FOR EACH ROW
  EXECUTE FUNCTION marcar_potrero_desde();

-- No hace falta GRANT: los privilegios de tabla que ya tiene `authenticated`
-- alcanzan a las columnas nuevas. La función es un trigger y se ejecuta con
-- los permisos del dueño de la tabla, así que tampoco necesita EXECUTE.
