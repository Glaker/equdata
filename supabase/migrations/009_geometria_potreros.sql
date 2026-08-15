-- 009 — Geometría de los potreros (mapa satelital)
--
-- Hasta ahora un potrero era un nombre y un número de hectáreas tipeado a mano.
-- Esta migración le agrega la FORMA: el polígono que el usuario dibuja sobre la
-- imagen satelital siguiendo el alambrado.
--
-- Por qué GeoJSON en `jsonb` y NO PostGIS
-- --------------------------------------
-- PostGIS está disponible en el proyecto (3.3.7) pero no instalado, y no hace
-- falta: hoy nadie hace consultas espaciales. Lo único que se calcula es la
-- superficie, y eso se resuelve en el cliente con `src/geo.ts` (función pura,
-- verificable con un script, sin round-trip a la base). Instalar PostGIS para
-- guardar un polígono que sólo se lee entero y se dibuja es peso muerto.
--
-- El día que aparezca una consulta que SÍ lo necesite —"¿en qué potrero cayó
-- este punto GPS?", "¿qué potreros lindan con este?"— el GeoJSON convierte a
-- `geometry` con un `ST_GeomFromGeoJSON(geometria)` sin perder un solo dato.
-- Guardarlo en el formato estándar desde el principio es justamente lo que deja
-- esa puerta abierta.

-- ---------------------------------------------------------------------------
-- 1. La forma del potrero
-- ---------------------------------------------------------------------------
-- GeoJSON Polygon: { "type": "Polygon", "coordinates": [[[lng, lat], ...]] }
--
-- OJO con el orden: el estándar GeoJSON es [longitud, latitud] — al revés de
-- como se dicen las coordenadas en Google Maps y al revés de lo que espera
-- Leaflet. `src/geo.ts` es el ÚNICO lugar que hace esa conversión, justamente
-- para que el resto de la app no tenga que acordarse.
--
-- NULL es un estado legítimo y esperado: un potrero cargado antes de esta
-- migración, o uno que el usuario prefiere no dibujar, sigue siendo un potrero
-- válido. La UI los muestra como "sin dibujar en el mapa", no como un error.
ALTER TABLE public.potreros
  ADD COLUMN IF NOT EXISTS geometria jsonb;

-- El CHECK es a propósito mínimo: sólo exige que si hay algo, sea un Polygon
-- de GeoJSON. Validar la geometría entera acá (anillos cerrados, mínimo de
-- vértices, rangos de lat/lng) duplicaría en SQL lo que ya valida `geo.ts`
-- antes de guardar, y las dos copias se desincronizarían con el tiempo.
ALTER TABLE public.potreros
  DROP CONSTRAINT IF EXISTS potreros_geometria_es_poligono;
ALTER TABLE public.potreros
  ADD CONSTRAINT potreros_geometria_es_poligono
  CHECK (geometria IS NULL OR geometria->>'type' = 'Polygon');

-- ---------------------------------------------------------------------------
-- 2. El color con el que se pinta en el mapa
-- ---------------------------------------------------------------------------
-- Con varios potreros dibujados uno al lado del otro, todos del mismo color se
-- leen como una sola mancha. El color lo elige el usuario de una paleta fija
-- (`COLORES_POTRERO` en `src/geo.ts`) y se guarda como el nombre del color, no
-- como un hexadecimal: así el día que se ajuste un tono, cambia en un solo
-- lugar y los potreros ya guardados lo toman solos.
--
-- NULL = "el que le toque por orden". La UI asigna uno de la paleta al crear,
-- así que en la práctica esto casi no se ve, pero un potrero sin color no es un
-- error: se dibuja con el primero de la paleta.
ALTER TABLE public.potreros
  ADD COLUMN IF NOT EXISTS color text;

-- ---------------------------------------------------------------------------
-- 3. Permisos
-- ---------------------------------------------------------------------------
-- La migración 008 revocó los default privileges, así que la regla del proyecto
-- es otorgar SIEMPRE de forma explícita. Acá no hace falta un GRANT nuevo
-- —los privilegios en Postgres son por TABLA y `potreros` ya los tiene, las
-- columnas nuevas los heredan— pero lo dejo escrito para el que venga a
-- copiar esta migración como molde: si en vez de columnas esto agregara una
-- TABLA o una FUNCIÓN, sin el GRANT explícito quedaría inalcanzable para la app.
--
-- Se re-afirma el estado esperado, que es inocuo y además documenta la
-- intención (`potreros` es de lectura y escritura para el usuario logueado;
-- `anon` no tiene nada, y la RLS de la migración 002 sigue siendo la que decide
-- QUÉ filas ve cada uno vía `tiene_acceso_a_campo`).
GRANT SELECT, INSERT, UPDATE, DELETE ON public.potreros TO authenticated;
REVOKE ALL ON public.potreros FROM anon;
