-- CabalData — Migración 020: pelaje NOMENCLADO + datos propios del origen
--
-- Dos cambios que vienen juntos porque el segundo usa al primero.
--
-- 1) EL PELAJE DEJA DE SER TEXTO LIBRE
--
-- Era un TEXT sin lista: "Alazan", "alazán", "Alazán tostado" y "Al." son
-- cuatro pelajes distintos para la base y ninguno se puede contar, filtrar ni
-- comparar. El veterinario trabaja con una nomenclatura cerrada de once
-- pelajes, así que la columna pasa a ser una lista con CHECK.
--
-- Los valores ya cargados se traducen SÓLO si coinciden exactamente con uno de
-- los once (sin tildes y sin mayúsculas, el mismo criterio de
-- `normalizarTexto()` en el front). Lo que no coincide queda en NULL y no se
-- mapea a ojo: mismo criterio que la 012 con POTRILLA y que la 016 con las seis
-- categorías viejas — elegir por el usuario fabrica un dato que después nadie
-- puede distinguir de uno real. En pantalla un pelaje en NULL se lee "—", que
-- es lo cierto: falta cargarlo.
--
-- 2) EL ORIGEN DEL ANIMAL PASA A TENER DATOS PROPIOS
--
-- Hasta ahora "Embrión" y "Clon" sólo cambiaban qué vínculos genealógicos se
-- pedían (receptora, dador). Lo que hace falta registrar de verdad es otra cosa
-- (pedido de Gero):
--
--   * EMBRIÓN → número de receptora, de qué centro embrionario salió, el
--     pelaje de la receptora y observaciones.
--   * CLON    → de qué centro de clonación salió y observaciones.
--
-- El DADOR sale de los dos y padre/madre salen del embrión: no se cargaban
-- nunca y lo que se necesita es el dato de la receptora y del centro.
--
-- `centro_transferencia` YA EXISTÍA desde la 001 y nunca se había usado en
-- ninguna pantalla: se reusa para el centro de los dos orígenes (embrionario o
-- de clonación) en vez de agregar dos columnas que nunca conviven — el tipo de
-- origen es uno solo y ya dice cuál de los dos es.
--
-- Las columnas `dador_id` / `dador_nombre` NO se borran: el CHECK de la 017 las
-- cruza y un DROP arrastraría datos que hoy están vacíos pero que en otro campo
-- podrían no estarlo. Quedan sin usar y el front ya no las escribe.
--
-- ORDEN DE APLICACIÓN: correr ANTES del deploy del front. El formulario manda
-- el pelaje ya nomenclado y las tres columnas nuevas.

-- ---------------------------------------------------------------------------
-- 1. Pelaje nomenclado
-- ---------------------------------------------------------------------------

-- Los once, en el orden del dominio (no alfabético): es el que usa el
-- veterinario y el que va a ver en el desplegable.
--
-- Si mañana se agrega o se saca un pelaje hay que tocarlo acá Y en
-- `PELAJES` de src/types.ts — son espejo, igual que `estaVencida()` y
-- `suscripcion_estado_derivado()`.

-- Traducción de lo ya cargado. `translate` saca las tildes: no hay `unaccent`
-- instalado y para once valores no hace falta una extensión.
UPDATE caballos AS c
SET pelaje = m.valor
FROM (VALUES
  ('zaino',          'ZAINO'),
  ('zaino colorado', 'ZAINO_COLORADO'),
  ('alazan',         'ALAZAN'),
  ('tostado',        'TOSTADO'),
  ('tordillo',       'TORDILLO'),
  ('tobiano',        'TOBIANO'),
  ('overo',          'OVERO'),
  ('gateado',        'GATEADO'),
  ('lobuno',         'LOBUNO'),
  ('moro',           'MORO'),
  ('rosillo',        'ROSILLO')
) AS m(texto, valor)
WHERE c.pelaje IS NOT NULL
  AND lower(btrim(translate(c.pelaje, 'áéíóúüÁÉÍÓÚÜ', 'aeiouuAEIOUU'))) = m.texto;

