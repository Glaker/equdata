-- Endurecimiento de permisos: TRUNCATE, rol `anon` y search_path de funciones.
--
-- No arregla ningún agujero explotable HOY. Cierra caminos de escalada: cosas
-- que son inofensivas mientras la única puerta a la base sea PostgREST, y que
-- dejan de serlo en cuanto aparezca otra (una función con SQL dinámico, una
-- conexión directa, una feature nueva de Supabase que exponga más superficie).
--
-- Auditoría previa (14/08/2026), para que no haya que repetirla:
--   · Las 8 funciones de `public` NO usan SQL dinámico. Cero `EXECUTE`, cero
--     `format()`, cero concatenación de strings dentro de una query. Todos los
--     valores viajan como variables ligadas de plpgsql. **La inyección de SQL
--     por esta vía es estructuralmente imposible**, no "poco probable".
--   · Ninguna vista ni hook consulta tablas sin sesión: `LoginView` y `useAuth`
--     sólo tocan `supabase.auth.*` (endpoint /auth/v1, que no usa el rol `anon`
--     para leer tablas). Por eso `anon` puede quedarse sin absolutamente nada.
--
-- Criterio de riesgo: a `authenticated` se le saca SÓLO lo que está probado que
-- no usa (TRUNCATE y una función de trigger). Todo lo demás queda intacto —
-- romperle el acceso a los usuarios reales sería mucho peor que el riesgo que
-- se está cerrando.


-- ---------------------------------------------------------------------------
-- 1. TRUNCATE: fuera de todas las tablas
-- ---------------------------------------------------------------------------
-- TRUNCATE vacía la tabla ENTERA y **no pasa por RLS**: Postgres aplica las
-- políticas a SELECT / INSERT / UPDATE / DELETE, no a TRUNCATE. Lo único que lo
-- gobierna es este privilegio. O sea que toda la RLS del proyecto —que impide
-- leer o borrar filas ajenas— no impedía vaciar la tabla completa.
--
-- Estaba concedido por el default de Supabase (que otorga ALL sobre cada tabla
-- nueva) en las nueve tablas del esquema, a `anon` y a `authenticated`.
--
-- No es explotable desde la app: PostgREST no emite TRUNCATE por ninguna ruta.
-- Se revoca igual porque no cuesta nada y elimina el peor final posible de
-- cualquier bug futuro: una inyección en una función `SECURITY INVOKER` correría
-- con los permisos de quien llama, y "leí una fila ajena" se convertiría en
-- "vaciaron la base".
REVOKE TRUNCATE ON ALL TABLES IN SCHEMA public FROM anon, authenticated;


-- ---------------------------------------------------------------------------
-- 2. `anon` se queda sin nada en `public`
-- ---------------------------------------------------------------------------
-- `anon` es el rol de quien NO inició sesión. Hasta acá tenía
-- DELETE/INSERT/SELECT/UPDATE sobre las nueve tablas, con la RLS como única
-- barrera.
--
-- Mientras las políticas estén bien escritas eso alcanza. El problema es que
-- convierte a la RLS en un punto único de falla: alcanza con que alguien
-- desactive RLS en una tabla para probar algo, o escriba una policy permisiva
-- de más, para que un visitante sin cuenta pase a poder leer o escribir. Con los
-- privilegios revocados hacen falta las dos cosas mal a la vez, no una.
--
-- Verificado que no rompe nada: ninguna pantalla consulta tablas antes del
-- login. El registro y el login van por /auth/v1, que no usa este rol.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon;
REVOKE USAGE ON SCHEMA public FROM anon;

-- Que las tablas y funciones FUTURAS tampoco le concedan nada. Sin esto, el
-- default de Supabase vuelve a otorgar ALL a `anon` en la próxima tabla que se
-- cree y este endurecimiento dura hasta la próxima migración.
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon;

-- Y que las tablas futuras no le den TRUNCATE a `authenticated`, por lo mismo:
-- si no, el punto 1 vale sólo para las tablas de hoy.
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE TRUNCATE ON TABLES FROM authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE TRUNCATE ON TABLES FROM authenticated;


-- ---------------------------------------------------------------------------
-- 3. La función de trigger no es una RPC
-- ---------------------------------------------------------------------------
-- `crear_suscripcion_al_registrarse` es SECURITY DEFINER y quedó expuesta en
-- /rest/v1/rpc/ como cualquier otra función. Llamarla directo fallaría igual
-- (Postgres no deja invocar una función de trigger fuera de un trigger), pero no
-- tiene por qué estar publicada: lo que no se expone no hay que analizarlo.
REVOKE ALL ON FUNCTION public.crear_suscripcion_al_registrarse() FROM anon, authenticated, public;

-- OJO — esto NO alcanza con revocarle a `anon`, y es el error fácil de cometer:
-- Postgres concede `EXECUTE` a **PUBLIC** (el pseudo-rol "todos") en cada
-- función nueva. `anon` no lo tiene por un grant propio, lo hereda de ahí, así
-- que un `REVOKE ... FROM anon` no le saca nada. Se ve en `proacl` como una
-- entrada sin grantee (`=X/postgres`).
--
-- Revocar de PUBLIC es seguro porque `authenticated` y `service_role` tienen
-- grant EXPLÍCITO en las ocho funciones (verificado en `pg_proc.proacl` antes de
-- correr esto): pierden la vía heredada y conservan la propia. Si alguna función
-- futura NO tuviera grant explícito, este REVOKE la dejaría inalcanzable — por
-- eso toda función nueva tiene que otorgar EXECUTE a quien la necesite de forma
-- explícita, nunca confiar en el default de PUBLIC.
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

-- `tiene_acceso_a_campo` NO se toca para `authenticated`: la usan las políticas
-- RLS de casi todas las tablas y revocarle el EXECUTE rompería la app entera.
-- Para `anon` ya quedó afuera, y no importa: sin privilegios sobre las tablas,
-- PostgREST le corta antes de llegar a evaluar ninguna policy.


-- ---------------------------------------------------------------------------
-- 4. `search_path` fijo en todas las funciones
-- ---------------------------------------------------------------------------
-- Una función sin `search_path` fijo resuelve los nombres que no están
-- calificados con el schema usando el search_path de QUIEN LA LLAMA. Si un
-- atacante logra anteponer un schema suyo, puede hacer que la función ejecute
-- SU versión de una tabla, un operador o una función — y si la función es
-- SECURITY DEFINER, eso corre con los permisos del dueño.
--
-- Las tres de acá son SECURITY INVOKER, así que no escalan solas. Pero
-- `sincronizar_estado_suscripcion` corre como trigger DENTRO de
-- `crear_suscripcion_al_registrarse`, que sí es SECURITY DEFINER: ahí el
-- search_path mutable deja de ser inofensivo. Las tres ya califican sus llamadas
-- con `public.`, así que esto es el segundo cerrojo, no el primero.
--
-- Es además lo que pide el linter de Supabase (`function_search_path_mutable`).
ALTER FUNCTION public.hoy_argentina() SET search_path = public;
ALTER FUNCTION public.suscripcion_estado_derivado(date) SET search_path = public;
ALTER FUNCTION public.sincronizar_estado_suscripcion() SET search_path = public;
