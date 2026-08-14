-- Planes, vencimiento de suscripción y cierre de la RLS de `suscripciones`.
--
-- Es la base del sistema de cobro (punto 2 del backlog), portada de RodeoControl.
-- NO incluye el circuito de pago (solicitudes, comprobantes, panel de admin): eso
-- necesita precios definidos y datos de cobro, y va en una migración posterior.
--
-- Lo que sí deja resuelto:
--   1. Un plan que se vence de verdad, con el estado DERIVADO de la fecha.
--   2. Que el cliente no pueda regalarse límites ni fechas.
--   3. El catálogo de planes como tabla (vacío a propósito: los planes no están
--      definidos todavía).


-- ---------------------------------------------------------------------------
-- 1. La fecha de hoy en Argentina
-- ---------------------------------------------------------------------------
-- El servidor de Supabase está en UTC. Con `CURRENT_DATE`, entre las 21:00 y la
-- medianoche de Argentina el servidor ya está en el día siguiente: una suscripción
-- que vence hoy se daría por vencida hasta 3 horas antes de tiempo, y el usuario
-- vería la app bloqueada la noche anterior al día que le corresponde.
--
-- Es el mismo problema que en el front resuelve `dayjs().format('YYYY-MM-DD')` en
-- vez de `new Date().toISOString()` (regla de CLAUDE.md), del lado del servidor.
CREATE OR REPLACE FUNCTION public.hoy_argentina()
RETURNS date
LANGUAGE sql
STABLE
AS $$
  SELECT (now() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date;
$$;

COMMENT ON FUNCTION public.hoy_argentina() IS
  'Fecha de hoy en hora argentina. Usar SIEMPRE en lugar de CURRENT_DATE: el servidor está en UTC y adelanta el día hasta 3 horas.';


-- ---------------------------------------------------------------------------
-- 2. `estado` es una LECTURA de `fecha_vencimiento`, no un dato que se setea
-- ---------------------------------------------------------------------------
-- Toda la regla vive acá y en ningún otro lado. No reimplementarla en una query,
-- en un componente ni en otra función: duplicarla es exactamente cómo las dos
-- copias se desincronizan y la columna empieza a mentir.
--
-- El día del vencimiento TODAVÍA CUENTA como activo (`<`, no `<=`): a alguien que
-- pagó hasta el 30 no se le corta el acceso el 30 a la mañana.
--
-- Sin fecha ⇒ ACTIVO. Es el caso de las cuentas anteriores a esta migración y de
-- cualquier cuenta que se marque como "sin vencimiento" a mano.
CREATE OR REPLACE FUNCTION public.suscripcion_estado_derivado(p_vencimiento date)
RETURNS text
LANGUAGE sql
STABLE
AS $$
  SELECT CASE
    WHEN p_vencimiento IS NULL THEN 'ACTIVO'
    WHEN p_vencimiento < public.hoy_argentina() THEN 'VENCIDO'
    ELSE 'ACTIVO'
  END;
$$;

-- STABLE y no IMMUTABLE, aunque el argumento sea el único input visible: el
-- resultado depende de qué día es hoy, así que la MISMA entrada devuelve cosas
-- distintas mañana. Marcarla IMMUTABLE dejaría que Postgres la constant-foldee y
-- congele el resultado dentro de un plan cacheado.
--
-- Corolario: no se puede usar en un índice ni en una `GENERATED ALWAYS AS ...
-- STORED` (Postgres exige inmutabilidad ahí). Por eso `estado` se mantiene con un
-- trigger y no con una columna generada.

CREATE OR REPLACE FUNCTION public.sincronizar_estado_suscripcion()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  -- Pisa SIEMPRE lo que haya mandado quien escribe. El default 'ACTIVO' de la
  -- columna y cualquier `SET estado = ...` futuro quedan como historia, no como
  -- fuente de verdad.
  NEW.estado := public.suscripcion_estado_derivado(NEW.fecha_vencimiento);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_suscripciones_estado_derivado ON public.suscripciones;
CREATE TRIGGER trg_suscripciones_estado_derivado
  BEFORE INSERT OR UPDATE ON public.suscripciones
  FOR EACH ROW EXECUTE FUNCTION public.sincronizar_estado_suscripcion();


-- ---------------------------------------------------------------------------
-- 3. Una fila por usuario
-- ---------------------------------------------------------------------------
-- `crearEstablecimiento` insertaba la fila desde el cliente sólo "si falta",
-- chequeando con un COUNT antes de insertar. Entre el COUNT y el INSERT hay una
-- ventana: dos altas simultáneas (dos pestañas, un doble click) dejaban dos filas.
-- Con dos filas, un `.single()` devuelve PGRST116 y el código lo interpreta como
-- "no hay suscripción" → cae al default más chico. El usuario ve un plan menor
-- que el que tiene, sin ningún error a la vista.
--
-- Se deduplica antes de poder crear la constraint: se conserva la fila de mayor
-- vencimiento (la más favorable al usuario), desempatando por `created_at`.
DELETE FROM public.suscripciones s
WHERE s.id <> (
  SELECT s2.id FROM public.suscripciones s2
  WHERE s2.user_id = s.user_id
  ORDER BY s2.fecha_vencimiento DESC NULLS FIRST, s2.created_at ASC
  LIMIT 1
);

ALTER TABLE public.suscripciones
  DROP CONSTRAINT IF EXISTS suscripciones_user_id_key;
ALTER TABLE public.suscripciones
  ADD CONSTRAINT suscripciones_user_id_key UNIQUE (user_id);


-- ---------------------------------------------------------------------------
-- 4. La cuenta nueva arranca con 30 días de prueba
-- ---------------------------------------------------------------------------
-- Hasta ahora `fecha_vencimiento` quedaba en NULL y la prueba no terminaba nunca.
--
-- El número vive en el DEFAULT de la columna y en `crear_suscripcion_al_registrarse`
-- abajo. Si cambia, cambia en los dos lugares (son la misma decisión).
ALTER TABLE public.suscripciones
  ALTER COLUMN fecha_vencimiento SET DEFAULT (public.hoy_argentina() + 30);


-- ---------------------------------------------------------------------------
-- 5. La suscripción la crea el SERVIDOR al registrarse, no el cliente
-- ---------------------------------------------------------------------------
-- Antes la creaba `crearEstablecimiento` con un INSERT desde el navegador. Eso
-- tiene dos problemas y el segundo es grave:
--   · El usuario que se registra y no crea un campo no tiene suscripción, así que
--     no hay nada que vencer.
--   · Para que el cliente pudiera insertarla hacía falta una policy de INSERT
--     sobre `suscripciones` — y con ella, cualquiera podía fabricarse una fila con
--     los límites y el vencimiento que quisiera.
--
-- Con el trigger, la fila existe desde el segundo cero y la tabla puede quedar sin
-- ninguna policy de escritura (paso 6).
CREATE OR REPLACE FUNCTION public.crear_suscripcion_al_registrarse()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.suscripciones (user_id, plan_nombre, fecha_vencimiento)
  VALUES (NEW.id, 'PRUEBA', public.hoy_argentina() + 30)
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_suscripcion ON auth.users;
CREATE TRIGGER on_auth_user_created_suscripcion
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.crear_suscripcion_al_registrarse();

-- Backfill: cualquier usuario que ya exista y no tenga fila. Sin esto, quien se
-- registró antes de esta migración y nunca creó un campo se queda sin suscripción
-- para siempre (el trigger sólo corre en el alta).
INSERT INTO public.suscripciones (user_id, plan_nombre, fecha_vencimiento)
SELECT u.id, 'PRUEBA', public.hoy_argentina() + 30
FROM auth.users u
WHERE NOT EXISTS (SELECT 1 FROM public.suscripciones s WHERE s.user_id = u.id);


-- ---------------------------------------------------------------------------
-- 6. La suscripción es de SÓLO LECTURA para el cliente
-- ---------------------------------------------------------------------------
-- Este es el punto que hace que el bloqueo por vencimiento signifique algo.
--
-- Hasta acá la tabla tenía `suscripciones_update` y `suscripciones_delete` con el
-- predicado `user_id = auth.uid()`. Con la clave publishable en el bundle, eso
-- alcanza para que cualquiera abra la consola y corra:
--
--     supabase.from('suscripciones')
--       .update({ limite_caballos: 99999, fecha_vencimiento: '2099-01-01' })
--       .eq('user_id', '<el suyo>')
--
-- y se regale el producto entero. También podía BORRAR su fila, que con el
-- fallback del cliente equivale a otro plan gratis.
--
-- Queda SÓLO la policy de SELECT. La escritura pasa a ser exclusivamente del
-- servidor: el trigger de alta (SECURITY DEFINER) y, cuando exista, la RPC de
-- aprobación de pagos. Gero sigue pudiendo cambiar límites desde el dashboard de
-- Supabase, que usa la service_role y no pasa por RLS.
--
-- NO volver a agregar una policy de escritura acá "para simplificar" algo.
DROP POLICY IF EXISTS suscripciones_insert ON public.suscripciones;
DROP POLICY IF EXISTS suscripciones_update ON public.suscripciones;
DROP POLICY IF EXISTS suscripciones_delete ON public.suscripciones;

-- TRUNCATE va en la misma lista aunque PostgREST no lo exponga: es la única
-- escritura que quedaba concedida y, a diferencia del resto, NO pasa por RLS.
-- Es un default de Supabase que está en todas las tablas del proyecto; acá se
-- saca porque ésta es la tabla de la que depende el cobro. Revisar el resto es
-- un pendiente aparte, anotado en TAREAS.md.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.suscripciones FROM authenticated, anon;


-- ---------------------------------------------------------------------------
-- 7. Catálogo de planes
-- ---------------------------------------------------------------------------
-- Nace VACÍA a propósito: los planes todavía no están definidos. La vista "Mi
-- Plan" detecta el catálogo vacío y muestra la card "Planes a definir" en lugar
-- de la grilla — nunca precios inventados de relleno, porque un precio de mentira
-- es una transferencia por el monto equivocado.
--
-- Cuando se definan, `precio_mensual` es la ÚNICA fuente del precio: ningún
-- componente puede volver a hardcodear un monto.
--
-- PRUEBA no va acá y no es un olvido: no se vende, no tiene precio y sus límites
-- los fija el trigger de alta.
CREATE TABLE IF NOT EXISTS public.planes (
  nombre                  text PRIMARY KEY,
  titulo                  text NOT NULL,
  -- Entero en pesos. Sin centavos: no existe un plan a $ 12.500,50.
  precio_mensual          integer NOT NULL CHECK (precio_mensual >= 0),
  limite_caballos         integer NOT NULL CHECK (limite_caballos > 0),
  limite_establecimientos integer NOT NULL CHECK (limite_establecimientos > 0),
  tagline                 text,
  -- Nombre de color de Mantine. La vista lo usa tal cual.
  color                   text NOT NULL DEFAULT 'teal',
  -- En qué orden se muestran, de menor a mayor. UNIQUE para que dos planes no
  -- puedan pelearse el mismo lugar y la grilla quede en un orden aleatorio.
  orden                   integer NOT NULL UNIQUE,
  created_at              timestamptz DEFAULT now()
);

ALTER TABLE public.planes ENABLE ROW LEVEL SECURITY;

-- Sólo lectura, para cualquier usuario logueado: el catálogo es público dentro de
-- la app (hay que poder ver los precios para decidir). Cambiar un precio se hace
-- desde el dashboard, igual que en RodeoControl.
DROP POLICY IF EXISTS planes_select_autenticado ON public.planes;
CREATE POLICY planes_select_autenticado ON public.planes
  FOR SELECT TO authenticated USING (true);

-- Supabase otorga todos los privilegios sobre cada tabla nueva por default: hay
-- que revocar explícitamente o la RLS es lo único que separa a un usuario de
-- editarse los precios.
REVOKE ALL ON public.planes FROM anon, authenticated;
GRANT SELECT ON public.planes TO authenticated;


-- ---------------------------------------------------------------------------
-- 8. La cuenta de desarrollo no se autobloquea
-- ---------------------------------------------------------------------------
-- `equ@data.com` es la cuenta con la que se prueba la app. El DEFAULT de 30 días
-- no la toca (ya tiene fila), pero su `fecha_vencimiento` estaba en NULL y ahora
-- se le pone una fecha explícita y lejana: así el camino "tiene fecha y está
-- vigente" queda ejercitado de verdad, en vez del caso NULL que saltea la lógica.
--
-- Para PROBAR el bloqueo, ponerle una fecha pasada desde el dashboard y recargar.
UPDATE public.suscripciones s
SET fecha_vencimiento = DATE '2099-12-31'
FROM auth.users u
WHERE u.id = s.user_id
  AND u.email = 'equ@data.com'
  AND s.fecha_vencimiento IS NULL;


-- ---------------------------------------------------------------------------
-- 9. Recalcular el estado de las filas que ya existían
-- ---------------------------------------------------------------------------
-- El trigger sólo corre cuando alguien escribe. Las filas anteriores conservan el
-- 'ACTIVO' del default, que puede no corresponder. Este UPDATE las pasa por el
-- trigger; el WHERE evita reescribir las que ya están bien.
UPDATE public.suscripciones
SET fecha_vencimiento = fecha_vencimiento
WHERE estado IS DISTINCT FROM public.suscripcion_estado_derivado(fecha_vencimiento);
