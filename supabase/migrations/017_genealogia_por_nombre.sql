-- CabalData — Migración 017: la genealogía admite un NOMBRE, no sólo un vínculo
--
-- Pedido de Gero (27/08/2026). Hasta acá padre, madre, receptora y dador sólo
-- podían apuntar a un animal cargado en el MISMO establecimiento, con una FK.
-- Eso deja afuera el caso más común de un haras: el padrillo que sirvió está en
-- otro campo, el dador es de otro criadero, la madre se compró preñada. Esos
-- animales no están —ni tienen por qué estar— en la base de este campo, y el
-- veterinario igual sabe cómo se llaman.
--
-- Con sólo la FK, la única salida era dejar el campo vacío: se perdía el dato
-- entero por no poder representarlo. Ahora cada vínculo se guarda de una de dos
-- formas:
--
--   - `{vinculo}_id`     → es un animal DE ESTE CAMPO. Vínculo real, navegable,
--                          y si el animal se borra la FK lo pone en NULL.
--   - `{vinculo}_nombre` → es un animal de AFUERA. Sólo el nombre, como texto.
--
-- ⚠️ NUNCA las dos a la vez, y eso lo garantiza un CHECK. Con las dos cargadas
-- habría dos fuentes para el mismo dato y la ficha podría mostrar una mientras
-- el informe muestra la otra — el mismo problema que se evitó al sacar PREÑADA
-- de `condiciones` en la 016.
--
-- Se agregan los CUATRO vínculos y no sólo padre y madre, que es lo que se
-- pidió: una receptora o un dador de otro criadero es exactamente el mismo
-- caso, y dejar dos vínculos con salida y dos sin ella obliga a una segunda
-- migración en cuanto alguien cargue un embrión comprado.
--
-- ⚠️ ORDEN DE APLICACIÓN: correr ANTES (o junto con) el deploy del front, como
-- las anteriores. Acá el riesgo es menor —son columnas nuevas y nadie las lee
-- todavía—, pero el front nuevo las escribe y contra una base sin migrar el
-- INSERT falla entero.

ALTER TABLE caballos
  ADD COLUMN IF NOT EXISTS padre_nombre     TEXT,
  ADD COLUMN IF NOT EXISTS madre_nombre     TEXT,
  ADD COLUMN IF NOT EXISTS receptora_nombre TEXT,
  ADD COLUMN IF NOT EXISTS dador_nombre     TEXT;

-- Un vínculo es un id O un nombre, nunca los dos. El front lo resuelve antes de
-- mandar (ver `resolverVinculo()` en src/genealogia.ts), pero el front no es
-- una garantía: una carga masiva o una RPC futura no pasan por él. Mismo
-- criterio que el CHECK de dos columnas de `tipo` en la 016.
ALTER TABLE caballos DROP CONSTRAINT IF EXISTS caballos_genealogia_check;
ALTER TABLE caballos
  ADD CONSTRAINT caballos_genealogia_check CHECK (
    (padre_id     IS NULL OR padre_nombre     IS NULL)
    AND (madre_id     IS NULL OR madre_nombre     IS NULL)
    AND (receptora_id IS NULL OR receptora_nombre IS NULL)
    AND (dador_id     IS NULL OR dador_nombre     IS NULL)
  );

COMMENT ON COLUMN caballos.padre_nombre IS
  'Nombre del padre cuando NO es un animal de este campo (está en otro haras, '
  'se compró la madre preñada, etc.). Excluyente con padre_id: un CHECK impide '
  'que estén los dos, porque serían dos fuentes para el mismo dato.';

COMMENT ON COLUMN caballos.madre_nombre IS
  'Nombre de la madre cuando NO es un animal de este campo. Excluyente con '
  'madre_id.';

COMMENT ON COLUMN caballos.receptora_nombre IS
  'Nombre de la receptora cuando NO es un animal de este campo. Excluyente con '
  'receptora_id.';

COMMENT ON COLUMN caballos.dador_nombre IS
  'Nombre del dador cuando NO es un animal de este campo. Excluyente con '
  'dador_id.';
