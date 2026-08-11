-- Corrección de datos: las ventas quedaron registradas como EGRESO.
--
-- QUÉ PASÓ
-- Hasta este cambio, useEventos.addEvento insertaba el movimiento automático
-- de caja con tipo 'EGRESO' fijo, sin mirar de qué evento venía. Un evento
-- VENTA con precio cargado generaba un GASTO por ese importe: el balance del
-- período quedaba mal por el DOBLE del precio de venta (falta el ingreso y
-- sobra el egreso).
--
-- POR QUÉ ESTE FILTRO Y NO SÓLO categoria = 'VENTA'
-- Los movimientos automáticos guardan `categoria` = tipo del evento y SIEMPRE
-- traen `caballo_id`. Los cargados a mano desde Caja guardan `caballo_id` en
-- NULL (ver useCaja.addMovimiento). Pedir `caballo_id IS NOT NULL` garantiza
-- que sólo se toquen las filas que generó el bug, y nunca un egreso que
-- alguien haya cargado a mano con la palabra "VENTA" por otro motivo.
--
-- Es idempotente: si se corre dos veces, la segunda no encuentra filas.

UPDATE caja
SET tipo = 'INGRESO'
WHERE tipo = 'EGRESO'
  AND categoria = 'VENTA'
  AND caballo_id IS NOT NULL;

-- Para revisar el impacto ANTES de aplicar, correr esto primero:
--
--   SELECT establecimiento_id, COUNT(*), SUM(monto)
--   FROM caja
--   WHERE tipo = 'EGRESO' AND categoria = 'VENTA' AND caballo_id IS NOT NULL
--   GROUP BY establecimiento_id;
