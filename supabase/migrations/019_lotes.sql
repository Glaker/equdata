-- CabalData — Migración 019: LOTES (grupos de manejo)
--
-- Un lote es un GRUPO DE MANEJO: "Potrancas 2026", "Los que entran a doma",
-- "Vendidos a Uriburu". Es lo que RodeoControl ya tiene probado y lo que acá
-- faltaba para poder trabajar sobre un conjunto sin volver a armarlo a mano
-- cada vez.
--
-- ⚠️ UN LOTE NO ES UN POTRERO, y por eso es una columna aparte y no un uso más
-- de `potrero_id`. El potrero es DÓNDE ESTÁ el animal —físico, excluyente, lo
-- decide el alambrado y le corre el contador de días—; el lote es PARA QUÉ SE
-- LO AGRUPA —de manejo, y puede repartirse en tres potreros distintos sin dejar
-- de ser un lote—. Metiendo las dos cosas en la misma columna, mover una
-- potranca de potrero la sacaría del grupo con el que se la viene trabajando.
--
-- ⚠️ TAMPOCO ES UNA PARCELA. La parcela es una subdivisión DEL potrero y cuelga
-- de él (`potrero_id` con CASCADE); el lote cuelga del establecimiento y
-- sobrevive a que sus animales cambien de potrero.
--
-- De la versión de RodeoControl se adapta SÓLO la hacienda del lote —qué
-- animales lo forman, y agregarlos o sacarlos—. Sus otros dos apartados quedan
-- afuera a propósito, y no es una etapa pendiente:
--
--   * el "registro de eventos" del lote guarda una copia del evento en cada
--     animal, ligada por `datos_extra.lote_evento_id`, y allá es la fuente de
--     un problema abierto (corregir la copia la desincroniza del original). En
--     CabalData eso ya se hace mejor por otro lado: se lleva el lote a Masivos
--     y se registra el evento de verdad en cada animal, con su `batch_id`.
--   * el "rendimiento" es kilos: se apoya en `PESAJE`, que en esta app no
--     existe. Un haras no pesa los animales todas las semanas.
--
-- ORDEN DE APLICACIÓN: correr ANTES del deploy del front. La vista de Lotes
-- consulta esta tabla al montarse, y `useCaballos` selecciona `lote_id`.

-- ---------------------------------------------------------------------------
-- La tabla
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS lotes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  -- CASCADE desde el establecimiento, igual que las otras diez: es lo que hace
  -- que `eliminar_establecimiento` (006) siga alcanzando con un solo DELETE.
  establecimiento_id UUID NOT NULL
    REFERENCES establecimientos(id) ON DELETE CASCADE,
  nombre TEXT NOT NULL,
  descripcion TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS lotes_establecimiento_idx ON lotes(establecimiento_id);

-- El nombre NO lleva un UNIQUE en la base, y es la misma decisión que en
-- `caballos.nombre`: los duplicados se chequean en el cliente con
-- `normalizarTexto()`, que compara sin tildes ni mayúsculas. Un UNIQUE crudo
-- dejaría pasar "Potrancas" y "potrancas " como dos lotes distintos —que es
-- justo lo que se quiere evitar— y en cambio frenaría con un error de Postgres
-- crudo delante del usuario. La comparación útil es la normalizada, y esa vive
-- en el front.

COMMENT ON TABLE lotes IS
  'Grupo de MANEJO de animales, no de ubicación. Un lote puede estar repartido '
  'en varios potreros; el potrero es dónde está el animal y el lote para qué se '
  'lo agrupa. Se adapta sólo la hacienda del lote: el registro de eventos del '
  'lote se resuelve llevándolo a Masivos, que escribe el evento real en cada '
  'animal con su batch_id.';

-- ---------------------------------------------------------------------------
-- En qué lote está cada animal
-- ---------------------------------------------------------------------------

-- SET NULL y no CASCADE, igual que `parcela_id`: borrar un lote no puede borrar
-- animales. Quedan sin lote, que es exactamente lo que la confirmación de
-- borrado le promete al usuario.
--
-- NO lleva trigger de fecha como `potrero_desde`. El contador de días mide hace
-- cuánto el animal está en ESTE potrero —pastoreo—, y entrar o salir de un
-- grupo de manejo no mueve al animal de lugar. Es el mismo motivo por el que la
-- parcela tampoco lo reinicia.
ALTER TABLE caballos
  ADD COLUMN IF NOT EXISTS lote_id UUID REFERENCES lotes(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS caballos_lote_idx ON caballos(lote_id);

COMMENT ON COLUMN caballos.lote_id IS
  'Grupo de manejo del animal, o NULL (sin lote, que es lo normal). '
  'Independiente de potrero_id y parcela_id: mover al animal de potrero NO lo '
  'saca del lote.';

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

ALTER TABLE lotes ENABLE ROW LEVEL SECURITY;

-- Mismo patrón que el resto de las tablas hijas del establecimiento: todo el
-- acceso pasa por `tiene_acceso_a_campo`, que es la única función que sabe si
-- el usuario es dueño o miembro. No duplicar la condición acá adentro.
DROP POLICY IF EXISTS lotes_acceso ON lotes;
CREATE POLICY lotes_acceso ON lotes FOR ALL
  USING (tiene_acceso_a_campo(establecimiento_id))
  WITH CHECK (tiene_acceso_a_campo(establecimiento_id));

-- ---------------------------------------------------------------------------
-- Permisos (migración 008)
-- ---------------------------------------------------------------------------

-- Los default privileges quedaron revocados en la 008: una tabla nueva NO
-- recibe permisos por el solo hecho de existir, y sin este GRANT `lotes` queda
-- inalcanzable para la app aunque la RLS la deje pasar.
--
-- TRUNCATE queda afuera a propósito: no pasa por RLS.
GRANT SELECT, INSERT, UPDATE, DELETE ON lotes TO authenticated;

-- `anon` no toca nada de `public` (008). Explícito para que quede escrito que
-- fue una decisión y no un olvido.
REVOKE ALL ON lotes FROM anon;

-- ---------------------------------------------------------------------------
-- Nota sobre `eliminar_establecimiento` (migración 006)
-- ---------------------------------------------------------------------------
--
-- `lotes.establecimiento_id` es ON DELETE CASCADE, así que el único DELETE de
-- la RPC la sigue arrastrando sin tocar la función. `caballos.lote_id` apunta a
-- `lotes` y es SET NULL, pero eso no importa acá: los caballos se borran por su
-- propio CASCADE contra el establecimiento en la misma transacción.
