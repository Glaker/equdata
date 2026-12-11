-- 025 · Evento MOVIMIENTO: el animal pasa de un potrero a otro
--
-- Pedido de Gero (11/12/2026), sobre el relevamiento (M3: "movimiento" entre
-- los eventos). Hasta ahora cambiar de potrero sólo movía la columna
-- `caballos.potrero_id` y no dejaba nada en el historial: dentro de seis meses
-- no había forma de saber por dónde anduvo el animal.
--
-- Qué se guarda y dónde (sin columnas nuevas, como la 024):
--   · datos_extra → { potrero_origen_id, potrero_origen,
--                     potrero_destino_id, potrero_destino }
--     Los NOMBRES van copiados además de los ids: es un hecho histórico, como
--     `caja.caballo_nombre_en_momento`. Si el potrero cambia de nombre o se
--     borra, el historial sigue diciendo de dónde salió ese día.
--   · El evento además MUEVE al animal (caballos.potrero_id, y la parcela en
--     NULL). Eso lo hace el cliente con la regla de `efectoDeMovimiento()`, y
--     `potrero_desde` lo sigue escribiendo el trigger de la 011.
--
-- De paso, el DOMA suma el domador en `datos_extra.domador`: no necesita nada
-- de la base.
--
-- Como en la 016 y la 024, el CHECK se reemplaza entero.

ALTER TABLE eventos
  DROP CONSTRAINT IF EXISTS eventos_tipo_check;

ALTER TABLE eventos
  ADD CONSTRAINT eventos_tipo_check CHECK (tipo IN (
    'VACUNACION', 'DESPARASITACION', 'ECOGRAFIA', 'ANEMIA',
    'TACTO', 'PREÑEZ', 'PARTO', 'SERVICIO',
    'DESTETE', 'INICIO_RECRIA', 'DOMA', 'FIN_DOMA',
    'TRATAMIENTO', 'HERRADO', 'DENTADO', 'MOVIMIENTO',
    'ENFERMEDAD', 'LESION', 'ALTA_MEDICA',
    'OTRO', 'BAJA', 'VENTA'
  ));
