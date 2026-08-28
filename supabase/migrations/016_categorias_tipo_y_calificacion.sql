-- CabalData — Migración 016: la categoría se parte en cuatro ejes
--
-- Rediseño pedido por el veterinario (agosto 2026). Hasta acá `categoria`
-- mezclaba TRES preguntas distintas en una sola columna:
--
--   - qué ES el animal        → PADRILLO / CAPADO
--   - en qué ETAPA está       → POTRILLO / POTRANCA
--   - para qué SE USA         → YEGUA_RECEPTORA
--
-- Mezcladas, ninguna se puede contestar: un padrillo que entra en descanso no
-- tiene dónde decirlo sin dejar de ser padrillo, y una receptora preñada no
-- tiene dónde decir que es una cría de dos años. Se separan en cuatro columnas,
-- cada una con UNA pregunta:
--
--   sexo (ya existía, NO SE TOCA) → biología: MACHO / HEMBRA
--   tipo                          → qué es: PADRILLO / CAPADO / MANADA / RECEPTORA
--   categoria (enum reemplazado)  → en qué etapa está / en qué anda
--   estado_reproductivo           → cómo viene la yegua
--   calificacion                  → cuánto vale, de A (mejor) a E
--
-- ⚠️ `sexo` NO se convierte en PADRILLO/CAPADO aunque sean "el tipo de macho".
-- De `sexo` dependen las FK de genealogía —`padre_id` sólo puede apuntar a un
-- MACHO y `madre_id` a una HEMBRA—, y el front filtra los selects de padre y
-- madre con ese valor. Metiendo ahí el tipo, la genealogía entera se queda sin
-- criterio. Por eso el tipo va en columna propia AL LADO, y de yapa entran en
-- ella MANADA y RECEPTORA, que son exactamente lo mismo para las hembras.
--
-- ⚠️ ORDEN DE APLICACIÓN — IMPORTA, igual que la 012 y la 013: correr ANTES (o
-- junto con) el deploy del front. El CHECK de `caballos.categoria` sólo acepta
-- los valores que enumera, así que apenas la app empiece a mandar 'RECRIA'
-- contra una base sin migrar, CADA alta o edición falla con una violación de
-- CHECK. Al revés no rompe nada: la base migrada con el front viejo no puede
-- cargar categorías hasta que se despliegue.

-- ---------------------------------------------------------------------------
-- 1. Eventos que mueven al animal de etapa
-- ---------------------------------------------------------------------------
-- La categoría de una cría NO se calcula desde la fecha de nacimiento: la
-- cambia el EVENTO que registró alguien que estuvo ahí. Un potrillo no está
-- destetado porque cumplió seis meses, está destetado porque lo destetaron —
-- y en un campo eso pasa cuando pasa, no en la fecha del manual.
--
-- DESTETE y DOMA ya existían. Faltaban los dos saltos que no tenían evento
-- propio: entrar a recría y terminar la doma. Sin ellos, esas dos etapas sólo
-- se podían corregir a mano y quedaban sin rastro en el historial, que es
-- justamente lo que se lee dentro de seis meses.
--
-- SERVICIO es el tercero: es lo que deja a la yegua EN_SERVICIO. Sin él, ese
-- estado reproductivo no tenía forma de empezar.
ALTER TABLE eventos
  DROP CONSTRAINT IF EXISTS eventos_tipo_check;

ALTER TABLE eventos
  ADD CONSTRAINT eventos_tipo_check CHECK (tipo IN (
    'VACUNACION', 'DESPARASITACION', 'ECOGRAFIA',
    'TACTO', 'PREÑEZ', 'PARTO', 'SERVICIO',
    'DESTETE', 'INICIO_RECRIA', 'DOMA', 'FIN_DOMA',
    'TRATAMIENTO', 'HERRADO', 'DENTADO',
    'ENFERMEDAD', 'LESION', 'ALTA_MEDICA',
    'OTRO', 'BAJA', 'VENTA'
  ));

-- ---------------------------------------------------------------------------
-- 2. `categoria`: enum nuevo, y los valores viejos NO se mapean
-- ---------------------------------------------------------------------------
-- Ocho etapas, en dos grupos:
--
--   CRÍA     AL_PIE (0-6m) · DESTETE (6m-1,5a) · RECRIA (1,5-2,5a) · EN_DOMA (2,5-3,5a)
--   ADULTOS  NUEVO · TRAINING · TRABAJO · DESCANSO
--
-- Los rangos de edad son ORIENTATIVOS y no viven en la base: lo que mueve al
-- animal de etapa es el evento (ver arriba), no el almanaque. Anotarlos como
-- CHECK contra `fecha_nacimiento` sacaría de la categoría al animal que se
-- destetó tarde, que es un caso normal y no un error de carga.
--
-- Las ocho valen para los dos sexos. Se evaluó reservar las de adulto para los
-- machos —el pizarrón del veterinario las dibuja en una rama aparte de las
-- yeguas— y se descartó: una yegua también entra en training y también
-- descansa, y dejarla afuera obligaba a inventarle una categoría que no
-- existe. Lo que SÍ es exclusivo de la hembra es el estado reproductivo, que
-- va abajo en su propia columna.
--
-- La columna pasa a ser NULLABLE, que antes era NOT NULL. No es un
-- relajamiento: es el único lugar donde puede quedar un animal cargado con el
-- enum viejo. El front la sigue exigiendo en el alta (esquemaCaballo), así que
-- NULL no significa "se puede dejar vacía", significa "esto viene de antes del
-- rediseño y hay que revisarlo".
ALTER TABLE caballos
  DROP CONSTRAINT IF EXISTS caballos_categoria_check;

