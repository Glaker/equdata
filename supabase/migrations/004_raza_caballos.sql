-- EquData — Migración 004: raza de caballo
-- Columna de texto libre, nullable — no afecta caballos ya cargados.
-- No requiere cambios de RLS: la política caballos_acceso ya cubre la fila
-- completa vía tiene_acceso_a_campo(establecimiento_id).

ALTER TABLE caballos ADD COLUMN raza TEXT;
