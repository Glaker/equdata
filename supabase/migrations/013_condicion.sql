-- CabalData — Migración 013: condición del animal + eventos de sanidad
--
-- Dos cosas que van juntas porque una escribe a la otra: los eventos nuevos
-- (ENFERMEDAD, LESION, ALTA_MEDICA) y la columna que dejan escrita.
--
-- ⚠️ ORDEN DE APLICACIÓN — IMPORTA, igual que en la 012:
-- correr ANTES (o junto con) el deploy del front. Apenas la app mande un
-- evento 'ENFERMEDAD' contra una base sin migrar, el INSERT falla con una
-- violación de CHECK; y el UPDATE de `condicion` falla con "column does not
-- exist". Al revés no rompe nada: la base migrada con el front viejo
-- simplemente no usa lo nuevo.

-- ---------------------------------------------------------------------------
-- 1. Tipos de evento nuevos
-- ---------------------------------------------------------------------------
-- ENFERMEDAD y LESION marcan al animal; ALTA_MEDICA lo desmarca. TRATAMIENTO
-- ya existía y NO cura a propósito: registra que se lo está atendiendo, y el
-- animal sigue enfermo hasta que haya un alta. Es la diferencia entre "lo
-- estoy atendiendo" y "ya está".
ALTER TABLE eventos
  DROP CONSTRAINT IF EXISTS eventos_tipo_check;

ALTER TABLE eventos
  ADD CONSTRAINT eventos_tipo_check CHECK (tipo IN (
    'VACUNACION', 'DESPARASITACION', 'ECOGRAFIA',
    'TACTO', 'PREÑEZ', 'PARTO', 'DESTETE',
    'DOMA', 'TRATAMIENTO', 'HERRADO', 'DENTADO',
    'ENFERMEDAD', 'LESION', 'ALTA_MEDICA',
    'OTRO', 'BAJA', 'VENTA'
  ));

-- ---------------------------------------------------------------------------
-- 2. La condición del animal
-- ---------------------------------------------------------------------------
-- Columna PROPIA, no un valor más de `caballos.estado`. `estado` es el ciclo
-- de vida (sigue acá / se vendió / se murió / se borró) y de él dependen el
-- soft-delete, el Historial de Bajas y `esCaballoActivo()` en el front:
-- metiendo 'ENFERMO' ahí adentro, un animal enfermo dejaría de contar como
-- hacienda activa, que es exactamente lo contrario de lo que pasa en el campo.
--
-- NULL es "sin novedad" (sano y vacía) y es el default: no se usa un valor
-- 'SANO' porque obligaría a rellenar los cientos de animales ya cargados con
-- una afirmación que nadie hizo. Ausencia de dato y "está sano" no son lo
-- mismo — misma regla que el guión de la ficha frente a un 0 fabricado.
--
-- Es UNA sola condición por animal: marcar enferma a una yegua preñada le
-- borra la preñez. El front lo avisa al guardar en vez de hacerlo en silencio.
-- El día que haga falta sostener las dos a la vez, lo que corresponde es
-- partir esto en dos columnas (sanitaria y reproductiva), NO agregar un valor
-- combinado tipo 'PREÑADA_ENFERMA': con valores combinados, cada estado nuevo
-- multiplica la lista.
ALTER TABLE caballos
  ADD COLUMN IF NOT EXISTS condicion TEXT;

ALTER TABLE caballos
  DROP CONSTRAINT IF EXISTS caballos_condicion_check;

ALTER TABLE caballos
  ADD CONSTRAINT caballos_condicion_check CHECK (
    condicion IS NULL OR condicion IN ('ENFERMO', 'LESIONADO', 'PREÑADA')
  );

COMMENT ON COLUMN caballos.condicion IS
  'Cómo está el animal HOY, aparte de si sigue en el campo: ENFERMO / '
  'LESIONADO / PREÑADA, o NULL cuando no hay novedad. La escribe el front a '
  'partir de los eventos (ver efectoEnCondicion() en src/types.ts). NO '
  'reemplaza a `estado`, que es el ciclo de vida.';

-- No hace falta otorgar permisos: son columnas de tablas que ya los tienen.
-- La migración 008 revocó los default privileges para OBJETOS nuevos (tablas,
-- funciones), no para columnas de una tabla existente — un GRANT a nivel tabla
-- alcanza a las columnas que se le agreguen después.