ALTER TABLE caballos
  ALTER COLUMN categoria DROP NOT NULL;

-- Los animales cargados con el enum viejo quedan en NULL, por decisión de Gero:
-- son de prueba y se borran. NO se mapean automáticamente a propósito — un
-- POTRILLO podía ser un al pie, un destete o una recría según su edad, y elegir
-- por él es fabricar un dato que después nadie puede distinguir de uno real.
-- Es la misma regla que ficha.ts: sin el dato para calcular una cifra, va un
-- guión y no un cero inventado.
UPDATE caballos
SET categoria = NULL
WHERE categoria IN (
  'PADRILLO', 'CAPADO', 'YEGUA', 'POTRILLO', 'POTRANCA', 'YEGUA_RECEPTORA'
);

ALTER TABLE caballos
  ADD CONSTRAINT caballos_categoria_check CHECK (categoria IS NULL OR categoria IN (
    'AL_PIE', 'DESTETE', 'RECRIA', 'EN_DOMA',
    'NUEVO', 'TRAINING', 'TRABAJO', 'DESCANSO'
  ));

COMMENT ON COLUMN caballos.categoria IS
  'En qué ETAPA está el animal. Cría: AL_PIE / DESTETE / RECRIA / EN_DOMA. '
  'Adulto: NUEVO / TRAINING / TRABAJO / DESCANSO. Las ocho valen para los dos '
  'sexos. Las de cría las mueve un EVENTO (ver efectoEnCategoria() en '
  'src/types.ts), las de adulto se cambian a mano. NULL = animal cargado antes '
  'de la migración 016, hay que revisarlo.';

-- ---------------------------------------------------------------------------
-- 3. `tipo`: qué ES el animal
-- ---------------------------------------------------------------------------
-- Lo que la categoría vieja sabía y la nueva no: si un macho está entero
-- (PADRILLO) o castrado (CAPADO), y si una yegua es de MANADA o RECEPTORA.
-- Es un dato estable —cambia una vez en la vida, cuando se castra— así que va
-- a mano y no por evento.
ALTER TABLE caballos
  ADD COLUMN IF NOT EXISTS tipo TEXT;

ALTER TABLE caballos
  DROP CONSTRAINT IF EXISTS caballos_tipo_check;

-- El CHECK cruza DOS columnas, así que va a nivel de tabla y no inline. Es la
-- única garantía de que un macho no quede marcado como RECEPTORA: el front lo
-- valida (TIPOS_POR_SEXO), pero el front no es una garantía —una carga masiva
-- o una RPC futura no pasan por él—. Mismo criterio que el guard de sexo
-- dentro de efectoEnCondicion().
ALTER TABLE caballos
  ADD CONSTRAINT caballos_tipo_check CHECK (
    tipo IS NULL
    OR (sexo = 'MACHO'  AND tipo IN ('PADRILLO', 'CAPADO'))
    OR (sexo = 'HEMBRA' AND tipo IN ('MANADA', 'RECEPTORA'))
  );

COMMENT ON COLUMN caballos.tipo IS
  'Qué ES el animal, aparte de en qué etapa está: PADRILLO / CAPADO para '
  'machos, MANADA / RECEPTORA para hembras. Reemplaza a lo que la categoría '
  'vieja decía de más. NO es el sexo: de `sexo` dependen las FK de genealogía '
  'y por eso esa columna no se tocó.';

-- ---------------------------------------------------------------------------
-- 4. `estado_reproductivo`: cómo viene la yegua
-- ---------------------------------------------------------------------------
-- Sale de `condiciones`, donde PREÑADA convivía con ENFERMO y LESIONADO. Ahí
-- estaba mal por dos motivos:
--
--   1. Las condiciones son un CONJUNTO libre —se pueden dar todas juntas— y
--      los tres estados reproductivos son EXCLUYENTES: una yegua no puede
--      estar vacía y preñada a la vez. En el array nada lo impedía.
--   2. Faltaban los otros dos. EN_SERVICIO y VACIA no son "condiciones" en el
--      sentido sanitario, y meterlas ahí le habría dado a la lista de badges
--      tres valores más que compiten con ENFERMO por el lugar visible.
--
-- `condiciones` se queda con lo sanitario, que es un conjunto de verdad: una
-- yegua preñada se enferma sin dejar de estar preñada, y eso ahora se lee en
-- dos columnas en vez de en una sola mezclada.
ALTER TABLE caballos
  ADD COLUMN IF NOT EXISTS estado_reproductivo TEXT;

