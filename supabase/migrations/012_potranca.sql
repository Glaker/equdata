-- CabalData — Migración 012: POTRILLA pasa a llamarse POTRANCA
--
-- Corrección de terminología, no un agregado: la categoría de la hembra joven
-- se dice POTRANCA. "Potrilla" estaba mal desde el schema inicial.
--
-- ⚠️ ORDEN DE APLICACIÓN — IMPORTA:
--
-- Esta migración tiene que correr ANTES (o junto con) el deploy del front. El
-- CHECK de `caballos.categoria` sólo acepta los seis valores que enumera, así
-- que apenas la app empiece a mandar 'POTRANCA' contra una base sin migrar,
-- CADA alta o edición de una hembra joven falla con una violación de CHECK.
-- Al revés no pasa nada: la base migrada con el front viejo simplemente no
-- puede crear potrancas hasta que se despliegue.

-- El CHECK es el que declara la tabla inline, así que Postgres le puso el
-- nombre por convención: {tabla}_{columna}_check.
ALTER TABLE caballos
  DROP CONSTRAINT IF EXISTS caballos_categoria_check;

-- Las filas primero: con el CHECK viejo caído, 'POTRANCA' todavía no sería
-- válida, y con el nuevo puesto no se podrían actualizar las que dicen
-- 'POTRILLA'. Por eso el UPDATE va en el medio de los dos.
UPDATE caballos
SET categoria = 'POTRANCA'
WHERE categoria = 'POTRILLA';

ALTER TABLE caballos
  ADD CONSTRAINT caballos_categoria_check CHECK (categoria IN (
    'PADRILLO', 'CAPADO', 'YEGUA', 'POTRILLO',
    'POTRANCA', 'YEGUA_RECEPTORA'
  ));

-- POTRILLA queda FUERA del CHECK a propósito, no como valor tolerado: si se
-- aceptaran los dos, el mismo animal se podría cargar de dos formas y los
-- conteos por categoría empezarían a dar distinto según quién lo cargó.

COMMENT ON COLUMN caballos.categoria IS
  'PADRILLO / CAPADO / POTRILLO para machos; YEGUA / POTRANCA / '
  'YEGUA_RECEPTORA para hembras. El reparto por sexo lo valida el front '
  '(CATEGORIAS_POR_SEXO en src/validaciones.ts).';
