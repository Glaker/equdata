-- ============================================================================
-- Pruebas de la migración 023: equipo, código del campo y permisos por rol.
-- Adaptadas de scripts/pruebas-codigo-campo.sql de RodeoControl (R97), sin la
-- parte del link (acá no existe).
--
--   Pegar entero en el SQL editor o en mcp execute_sql. Termina en un RAISE, así
--   que NO deja nada: el resultado es el mensaje del error, una línea PASA /
--   FALLA por prueba.
--
-- Usuarios de prueba (se crean como postgres):
--   D = dueño del campo A · M = ADMINISTRADOR de A · P = PEON de A · V = VETERINARIO de A
--   X, Y, Z = cuentas sin campo · W = dueño del campo B
--
-- Lo que NO prueba (no se puede en una sola transacción): dos entrar_con_codigo_campo
-- a la vez con el mismo código. Lo cubre el FOR UPDATE + usado = false re-evaluado.
-- ============================================================================
do $t$
declare
  D uuid := gen_random_uuid(); M uuid := gen_random_uuid(); P uuid := gen_random_uuid(); V uuid := gen_random_uuid();
  X uuid := gen_random_uuid(); Y uuid := gen_random_uuid(); Z uuid := gen_random_uuid(); W uuid := gen_random_uuid();
  A uuid; B uuid; pot uuid; cab uuid; lab uuid; labV uuid;
  out text := ''; j jsonb; cod text; cod2 text; n int; i int; e timestamptz;