ALTER TABLE caballos
  DROP CONSTRAINT IF EXISTS caballos_estado_reproductivo_check;

ALTER TABLE caballos
  ADD CONSTRAINT caballos_estado_reproductivo_check CHECK (
    estado_reproductivo IS NULL
    OR (sexo = 'HEMBRA' AND estado_reproductivo IN ('EN_SERVICIO', 'VACIA', 'PREÑADA'))
  );

-- Las preñeces ya cargadas se traen ANTES de sacar el valor del array. Los
-- animales viejos se van a borrar igual, pero la migración no puede depender de
-- eso: si mañana se corre sobre un campo real, este UPDATE es lo único que
-- impide perder qué yeguas estaban preñadas.
UPDATE caballos
SET estado_reproductivo = 'PREÑADA'
WHERE 'PREÑADA' = ANY (condiciones)
  AND sexo = 'HEMBRA'
  AND estado_reproductivo IS NULL;

COMMENT ON COLUMN caballos.estado_reproductivo IS
  'Sólo hembras: EN_SERVICIO / VACIA / PREÑADA. EXCLUYENTES entre sí, por eso '
  'es una columna y no un valor más del array `condiciones`. La escribe el '
  'front a partir de los eventos (efectoEnEstadoReproductivo() en '
  'src/types.ts). NULL = todavía no se sabe, que NO es lo mismo que VACIA.';

-- ---------------------------------------------------------------------------
-- 5. `condiciones` se queda sin PREÑADA
-- ---------------------------------------------------------------------------
-- Se saca del array después del UPDATE de arriba. Dejarla en los dos lados era
-- la peor opción: dos fuentes para el mismo dato terminan diciendo cosas
-- distintas y la ficha muestra una y el filtro la otra.
UPDATE caballos
SET condiciones = array_remove(condiciones, 'PREÑADA')
WHERE 'PREÑADA' = ANY (condiciones);

ALTER TABLE caballos
  DROP CONSTRAINT IF EXISTS caballos_condiciones_check;

-- Misma forma que en la 014: `<@` valida los valores y la suma de CASE prohíbe
-- repetidos sin subconsulta (un CHECK de Postgres no las admite, error 0A000).
-- Al bajar de tres condiciones a dos hay que sacar el término de PREÑADA de
-- LOS DOS lados — que es exactamente la advertencia que dejó la 014.
ALTER TABLE caballos
  ADD CONSTRAINT caballos_condiciones_check CHECK (
    condiciones <@ ARRAY['ENFERMO', 'LESIONADO']::TEXT[]
    AND cardinality(condiciones) = (
      (CASE WHEN 'ENFERMO'   = ANY (condiciones) THEN 1 ELSE 0 END)
      + (CASE WHEN 'LESIONADO' = ANY (condiciones) THEN 1 ELSE 0 END)
    )
  );

COMMENT ON COLUMN caballos.condiciones IS
  'Estado SANITARIO de hoy: cualquier combinación de ENFERMO / LESIONADO. '
  'Array VACÍO (no NULL) = sin novedad. La preñez salió de acá en la 016 y '
  'vive en `estado_reproductivo`: las condiciones se acumulan y los estados '
  'reproductivos son excluyentes. NO reemplaza a `estado`, que es el ciclo de '
  'vida.';

-- ---------------------------------------------------------------------------
-- 6. `calificacion`: de A (mejor) a E
-- ---------------------------------------------------------------------------
-- Opcional a propósito, y es la segunda excepción a "todos los campos del alta
-- son obligatorios" después de las observaciones. El motivo es el mismo que
-- vale en todo el resto de la app: a un potrillo al pie nadie le puede poner
-- una A todavía, y forzar una calificación en el alta es garantizar que se
-- cargue cualquier cosa para poder pasar de pantalla. Un dato inventado es
-- peor que uno vacío, porque el que lo lee no puede distinguirlo.
--
-- Se guarda la LETRA y no un número. Es lo que dice el veterinario y lo que va
-- a leer: traducir a 1..5 obliga a recordar si el 1 es el mejor o el peor cada
-- vez que se mira la columna.
ALTER TABLE caballos
  ADD COLUMN IF NOT EXISTS calificacion TEXT;

ALTER TABLE caballos
  DROP CONSTRAINT IF EXISTS caballos_calificacion_check;

ALTER TABLE caballos
  ADD CONSTRAINT caballos_calificacion_check CHECK (
    calificacion IS NULL OR calificacion IN ('A', 'B', 'C', 'D', 'E')
  );

COMMENT ON COLUMN caballos.calificacion IS
  'Calidad del animal, de A (mejor) a E. Opcional: NULL = todavía no se '
  'calificó, que no es lo mismo que una E. Se edita a mano desde la ficha y '
  'no lleva historial (decisión de Gero, agosto 2026).';