-- Lo que no coincidió con ninguno queda SIN CARGAR. No se inventa: un
-- "Alazán tostado" podía ser un alazán o un tostado, y elegir por el usuario
-- deja un dato indistinguible de uno real.
UPDATE caballos
SET pelaje = NULL
WHERE pelaje IS NOT NULL
  AND pelaje NOT IN (
    'ZAINO', 'ZAINO_COLORADO', 'ALAZAN', 'TOSTADO', 'TORDILLO', 'TOBIANO',
    'OVERO', 'GATEADO', 'LOBUNO', 'MORO', 'ROSILLO'
  );

ALTER TABLE caballos DROP CONSTRAINT IF EXISTS caballos_pelaje_check;
ALTER TABLE caballos ADD CONSTRAINT caballos_pelaje_check CHECK (
  pelaje IS NULL OR pelaje IN (
    'ZAINO', 'ZAINO_COLORADO', 'ALAZAN', 'TOSTADO', 'TORDILLO', 'TOBIANO',
    'OVERO', 'GATEADO', 'LOBUNO', 'MORO', 'ROSILLO'
  )
);

COMMENT ON COLUMN caballos.pelaje IS
  'Pelaje nomenclado (lista cerrada de once). NULL = todavía no se cargó. '
  'Espejo de PELAJES en src/types.ts.';

-- ---------------------------------------------------------------------------
-- 2. Datos propios del origen
-- ---------------------------------------------------------------------------

-- El pelaje de la RECEPTORA, con la misma nomenclatura que el del animal: son
-- la misma clase de dato y tienen que poder compararse. Sólo tiene sentido en
-- un embrión, pero no lleva CHECK cruzado con `tipo_origen`: el front lo limpia
-- al cambiar de origen y un CHECK de dos columnas acá obligaría a ordenar los
-- UPDATE del cliente para no chocar contra él, que es exactamente el problema
-- que ya da `caballos_estado_reproductivo_check`.
ALTER TABLE caballos ADD COLUMN IF NOT EXISTS receptora_pelaje TEXT;

ALTER TABLE caballos DROP CONSTRAINT IF EXISTS caballos_receptora_pelaje_check;
ALTER TABLE caballos ADD CONSTRAINT caballos_receptora_pelaje_check CHECK (
  receptora_pelaje IS NULL OR receptora_pelaje IN (
    'ZAINO', 'ZAINO_COLORADO', 'ALAZAN', 'TOSTADO', 'TORDILLO', 'TOBIANO',
    'OVERO', 'GATEADO', 'LOBUNO', 'MORO', 'ROSILLO'
  )
);

-- Observaciones DEL ORIGEN, aparte de `notas`. No se mete todo en `notas`
-- porque son de cosas distintas: aquéllas son del animal y se leen en su ficha,
-- éstas son de cómo se originó y acompañan al centro y a la receptora. Con una
-- sola columna, corregir una pisaría la otra.
ALTER TABLE caballos ADD COLUMN IF NOT EXISTS origen_notas TEXT;

COMMENT ON COLUMN caballos.centro_transferencia IS
  'De qué centro salió: embrionario si tipo_origen = EMBRION, de clonación si '
  'CLON. Es uno solo porque el tipo de origen ya dice cuál.';
COMMENT ON COLUMN caballos.receptora_pelaje IS
  'Pelaje de la receptora (misma nomenclatura que caballos.pelaje). Sólo EMBRION.';
COMMENT ON COLUMN caballos.origen_notas IS
  'Observaciones del ORIGEN (embrión / clon). Distintas de caballos.notas, que '
  'son del animal.';

-- Sin GRANT nuevos: las columnas heredan los privilegios de la tabla, que la
-- 008 ya otorgó explícitamente a `authenticated`.
