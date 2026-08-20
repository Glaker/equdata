-- CabalData — Migración 014: un animal puede tener VARIAS condiciones
--
-- Corrección de la 013, no un agregado. Ahí `caballos.condicion` guardaba UNA
-- sola, y eso resultó estar mal contra la realidad del campo: una yegua preñada
-- se enferma sin dejar de estar preñada. Con una sola columna, marcarle la
-- enfermedad le borraba la preñez — el dato más caro de perder en un haras.
--
-- Se pasa a un ARRAY y no a dos columnas (una sanitaria y una reproductiva),
-- que era el plan anotado en la 013. El motivo: dos columnas resuelven
-- "preñada + enferma" pero no "enferma + lesionada", que también pasa. El array
-- admite cualquier combinación sin volver a migrar la próxima vez.
--
-- Tampoco se usa un valor combinado tipo 'PREÑADA_ENFERMA': con valores
-- combinados, cada condición nueva multiplica la lista.
--
-- ⚠️ ORDEN DE APLICACIÓN — IMPORTA, igual que las anteriores: correr ANTES (o
-- junto con) el deploy del front.

ALTER TABLE caballos
  ADD COLUMN IF NOT EXISTS condiciones TEXT[] NOT NULL DEFAULT '{}';

-- Se traen las que hubiera cargadas con el modelo viejo. Es un no-op si nadie
-- llegó a usar la 013, pero va igual: la migración no puede depender de que
-- alguien recuerde si la usó o no.
UPDATE caballos
SET condiciones = ARRAY[condicion]
WHERE condicion IS NOT NULL
  AND condiciones = '{}';

ALTER TABLE caballos
  DROP CONSTRAINT IF EXISTS caballos_condiciones_check;

-- `<@` es "contenido en": todos los elementos tienen que ser válidos.
--
-- El segundo término prohíbe REPETIDOS — sin él, ['ENFERMO','ENFERMO'] pasaba y
-- la ficha dibujaba el badge dos veces. Está escrito como una suma de CASE y no
-- con el `SELECT DISTINCT unnest(...)` que pide el sentido común: **un CHECK de
-- Postgres no admite subconsultas** (error 0A000), así que la versión obvia ni
-- siquiera se puede crear. Contar cuántos de los tres valores aparecen y
-- exigir que sea igual al largo del array da lo mismo sin subconsulta, y se
-- puede hacer justamente porque los valores posibles son tres y están acá
-- enumerados. **Si se agrega una condición, hay que sumarla en los DOS lados.**
ALTER TABLE caballos
  ADD CONSTRAINT caballos_condiciones_check CHECK (
    condiciones <@ ARRAY['ENFERMO', 'LESIONADO', 'PREÑADA']::TEXT[]
    AND cardinality(condiciones) = (
      (CASE WHEN 'ENFERMO'   = ANY (condiciones) THEN 1 ELSE 0 END)
      + (CASE WHEN 'LESIONADO' = ANY (condiciones) THEN 1 ELSE 0 END)
      + (CASE WHEN 'PREÑADA'   = ANY (condiciones) THEN 1 ELSE 0 END)
    )
  );

COMMENT ON COLUMN caballos.condiciones IS
  'Cómo está el animal HOY, aparte de si sigue en el campo: cualquier '
  'combinación de ENFERMO / LESIONADO / PREÑADA. Array VACÍO (no NULL) = sin '
  'novedad. Un animal puede estar preñado y enfermo a la vez. La escribe el '
  'front a partir de los eventos (ver efectoEnCondicion() en src/types.ts). '
  'NO reemplaza a `estado`, que es el ciclo de vida.';

-- La columna vieja se va: dejar las dos es garantizar que en algún momento
-- digan cosas distintas. Al DROP no le importa que nadie la lea todavía —
-- ninguna versión desplegada del front la conoce.
ALTER TABLE caballos
  DROP CONSTRAINT IF EXISTS caballos_condicion_check;

ALTER TABLE caballos
  DROP COLUMN IF EXISTS condicion;
