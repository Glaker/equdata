-- CabalData — Migración 015: labores, parcelas y estado del potrero
--
-- Hasta acá un potrero era un nombre, unas hectáreas y una forma en el mapa. Lo
-- que se hace ADENTRO no se registraba en ningún lado: la siembra de la pastura,
-- la fumigada, la desmalezada. En un haras eso decide qué potrero aguanta
-- hacienda y cuál hay que descansar, y hoy vive en la cabeza del encargado.
--
-- Se portan las tres piezas que RodeoControl ya tiene probadas:
--
--   * `labores`  — el historial de lo que se hizo en el potrero, con su costo.
--   * `parcelas` — divisiones internas del potrero. NO se dibujan en el mapa a
--                  propósito: sirven para saber en cuál está cada animal, y el
--                  mapa ya tiene el polígono del potrero que las contiene.
--   * `potreros.estado` + `potreros.cultivo_actual` — derivados de las labores
--     SIEMBRA y COSECHA, que son las dos que cambian en qué anda el potrero.
--
-- ⚠️ ORDEN DE APLICACIÓN: correr ANTES (o junto con) el deploy del front. La
-- vista de Potreros consulta `labores` y `parcelas` al montarse.

-- ---------------------------------------------------------------------------
-- Estado del potrero
-- ---------------------------------------------------------------------------

-- DESCANSO por defecto y no SEMBRADO: un potrero que se acaba de crear no tiene
-- nada adentro, y arrancar en SEMBRADO obligaría a que alguien lo corrija a
-- mano para decir la verdad. El CHECK deja los dos valores y ninguno más — es
-- la misma decisión que POTRANCA en la 012: con un valor libre, el mismo
-- potrero se carga de dos formas y los conteos de la lista dan distinto.
ALTER TABLE potreros
  ADD COLUMN IF NOT EXISTS estado TEXT NOT NULL DEFAULT 'DESCANSO',
  ADD COLUMN IF NOT EXISTS cultivo_actual TEXT;

ALTER TABLE potreros
  DROP CONSTRAINT IF EXISTS potreros_estado_check;
ALTER TABLE potreros
  ADD CONSTRAINT potreros_estado_check
  CHECK (estado IN ('SEMBRADO', 'DESCANSO'));

COMMENT ON COLUMN potreros.estado IS
  'SEMBRADO o DESCANSO. Lo mueven las labores SIEMBRA y COSECHA desde la app; '
  'no hay trigger porque el efecto es del ALTA de la labor y no de la fila: '
  'editar una labor vieja no puede cambiar en qué estado está el potrero hoy.';

COMMENT ON COLUMN potreros.cultivo_actual IS
  'Qué hay sembrado hoy. Lo escribe la labor SIEMBRA y lo limpia la COSECHA. '
  'NULL con estado DESCANSO es lo normal.';

-- ---------------------------------------------------------------------------
-- Parcelas
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS parcelas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  -- CASCADE desde el potrero: una parcela no existe sin el potrero que la
  -- contiene. Y CASCADE desde el establecimiento, para que
  -- `eliminar_establecimiento` la siga arrastrando con un solo DELETE.
  potrero_id UUID NOT NULL REFERENCES potreros(id) ON DELETE CASCADE,
  establecimiento_id UUID NOT NULL
    REFERENCES establecimientos(id) ON DELETE CASCADE,
  nombre TEXT NOT NULL,
  hectareas NUMERIC,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS parcelas_potrero_idx ON parcelas(potrero_id);
CREATE INDEX IF NOT EXISTS parcelas_establecimiento_idx ON parcelas(establecimiento_id);