begin
  -- ── Preparación (como postgres) ──────────────────────────────────────────────
  insert into auth.users(id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at, encrypted_password)
  select u, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', u::text || '@prueba.test',
         json_build_object('nombre', nom, 'apellido', 'Prueba')::jsonb, now(), now(), ''
  from (values (D, 'Duenio'), (M, 'Admin'), (P, 'Peon'), (V, 'Vete'), (X, 'X'), (Y, 'Y'), (Z, 'Z'), (W, 'W')) v(u, nom);
  insert into establecimientos(nombre, user_id) values ('Campo A', D) returning id into A;
  insert into establecimientos(nombre, user_id) values ('Campo B', W) returning id into B;
  insert into campo_miembros(establecimiento_id, user_id, rol, invitado_por)
  values (A, M, 'ADMINISTRADOR', D), (A, P, 'PEON', D), (A, V, 'VETERINARIO', D);
  insert into potreros(nombre, establecimiento_id) values ('Norte', A) returning id into pot;
  insert into caballos(nombre, sexo, establecimiento_id) values ('Trueno', 'MACHO', A) returning id into cab;

  -- ── C0 · permisos de base ────────────────────────────────────────────────────
  out := out || (case when has_function_privilege('anon', 'public.generar_codigo_campo(uuid,text)', 'EXECUTE')
                        or has_function_privilege('anon', 'public.entrar_con_codigo_campo(text)', 'EXECUTE')
                        or has_function_privilege('anon', 'public.es_admin_del_campo(uuid)', 'EXECUTE')
                        or has_function_privilege('anon', 'public.obtener_miembros_campo(uuid)', 'EXECUTE')
                      then 'FALLA' else 'PASA ' end) || ' C0a anon no ejecuta ninguna RPC nueva' || E'\n';
  out := out || (case when has_function_privilege('authenticated', 'public.generar_codigo_campo(uuid,text)', 'EXECUTE')
                       and has_function_privilege('authenticated', 'public.entrar_con_codigo_campo(text)', 'EXECUTE')
                       and has_function_privilege('authenticated', 'public.es_admin_del_campo(uuid)', 'EXECUTE')
                       and has_function_privilege('authenticated', 'public.obtener_miembros_campo(uuid)', 'EXECUTE')
                      then 'PASA ' else 'FALLA' end) || ' C0b authenticated ejecuta las RPC' || E'\n';
  out := out || (case when has_function_privilege('authenticated', 'public.sincronizar_caja_de_labor()', 'EXECUTE')
                        or has_function_privilege('authenticated', 'public.eventos_venta_solo_admin()', 'EXECUTE')
                      then 'FALLA' else 'PASA ' end) || ' C0c las funciones de trigger no se llaman sueltas' || E'\n';
  out := out || (case when has_table_privilege('authenticated', 'public.intentos_codigo_campo', 'SELECT,INSERT,UPDATE,DELETE')
                        or has_table_privilege('anon', 'public.intentos_codigo_campo', 'SELECT,INSERT,UPDATE,DELETE')
                      then 'FALLA' else 'PASA ' end) || ' C0d intentos_codigo_campo sin GRANTs' || E'\n';
  out := out || (case when has_table_privilege('authenticated', 'public.campo_invitaciones', 'INSERT')
                        or has_column_privilege('authenticated', 'public.campo_invitaciones', 'codigo', 'UPDATE')
                        or has_column_privilege('authenticated', 'public.campo_invitaciones', 'expires_at', 'UPDATE')
                        or has_table_privilege('authenticated', 'public.campo_miembros', 'INSERT')
                        or has_column_privilege('authenticated', 'public.campo_miembros', 'rol', 'UPDATE')
                      then 'FALLA' else 'PASA ' end) || ' C0e el cliente no inserta invitaciones ni miembros, ni cambia código, vencimiento o rol' || E'\n';

  -- ── C1 · generar: quién puede ────────────────────────────────────────────────
  perform set_config('request.jwt.claims', json_build_object('sub', P, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  out := out || (case when (select count(*) from establecimientos where id = A) = 1 then 'PASA ' else 'FALLA' end)
              || ' C1 CONTROL: la sesión impersonada es real (el peón ve su campo)' || E'\n';
  begin perform generar_codigo_campo(A, 'PEON'); out := out || E'FALLA C1a un PEON generó un código\n';
  exception when insufficient_privilege then out := out || E'PASA  C1a PEON: 42501\n'; end;
  perform set_config('request.jwt.claims', json_build_object('sub', V, 'role', 'authenticated')::text, true);
  begin perform generar_codigo_campo(A, 'PEON'); out := out || E'FALLA C1b un VETERINARIO generó un código\n';
  exception when insufficient_privilege then out := out || E'PASA  C1b VETERINARIO: 42501\n'; end;
  perform set_config('request.jwt.claims', json_build_object('sub', X, 'role', 'authenticated')::text, true);
  begin perform generar_codigo_campo(A, 'ADMINISTRADOR'); out := out || E'FALLA C1c un ajeno generó un código\n';
  exception when insufficient_privilege then out := out || E'PASA  C1c ajeno: 42501\n'; end;
  perform set_config('request.jwt.claims', json_build_object('sub', M, 'role', 'authenticated')::text, true);
  begin perform generar_codigo_campo(A, 'DUENO'); out := out || E'FALLA C1d rol inventado\n';
  exception when invalid_parameter_value then out := out || E'PASA  C1d rol DUENO: 22023\n'; end;
  begin perform generar_codigo_campo(A, 'CUIDADOR'); out := out || E'FALLA C1e rol viejo CUIDADOR aceptado\n';
  exception when invalid_parameter_value then out := out || E'PASA  C1e rol viejo CUIDADOR: 22023\n'; end;
  begin perform generar_codigo_campo(B, 'PEON'); out := out || E'FALLA C1f el admin de A generó en B\n';
  exception when insufficient_privilege then out := out || E'PASA  C1f admin de A en campo B: 42501\n'; end;

  j := generar_codigo_campo(A, 'PEON');
  cod := j ->> 'codigo'; e := (j ->> 'expira')::timestamptz;
  out := out || (case when (j ->> 'ok')::boolean and cod ~ '^[0-9]{6}$' then 'PASA ' else 'FALLA' end)
              || ' C1g el ADMINISTRADOR genera 6 dígitos (' || coalesce(j::text, '') || ')' || E'\n';
  out := out || (case when e between now() + interval '47 hours 59 minutes' and now() + interval '48 hours 1 minute'
                      then 'PASA ' else 'FALLA' end) || ' C1h vence en 48 h' || E'\n';
  out := out || (case when exists (select 1 from campo_invitaciones where codigo = cod and creado_por = M and rol = 'PEON' and establecimiento_id = A)
                      then 'PASA ' else 'FALLA' end) || ' C1i el admin lo ve en su SELECT con creado_por = él' || E'\n';

  -- ── C2 · el cliente no escribe códigos (oráculo del índice único) ──────────
  begin insert into campo_invitaciones(establecimiento_id, rol, creado_por, codigo) values (A, 'PEON', M, '123456');
        out := out || E'FALLA C2a el admin insertó un código elegido a mano\n';
  exception when insufficient_privilege then out := out || E'PASA  C2a INSERT: permission denied\n'; end;
  begin update campo_invitaciones set codigo = '123456' where codigo = cod;
        out := out || E'FALLA C2b el admin cambió el código\n';
  exception when insufficient_privilege then out := out || E'PASA  C2b UPDATE de codigo: permission denied\n'; end;
  begin update campo_invitaciones set expires_at = now() + interval '1 year' where codigo = cod;
        out := out || E'FALLA C2c el admin estiró el vencimiento\n';
  exception when insufficient_privilege then out := out || E'PASA  C2c UPDATE de expires_at: permission denied\n'; end;
  perform set_config('request.jwt.claims', json_build_object('sub', P, 'role', 'authenticated')::text, true);
  out := out || (case when (select count(*) from campo_invitaciones where establecimiento_id = A) = 0 then 'PASA ' else 'FALLA' end)
              || ' C2d el PEON no ve los códigos del campo' || E'\n';

  -- ── C3 · entrar con el código ───────────────────────────────────────────────
  perform set_config('request.jwt.claims', json_build_object('sub', X, 'role', 'authenticated')::text, true);
  j := entrar_con_codigo_campo('12 34');
  out := out || (case when j ->> 'motivo' = 'formato' then 'PASA ' else 'FALLA' end) || ' C3a 4 números: formato (' || j::text || ')' || E'\n';
  perform set_config('request.jwt.claims', json_build_object('sub', D, 'role', 'authenticated')::text, true);
  j := entrar_con_codigo_campo(cod);
  out := out || (case when j ->> 'motivo' = 'es_dueno' then 'PASA ' else 'FALLA' end) || ' C3b el dueño con su código: es_dueno' || E'\n';
  perform set_config('request.jwt.claims', json_build_object('sub', P, 'role', 'authenticated')::text, true);
  j := entrar_con_codigo_campo(cod);
  out := out || (case when j ->> 'motivo' = 'ya_miembro' then 'PASA ' else 'FALLA' end) || ' C3c ya miembro: ya_miembro' || E'\n';
  perform set_config('request.jwt.claims', json_build_object('sub', X, 'role', 'authenticated')::text, true);
  out := out || (case when (select count(*) from establecimientos where id = A) = 0 then 'PASA ' else 'FALLA' end)
              || ' C3d CONTROL: antes de entrar, X no ve el campo A' || E'\n';
  j := entrar_con_codigo_campo(' ' || substr(cod, 1, 3) || '-' || substr(cod, 4) || ' ');
  out := out || (case when (j ->> 'ok')::boolean and j ->> 'rol' = 'PEON' and (j ->> 'establecimiento_id')::uuid = A
                      then 'PASA ' else 'FALLA' end) || ' C3e X entra con "482-913" como PEON de A (' || j::text || ')' || E'\n';
  out := out || (case when (select count(*) from establecimientos where id = A) = 1 then 'PASA ' else 'FALLA' end)
              || ' C3f X ahora ve el campo A' || E'\n';
  perform set_config('request.jwt.claims', json_build_object('sub', Y, 'role', 'authenticated')::text, true);
  j := entrar_con_codigo_campo(cod);
  out := out || (case when j ->> 'motivo' = 'codigo_invalido' then 'PASA ' else 'FALLA' end) || ' C3g código usado: codigo_invalido' || E'\n';

  -- ── C4 · revivir, anular, vencido ───────────────────────────────────────────
  perform set_config('request.jwt.claims', json_build_object('sub', M, 'role', 'authenticated')::text, true);
  begin update campo_invitaciones set usado = false where codigo = cod;
        out := out || E'FALLA C4a el admin revivió un código usado\n';
  exception when insufficient_privilege then out := out || E'PASA  C4a revivir (usado true → false): 42501\n'; end;
  cod2 := generar_codigo_campo(A, 'VETERINARIO') ->> 'codigo';
  update campo_invitaciones set usado = true where codigo = cod2 and usado = false;
  get diagnostics n = row_count;
  out := out || (case when n = 1 then 'PASA ' else 'FALLA' end) || ' C4b el admin anula un código' || E'\n';
  perform set_config('request.jwt.claims', json_build_object('sub', Y, 'role', 'authenticated')::text, true);
  j := entrar_con_codigo_campo(cod2);
  out := out || (case when j ->> 'motivo' = 'codigo_invalido' then 'PASA ' else 'FALLA' end) || ' C4c código anulado: codigo_invalido' || E'\n';
  reset role;
  delete from campo_invitaciones where codigo = '000777';
  insert into campo_invitaciones(establecimiento_id, rol, creado_por, codigo, expires_at, created_at)
  values (A, 'PEON', D, '000777', now() - interval '1 minute', now() - interval '49 hours');
  execute 'set local role authenticated';
  j := entrar_con_codigo_campo('000777');
  out := out || (case when j ->> 'motivo' = 'codigo_invalido' then 'PASA ' else 'FALLA' end) || ' C4d código vencido: codigo_invalido' || E'\n';
  perform set_config('request.jwt.claims', json_build_object('sub', D, 'role', 'authenticated')::text, true);
  perform generar_codigo_campo(A, 'PEON');
  reset role;
  out := out || (case when (select usado from campo_invitaciones where codigo = '000777' and establecimiento_id = A)
                      then 'PASA ' else 'FALLA' end) || ' C4e generar marca usados los vencidos (libera el número)' || E'\n';
  execute 'set local role authenticated';

  -- ── C5 · tope de intentos ───────────────────────────────────────────────────
  perform set_config('request.jwt.claims', json_build_object('sub', D, 'role', 'authenticated')::text, true);
  cod2 := generar_codigo_campo(A, 'PEON') ->> 'codigo';
  perform set_config('request.jwt.claims', json_build_object('sub', Z, 'role', 'authenticated')::text, true);
  for i in 1..5 loop
    j := entrar_con_codigo_campo(case when cod2 = '999999' then '999998' else '999999' end);
  end loop;
  begin perform count(*) from intentos_codigo_campo; out := out || E'FALLA C5a Z leyó la tabla de intentos\n';
  exception when insufficient_privilege then out := out || E'PASA  C5a la tabla de intentos no se lee: permission denied\n'; end;
  j := entrar_con_codigo_campo(cod2);
  out := out || (case when j ->> 'motivo' = 'demasiados_intentos' then 'PASA ' else 'FALLA' end)
              || ' C5b después de 5 fallidos, ni el código bueno entra: demasiados_intentos (' || j::text || ')' || E'\n';
  reset role;
  out := out || (case when (select count(*) from intentos_codigo_campo where user_id = Z) = 5 then 'PASA ' else 'FALLA' end)
              || ' C5c los 5 intentos quedaron guardados (no se deshicieron con el rechazo)' || E'\n';
  out := out || (case when (select usado from campo_invitaciones where codigo = cod2 and establecimiento_id = A) = false
                      then 'PASA ' else 'FALLA' end) || ' C5d el código bueno sigue vigente' || E'\n';
  execute 'set local role authenticated';

  -- ── C6 · tope de 20 códigos sin usar ────────────────────────────────────────
  perform set_config('request.jwt.claims', json_build_object('sub', D, 'role', 'authenticated')::text, true);
  select count(*) into n from campo_invitaciones where establecimiento_id = A and usado = false;
  for i in (n + 1)..20 loop perform generar_codigo_campo(A, 'PEON'); end loop;
  j := generar_codigo_campo(A, 'PEON');
  out := out || (case when j ->> 'motivo' = 'demasiados_codigos' then 'PASA ' else 'FALLA' end)
              || ' C6 con 20 sin usar: demasiados_codigos (' || j::text || ')' || E'\n';

  -- ── C7 · el equipo ──────────────────────────────────────────────────────────
  perform set_config('request.jwt.claims', json_build_object('sub', P, 'role', 'authenticated')::text, true);
  out := out || (case when (select count(*) from campo_miembros where establecimiento_id = A) = 1 then 'PASA ' else 'FALLA' end)
              || ' C7a el PEON ve sólo su propia membresía' || E'\n';
  out := out || (case when (select count(*) from obtener_miembros_campo(A)) = 0 then 'PASA ' else 'FALLA' end)
              || ' C7b obtener_miembros_campo al PEON: 0 filas' || E'\n';
  update campo_miembros set apodo = 'yo' where establecimiento_id = A and user_id = V;
  get diagnostics n = row_count;
  out := out || (case when n = 0 then 'PASA ' else 'FALLA' end) || ' C7c el PEON no cambia apodos' || E'\n';
  delete from campo_miembros where establecimiento_id = A and user_id = V;
  get diagnostics n = row_count;
  out := out || (case when n = 0 then 'PASA ' else 'FALLA' end) || ' C7d el PEON no saca a nadie' || E'\n';
  perform set_config('request.jwt.claims', json_build_object('sub', M, 'role', 'authenticated')::text, true);
  out := out || (case when (select count(*) from obtener_miembros_campo(A) where nombre = 'Vete' and apellido = 'Prueba') = 1
                       and (select count(*) from obtener_miembros_campo(A)) = 4
                      then 'PASA ' else 'FALLA' end) || ' C7e el ADMIN ve los 4 miembros con nombre y apellido' || E'\n';
  update campo_miembros set apodo = 'El doc' where establecimiento_id = A and user_id = V;
  get diagnostics n = row_count;
  out := out || (case when n = 1 then 'PASA ' else 'FALLA' end) || ' C7f el ADMIN cambia un apodo' || E'\n';
  begin update campo_miembros set rol = 'ADMINISTRADOR' where establecimiento_id = A and user_id = P;
        out := out || E'FALLA C7g el admin cambió un rol por UPDATE directo\n';
  exception when insufficient_privilege then out := out || E'PASA  C7g UPDATE de rol: permission denied\n'; end;
  begin insert into campo_miembros(establecimiento_id, user_id, rol) values (A, Y, 'PEON');
        out := out || E'FALLA C7h el admin metió a alguien sin código\n';
  exception when insufficient_privilege then out := out || E'PASA  C7h INSERT directo en campo_miembros: permission denied\n'; end;
  delete from campo_miembros where establecimiento_id = A and user_id = X;
  get diagnostics n = row_count;
  out := out || (case when n = 1 then 'PASA ' else 'FALLA' end) || ' C7i el ADMIN saca a alguien del equipo' || E'\n';

  -- ── C8 · caja: el peón carga y no ve ────────────────────────────────────────
  perform set_config('request.jwt.claims', json_build_object('sub', P, 'role', 'authenticated')::text, true);
  insert into caja(establecimiento_id, fecha, tipo, categoria, monto, caballo_id) values (A, current_date, 'EGRESO', 'VACUNACION', 1000, cab);
  out := out || E'PASA  C8a el PEON inserta en caja (costo de un evento)\n';
  out := out || (case when (select count(*) from caja where establecimiento_id = A) = 0 then 'PASA ' else 'FALLA' end)
              || ' C8b el PEON no ve la caja' || E'\n';
  update caja set monto = 1 where establecimiento_id = A;
  get diagnostics n = row_count;
  out := out || (case when n = 0 then 'PASA ' else 'FALLA' end) || ' C8c el PEON no edita la caja' || E'\n';
  perform set_config('request.jwt.claims', json_build_object('sub', M, 'role', 'authenticated')::text, true);
  out := out || (case when (select count(*) from caja where establecimiento_id = A) = 1 then 'PASA ' else 'FALLA' end)
              || ' C8d el ADMIN ve la caja' || E'\n';

  -- ── C9 · labores ────────────────────────────────────────────────────────────
  perform set_config('request.jwt.claims', json_build_object('sub', V, 'role', 'authenticated')::text, true);
  insert into labores(potrero_id, establecimiento_id, fecha, actividad, costo, creado_por)
  values (pot, A, current_date, 'FUMIGADA', 0, V) returning id into labV;
  perform set_config('request.jwt.claims', json_build_object('sub', P, 'role', 'authenticated')::text, true);
  begin insert into labores(potrero_id, establecimiento_id, fecha, actividad, costo, creado_por)
        values (pot, A, current_date, 'SIEMBRA', 0, V);
        out := out || E'FALLA C9a el PEON firmó una labor a nombre del vete\n';
  exception when insufficient_privilege then out := out || E'PASA  C9a firmar a nombre de otro: rechazado\n'; end;
  insert into labores(potrero_id, establecimiento_id, fecha, actividad, costo, creado_por)
  values (pot, A, current_date, 'SIEMBRA', 5000, P) returning id into lab;
  insert into caja(establecimiento_id, fecha, tipo, categoria, monto, labor_id) values (A, current_date, 'EGRESO', 'SIEMBRA', 5000, lab);
  update labores set costo = 7000, detalle = 'Avena' where id = lab;
  get diagnostics n = row_count;
  out := out || (case when n = 1 then 'PASA ' else 'FALLA' end) || ' C9b el PEON edita su labor' || E'\n';
  update labores set detalle = 'otra cosa' where id = labV;
  get diagnostics n = row_count;
  out := out || (case when n = 0 then 'PASA ' else 'FALLA' end) || ' C9c el PEON no edita la labor del vete' || E'\n';
  delete from labores where id = lab;
  get diagnostics n = row_count;
  out := out || (case when n = 0 then 'PASA ' else 'FALLA' end) || ' C9d el PEON no borra labores (ni la suya)' || E'\n';
  reset role;
  out := out || (case when (select count(*) from caja where labor_id = lab) = 1
                       and (select monto from caja where labor_id = lab) = 7000
                       and (select detalle from caja where labor_id = lab) = 'Avena'
                      then 'PASA ' else 'FALLA' end) || ' C9e el trigger actualizó el gasto, sin duplicarlo' || E'\n';
  execute 'set local role authenticated';
  update labores set costo = 0 where id = lab;
  reset role;
  out := out || (case when (select count(*) from caja where labor_id = lab) = 0 then 'PASA ' else 'FALLA' end)
              || ' C9f costo en cero borra el gasto' || E'\n';
  execute 'set local role authenticated';
  update labores set costo = 3000 where id = lab;
  reset role;
  out := out || (case when (select count(*) from caja where labor_id = lab) = 1 then 'PASA ' else 'FALLA' end)
              || ' C9g volver a ponerle costo crea el gasto que faltaba' || E'\n';
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', M, 'role', 'authenticated')::text, true);
  update labores set detalle = 'corregido por el admin' where id = labV;
  get diagnostics n = row_count;
  out := out || (case when n = 1 then 'PASA ' else 'FALLA' end) || ' C9h el ADMIN edita cualquier labor' || E'\n';
  delete from labores where id = lab;
  get diagnostics n = row_count;
  out := out || (case when n = 1 then 'PASA ' else 'FALLA' end) || ' C9i el ADMIN borra una labor' || E'\n';

  -- ── C10 · vender es de admin ────────────────────────────────────────────────
  perform set_config('request.jwt.claims', json_build_object('sub', P, 'role', 'authenticated')::text, true);
  begin insert into eventos(caballo_id, establecimiento_id, tipo, fecha_evento) values (cab, A, 'VENTA', current_date);
        out := out || E'FALLA C10a el PEON registró una VENTA\n';
  exception when insufficient_privilege then out := out || E'PASA  C10a VENTA del PEON: 42501\n'; end;
  insert into eventos(caballo_id, establecimiento_id, tipo, fecha_evento) values (cab, A, 'VACUNACION', current_date);
  out := out || E'PASA  C10b el PEON registra una vacunación\n';
  begin update eventos set tipo = 'VENTA' where caballo_id = cab and tipo = 'VACUNACION';
        out := out || E'FALLA C10c el PEON convirtió un evento en VENTA\n';
  exception when insufficient_privilege then out := out || E'PASA  C10c cambiar el tipo a VENTA: 42501\n'; end;
  perform set_config('request.jwt.claims', json_build_object('sub', M, 'role', 'authenticated')::text, true);
  insert into eventos(caballo_id, establecimiento_id, tipo, fecha_evento) values (cab, A, 'VENTA', current_date);
  out := out || E'PASA  C10d el ADMIN registra una VENTA\n';

  -- ── C11 · lo estructural sigue siendo del dueño ─────────────────────────────
  update establecimientos set nombre = 'Hackeado' where id = A;
  get diagnostics n = row_count;
  out := out || (case when n = 0 then 'PASA ' else 'FALLA' end) || ' C11 el ADMIN no edita el establecimiento' || E'\n';

  reset role;
  raise exception E'\n%', out;
end
$t$;
