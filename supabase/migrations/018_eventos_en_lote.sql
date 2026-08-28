-- CabalData — Migración 018: la carga de eventos EN LOTE se puede reconocer
--
-- Desde la barra de selección de Hacienda se le puede registrar el MISMO evento
-- a muchos animales de una vez (`src/masivos.ts`). Cada uno de esos eventos es
-- una fila normal de `eventos` —así se ve en la ficha del animal, que es donde
-- corresponde—, pero las N filas son UN solo acto: una tarde de vacunación, un
-- tacto sobre la manada. Eso se marca dentro de `datos_extra`, que ya existía:
--
--   datos_extra.batch_id    → el uuid de la carga. Igual en las N filas.
--   datos_extra.batch_total → cuántos animales entraron. Sin esto, una carga a
--                             la que después se le borró un animal se lee como
--                             si siempre hubiera sido de los que quedan.
--   datos_extra.previo      → cómo estaba ESE animal justo antes (condiciones,
--                             estado reproductivo, categoría, estado, potrero).
--
-- ⚠️ `previo` es lo único que hace posible DESHACER una carga, y no se puede
-- reconstruir para atrás. Borrar los eventos saca la línea del historial, pero
-- deja al animal marcado como enfermo o cambiado de etapa sin nada que diga
-- cómo estaba antes. Por eso se escribe desde el primer día, aunque todavía no
-- lo lea nadie: cuanto antes empiece, menos cargas quedan afuera para siempre.
-- Todo flujo nuevo que inserte muchos eventos de una tiene que escribir los
-- tres, igual que en RodeoControl.
--
-- Esta migración NO agrega columnas: `eventos.datos_extra` es `jsonb` y ya
-- aceptaba todo esto. Lo único que agrega es el índice con el que se busca una
-- carga por su id — que es la consulta que van a hacer el "corregir esta carga"
-- y el "deshacer esta carga" cuando existan, y la que hoy ya sirve para mirar
-- desde el dashboard qué entró en una tanda.
--
-- Es PARCIAL (`WHERE ... IS NOT NULL`): la enorme mayoría de los eventos se
-- cargan de a uno desde la ficha y no tienen batch. Indexarlos a todos sería
-- pagar el índice entero para no encontrar nunca nada adentro.

CREATE INDEX IF NOT EXISTS eventos_batch_id_idx
  ON public.eventos ((datos_extra ->> 'batch_id'))
  WHERE datos_extra ->> 'batch_id' IS NOT NULL;