-- Dónde está el animal DENTRO del potrero. SET NULL y no CASCADE: borrar una
-- parcela no puede borrar animales — quedan asignados al potrero general, que
-- es lo que la confirmación de borrado le promete al usuario.
--
-- No lleva trigger de fecha como `potrero_desde`: la parcela es una subdivisión
-- del mismo potrero, y el contador de días que se muestra en la ficha es "hace
-- cuánto está en ESTE potrero". Moverlo de parcela adentro del mismo potrero no
-- reinicia ese pastoreo.
ALTER TABLE caballos
  ADD COLUMN IF NOT EXISTS parcela_id UUID REFERENCES parcelas(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS caballos_parcela_idx ON caballos(parcela_id);

-- ---------------------------------------------------------------------------
-- Labores
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS labores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  potrero_id UUID NOT NULL REFERENCES potreros(id) ON DELETE CASCADE,
  establecimiento_id UUID NOT NULL
    REFERENCES establecimientos(id) ON DELETE CASCADE,
  fecha DATE NOT NULL,
  actividad TEXT NOT NULL,
  -- Qué se sembró o con qué se fumigó. Texto libre: la lista de pasturas y de
  -- productos es interminable y cerrarla en un CHECK sería trabar la carga.
  cultivo TEXT,
  detalle TEXT,
  costo NUMERIC NOT NULL DEFAULT 0,
  -- Quién la cargó, congelado en el momento igual que
  -- `caja.caballo_nombre_en_momento`: el que carga puede dejar el equipo, y el
  -- historial tiene que seguir diciendo quién fue.
  creado_por UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  creado_por_nombre_en_momento TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE labores
  DROP CONSTRAINT IF EXISTS labores_actividad_check;
ALTER TABLE labores
  ADD CONSTRAINT labores_actividad_check
  CHECK (actividad IN (
    'SIEMBRA', 'FUMIGADA', 'COSECHA', 'FERTILIZACION', 'DESMALEZADA',
    'ALAMBRADO', 'AGUADA', 'OTRO'
  ));

CREATE INDEX IF NOT EXISTS labores_potrero_idx ON labores(potrero_id);
CREATE INDEX IF NOT EXISTS labores_establecimiento_fecha_idx
  ON labores(establecimiento_id, fecha DESC);

COMMENT ON TABLE labores IS
  'Lo que se hizo en un potrero. El costo se refleja en `caja` con una fila '
  'ligada por `caja.labor_id`: en CabalData la caja es el único libro, así que '
  'un gasto que no esté ahí no existe para los informes.';

-- ---------------------------------------------------------------------------
-- El gasto de la labor va a Caja
-- ---------------------------------------------------------------------------

-- CabalData ya tiene la regla de que un evento con costo inserta su movimiento
-- en `caja`. Una labor con costo hace lo mismo, y por el mismo motivo: la caja
-- es el único libro y un informe que sume gastos tiene que verlos todos.
--
-- La FK es CASCADE y eso es lo que resuelve el problema que RodeoControl tiene
-- abierto: borrar una labor borra su gasto en la misma transacción, sin que
-- nadie tenga que acordarse de hacerlo desde el cliente. Sin la FK, borrar una
-- labor dejaba un egreso huérfano en Caja que no se podía rastrear a nada.
ALTER TABLE caja
  ADD COLUMN IF NOT EXISTS labor_id UUID REFERENCES labores(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS caja_labor_idx ON caja(labor_id);

COMMENT ON COLUMN caja.labor_id IS
  'Qué labor generó este movimiento, o NULL. Es el tercer origen posible de una '
  'fila de caja, además del evento (trae `caballo_id`) y la carga a mano (los '
  'deja a los dos en NULL). ON DELETE CASCADE: borrar la labor borra el gasto.';

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

ALTER TABLE parcelas ENABLE ROW LEVEL SECURITY;
ALTER TABLE labores ENABLE ROW LEVEL SECURITY;

-- Mismo patrón que el resto de las tablas hijas del establecimiento: todo el
-- acceso pasa por `tiene_acceso_a_campo`, que es la única función que sabe si
-- el usuario es dueño o miembro. No duplicar la condición acá adentro.
DROP POLICY IF EXISTS parcelas_acceso ON parcelas;
CREATE POLICY parcelas_acceso ON parcelas FOR ALL
  USING (tiene_acceso_a_campo(establecimiento_id))
  WITH CHECK (tiene_acceso_a_campo(establecimiento_id));

DROP POLICY IF EXISTS labores_acceso ON labores;
CREATE POLICY labores_acceso ON labores FOR ALL
  USING (tiene_acceso_a_campo(establecimiento_id))
  WITH CHECK (tiene_acceso_a_campo(establecimiento_id));

-- ---------------------------------------------------------------------------
-- Permisos (migración 008)
-- ---------------------------------------------------------------------------

-- Los default privileges quedaron revocados en la 008, así que una tabla nueva
-- NO recibe permisos por el solo hecho de existir: sin estos GRANT, `labores` y
-- `parcelas` quedan inalcanzables para la app aunque la RLS las deje pasar.
--
-- TRUNCATE queda afuera a propósito: no pasa por RLS, y es la única operación
-- contra la que toda la RLS del proyecto no protege.
GRANT SELECT, INSERT, UPDATE, DELETE ON parcelas TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON labores TO authenticated;

-- `anon` no toca nada de `public` (008). Se deja explícito para que quede
-- escrito en la migración que fue una decisión y no un olvido.
REVOKE ALL ON parcelas FROM anon;
REVOKE ALL ON labores FROM anon;

-- ---------------------------------------------------------------------------
-- Nota sobre `eliminar_establecimiento` (migración 006)
-- ---------------------------------------------------------------------------
-- La RPC borra el establecimiento con un solo DELETE y deja que las FK
-- arrastren el resto. `parcelas` y `labores` cuelgan de `establecimientos` con
-- ON DELETE CASCADE, así que entran solas: la RPC no se toca. Lo que sí cambia
-- es el número — antes eran ocho FK, ahora son diez.
