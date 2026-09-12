-- 021 · Dos categorías de adulto más: REPRODUCCION y PASEO
--
-- Pedido de Gero (12/09/2026). Las dos son DESTINOS de adulto que hasta ahora
-- había que forzar dentro de TRABAJO: un padrillo afectado a la reproducción y
-- un caballo que se usa para andar no están en el mismo trabajo, y con los dos
-- adentro de la misma etiqueta no se podía contestar cuántos animales del campo
-- están destinados a reproducción — que es justo la pregunta que se hace en un
-- haras.
--
-- ⚠️ REPRODUCCION es la ETAPA (columna `categoria`), NO el estado reproductivo
-- ni el tipo. Son los cuatro ejes de la 016 y siguen separados: una yegua puede
-- estar en REPRODUCCION y además PREÑADA, y un PADRILLO sigue siendo padrillo
-- esté en reproducción, en training o en descanso.
--
-- Como en la 016 y en la 012, el CHECK se reemplaza entero en vez de agregarse
-- uno nuevo al lado: dos CHECK sobre la misma columna se leen como dos reglas
-- que hay que cruzar a mano para saber qué está permitido.
--
-- No hay UPDATE de datos: ningún animal cambia de categoría solo. Los que hoy
-- están en TRABAJO se pasan a mano desde Hacienda (la categoría de adulto se
-- cambia a mano y en lote, decisión de la 016), porque decidir por ellos cuál
-- de los tres destinos les corresponde es fabricar un dato que después nadie
-- puede distinguir de uno cargado de verdad.

ALTER TABLE caballos
  DROP CONSTRAINT IF EXISTS caballos_categoria_check;

ALTER TABLE caballos
  ADD CONSTRAINT caballos_categoria_check CHECK (categoria IS NULL OR categoria IN (
    'AL_PIE', 'DESTETE', 'RECRIA', 'EN_DOMA',
    'NUEVO', 'TRAINING', 'TRABAJO', 'REPRODUCCION', 'PASEO', 'DESCANSO'
  ));

COMMENT ON COLUMN caballos.categoria IS
  'En qué ETAPA está el animal. Cría: AL_PIE / DESTETE / RECRIA / EN_DOMA. '
  'Adulto: NUEVO / TRAINING / TRABAJO / REPRODUCCION / PASEO / DESCANSO. Las '
  'diez valen para los dos sexos. Las de cría las mueve un EVENTO (ver '
  'efectoEnCategoria() en src/types.ts), las de adulto se cambian a mano. '
  'NULL = animal cargado antes de la migración 016, hay que revisarlo.';
