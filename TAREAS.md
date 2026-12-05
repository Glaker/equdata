
vayan diorectamente abajo en tareas para arrancar, pero resumidamente, 
tienen que acomodar el disenio de la pagina en pc y movil.



# Backlog — CabalData
> Se actualiza seguido. A diferencia de CLAUDE.md (reglas estables), este
> archivo cambia todo el tiempo.
**Solo Gero:** ( pq no se puede compartir el acceso a supabase, igualmente gran parte de la bdd ya la hice )
- Cualquier cosa que necesita una migración nueva (`supabase/migrations/`):
  columna nueva, tabla nueva, cambio de constraint.
- Cambios de política RLS.
- Configuración de Supabase Storage (buckets, políticas de acceso).
- Cualquier tarea que en TAREAS.md diga gg

## Reglas para tomar una tarea
1. Avisar en el grupo qué se agarra
2. Rama: tu-nombre/lo-que-vas-a-hacer
3. Leer CLAUDE.md y la skill de diseño antes de tocar código
4. PRs chicos y seguidos
5. Avisar antes de tocar types.ts, hooks compartidos o supabase/migrations
6. una vez hecha la tarea ahcer un resumen chico en HECHO.md con la fecha de realizacion

## pendiente gero

> **NO QUEDAN MIGRACIONES PENDIENTES.** Las 010 a la 014 se aplicaron y
> verificaron el 20/08/2026 contra `badjjdcftdfjzigwnblg`:
>
> - `010` — `caballos.croquis` con su CHECK, y el bucket `croquis` **privado**
>   (5 MB, PNG/JPG/WEBP) con sus cuatro policies.
> - `011` — `caballos.potrero_desde` + el trigger. Los 4 animales con potrero
>   quedaron con fecha y ninguno sin potrero quedó con una. **Ojo: se le
>   corrigió el orden antes de aplicarla** (ver abajo).
> - `012` — el CHECK de `caballos.categoria` ya dice POTRANCA y la única
>   POTRILLA que había quedó migrada.
> - `013` — `caballos.condicion` y los tres tipos de evento nuevos.
>
> **Corrección hecha sobre la 011 antes de aplicarla:** el relleno de
> `potrero_desde` estaba DESPUÉS de crear el trigger, y el trigger lo anulaba.
> Es BEFORE UPDATE y, cuando el potrero no cambió, pisa `NEW.potrero_desde` con
> `OLD.potrero_desde` — que en ese momento es NULL. El UPDATE corría, no
> fallaba, no avisaba, y dejaba la columna en NULL para todos: la ficha habría
> mostrado un guión en "Días en potrero actual" para toda la hacienda, que es
> justo lo que la migración venía a resolver. Se movió el relleno antes del
> trigger.


### Grandes pendientes (arquitectura — orden de prioridad y conveniencia)

> A diferencia del resto de este archivo, esta lista no son tareas
> sueltas: son decisiones grandes que hay que pensar en el chat de
> Claude.ai antes de asignarlas, no arrancar directo en Claude Code.
> Reemplaza a la vieja sección "despues, ahora es inutil".

#### 1. Fix: límite de caballos por establecimiento — HECHO (2026-08-13), REVERTIDO (2026-12-05)
- **05/12/2026: el cupo pasó a ser el TOTAL de la cuenta** (migración 022,
  RPC `cupo_caballos`), al definirse los planes por tamaño de hacienda. Lo de
  abajo queda como historia.
- **Decisión tomada:** `limite_caballos` es POR ESTABLECIMIENTO, no
  la suma entre campos. Un plan de 3 campos × 50 admite 150 en
  total pero 50 en cada uno. No era un bug: era lo correcto.
- **Lo que sí se arregló:** sólo la hacienda ACTIVA ocupa cupo
  (vendidos y muertos son historial, no se cobran); el aviso de
  límite aparece al entrar al alta y no después de llenar el
  formulario; el default sin fila de suscripción pasó de un 10
  inventado al 20 real de la migración 001.
- **Sigue pendiente:** el límite se aplica sólo en el cliente. El
  enforcement real (trigger `BEFORE INSERT`) va con el punto 2,
  cuando el límite tenga plata atrás.

#### 2. Sistema de planes y cobro real — ETAPA 1 HECHA (2026-08-14), PLANES CARGADOS (2026-12-05)
**05/12/2026: los planes están definidos y cargados** (migración 022): Básico
$60.000 (50 · 1 campo), Pro $80.000 (100 · 3), Profesional $150.000 (300 · 7).
Mi Plan ya muestra la grilla y el pedido sale por WhatsApp/mail con el precio;
la activación sigue a mano. El punto 1 de la etapa 2 está hecho; siguen el 2,
el 3 y el 4.

**Etapa 1 HECHA y pusheada (14/08/2026).** Ver HECHO.md. Quedó la base: el plan
se vence de verdad, el bloqueo por campo funciona según el dueño, `suscripciones`
es de sólo lectura para el cliente (antes cualquiera se regalaba límites desde la
consola del navegador), la tabla `planes` existe vacía y está la vista "Mi Plan"
con la card "Planes a definir". Probado por Gero y andando.

> **EN PAUSA por decisión de Gero (14/08/2026): definir los planes queda para
> más adelante.** No hay apuro y no bloquea nada más — la app funciona entera
> con el plan de PRUEBA, y la etapa 1 ya dejó el mecanismo listo para el día
> que haya precios. Mientras tanto, activar o extender una cuenta se hace a
> mano desde el dashboard, que es lo que se venía haciendo igual.
>
> **Lo que NO hay que hacer mientras tanto:** cargar planes de mentira en la
> tabla `planes` "para probar". Apenas tenga una fila, la vista reemplaza la
> card "Planes a definir" por la grilla, y un precio inventado en pantalla
> termina en una transferencia por el monto equivocado.

**Novedad importante que cambia el plan original:** RodeoControl **no usa
pasarela de pago**. Cobra por transferencia bancaria + comprobante subido por el
usuario + un panel donde el admin aprueba. O sea que MercadoPago **no es un
bloqueante** para empezar a facturar — se puede portar el circuito de
RodeoControl tal cual y dejar la pasarela para más adelante.

**Etapa 2 — lo que falta, para cuando se retome (en orden):**
1. ~~**Definir los planes**~~ — HECHO 05/12/2026 (ver arriba). Original: cuántos, con
   qué límites y a qué precio. Sigue siendo el primer paso de esta etapa (sin
   precio no hay monto que transferir), pero ya no es lo próximo del proyecto.
   Cargarlos en la tabla `planes` (hoy vacía a propósito).
2. Portar de RodeoControl: `solicitudes_pago` + RLS por comando,
   `admins_plataforma` + `es_admin_plataforma()`, las RPCs
   `aprobar_solicitud_pago` / `rechazar_solicitud_pago`, `ModalSolicitudPago` y
   `PanelPagos`. **Necesita el bucket de Storage** (punto 4) para los
   comprobantes: conviene hacerlos juntos.
3. Enforcement server-side del límite de animales (trigger `BEFORE INSERT`). Hoy
   el límite se aplica sólo en el cliente.
4. Habilitar `pg_cron` y programar el job horario que sincroniza
   `suscripciones.estado`. Sin él la columna se desactualiza sola (es
   informativa, el candado real es la fecha, pero conviene). La extensión está
   disponible en el proyecto pero **no habilitada**.

Notas del contexto original que siguen valiendo:
- **Por qué es prioridad 1 en importancia:** es el objetivo de
  negocio original de todo el proyecto — "rentabilidad por mes
  con planes". Hoy `verificarLimite`/`verificarLimiteEstablecimientos`
  y `fecha_vencimiento` existen como mecanismo de enforcement, pero
  la única forma de subir un límite es Gero entrando a mano al
  dashboard de Supabase. No hay pasarela de pago, no hay upgrade
  self-service.
- **Por qué NO es lo primero en conveniencia:** requiere decisión
  externa (qué pasarela — MercadoPago es lo estándar en Argentina),
  webhooks, y estados de suscripción reales. Es el más grande de
  los cuatro. Definir el proveedor y el flujo ANTES de escribir
  ningún prompt para Claude Code — esto se piensa en el chat de
  arquitectura primero.
- **Depende de:** nada técnicamente, pero bloquea la razón de ser
  del proyecto hasta que exista.

#### 3. Roles (DUENO/VETERINARIO/CUIDADOR) + invitación de miembros
- **Por qué importa:** habilita el uso multiusuario real — hoy
  solo el DUEÑO puede hacer algo en un campo.
- **Por qué es conveniente hacerla pronto:** a diferencia del
  punto 2, es 100% autocontenida (Supabase + RLS + frontend),
  sin depender de ningún proveedor externo. Podría salir más
  rápido que el sistema de pagos aunque importe un poco menos.
- **Ya hay pensado:** el skill de diseño (sección 4, "Pendiente
  explícito") ya anotó que `caja` necesita RLS separado por
  comando — SELECT restringido a roles con acceso financiero,
  INSERT abierto a cualquier miembro para que un CUIDADOR pueda
  cargar un evento con costo sin ver el resto de los movimientos.
- **Depende de:** nada, pero conviene definir junto con el punto 2
  si el límite de miembros invitados también va a estar atado al
  plan pago (probablemente sí).

#### 4. Storage: comprobantes de pago + fotos de caballos
- **Por qué van juntas:** comparten la misma infraestructura
  (bucket de Supabase Storage, políticas de acceso) — configurarlo
  una sola vez para las dos evita hacerlo dos veces por separado.
- **Mapa de potreros: HECHO (14/08/2026) y NO necesitó Storage.**
  Se resolvió dibujando polígonos sobre satelital en vez de subir
  una imagen de croquis, así que guarda coordenadas y no archivos.
  La columna `imagen_mapa_url` quedó sin uso: si nadie la reclama,
  es candidata a borrarse en una migración futura. Ver HECHO.md.
- **Fotos de caballos:** deferida desde el arranque del proyecto
  por su complejidad — confirmar con Gero si sigue en pie o se
  descarta, no está en el radar reciente.
- **SUBIÓ DE PRIORIDAD (14/08/2026):** ya no es "cuando haya
  tiempo". La etapa 2 del punto 2 necesita un bucket para los
  comprobantes de pago, así que Storage pasó a ser prerrequisito
  parcial de facturar. Ahora son dos cosas y no tres (comprobantes
  y fotos): el mapa se resolvió sin Storage.
- **Depende de:** nada. Es Gero-only por la configuración de
  Storage (regla ya en CLAUDE.md).

#### 5. Decidir qué pasa con los ELIMINADOS (decisión de Gero, no de código)
- **Por qué aparece:** al arreglar el punto 1 quedó claro que hoy
  `ELIMINADO` es sólo un estado — el animal sigue en la tabla. La
  idea de borrarlos definitivamente "para no ocupar espacio"
  choca de frente con la regla de soft-delete de CLAUDE.md.
- **Lo que hay que decidir:** si un ELIMINADO se borra de verdad,
  qué pasa con lo que cuelga de él — sus eventos y sus movimientos
  de caja, que son justamente el historial que la regla protege.
  Un balance de 2025 que cambia porque alguien borró un animal en
  2027 es un balance roto.
- **Contexto para decidir:** el ahorro de espacio de una fila de
  caballo es despreciable; el cupo del plan ya no lo cuentan (fix
  del punto 1). O sea: hoy no hay ningún motivo técnico urgente
  para borrarlos. Si se decide borrar, es por otra razón y hay que
  escribirla.
- **Depende de:** nada, pero tocar esto sin decidirlo primero
  rompe la regla más vieja del proyecto.

---

**Orden sugerido de ejecución (actualizado 14/08/2026):**
1 ✔ → etapa 1 del 2 ✔ → **3 (roles)** → 4 (Storage) → etapa 2 del 2
(cobro), cuando se definan los planes.

**Por qué el 3 pasó a ser lo próximo:** con el cobro en pausa, es el
punto grande que más mueve la aguja y no depende de ninguna decisión
pendiente. Es 100% autocontenido (Supabase + RLS + frontend), sin
proveedores externos ni precios que definir, y habilita el uso
multiusuario real — que hoy no existe: `campo_miembros` y
`campo_invitaciones` tienen **cero filas**, y el flujo de aceptar
invitación ni siquiera está implementado en el cliente (la función
SQL `aceptar_invitacion` existe pero no la llama nadie).

Cuando se retome el 2, conviene decidir junto con el 3 si el límite
de miembros invitados va atado al plan pago (probablemente sí).

#### Seguridad — RESUELTO el 14/08/2026 (migración 008)
TRUNCATE revocado en todas las tablas, `anon` sin ningún privilegio
en `public`, `search_path` fijo en todas las funciones y `EXECUTE`
revocado de `PUBLIC`. Ver HECHO.md. Auditoría de inyección SQL:
**no hay superficie** — ninguna función usa SQL dinámico.

**Leaked Password Protection: NO se puede activar hoy.** Chequea la
contraseña contra HaveIBeenPwned al registrarse, pero es una feature
de plan **Pro** y la organización está en **free** — el toggle no
aparece en el dashboard, no está escondido. Verificado por API:
`password_hibp_enabled = false`. revisar cuando haya clientes
reales; con un solo usuario de prueba no justifica el upgrade.

**Contraseñas: se dejan en 6 caracteres** (decisión de Gero,
14/08/2026). `password_min_length = 6` en Supabase y `PASSWORD_MIN`
en `validaciones.ts`. **Los dos números son la misma decisión**: si
se sube uno solo, el usuario pasa la validación del formulario y
Supabase le rechaza el registro con un error en inglés que no le
dice nada. Si alguna vez se sube, que sea longitud y no exigir
símbolos: el perfil de usuario (gente mayor, celular a pleno campo)
responde a la complejidad anotando la contraseña en un papel.

**Regla nueva que hay que respetar de acá en adelante:** toda tabla
o función nueva tiene que otorgar permisos EXPLÍCITAMENTE a
`authenticated`. Ya no alcanza con crearla y confiar en el default
de Supabase, porque los default privileges quedaron revocados para
`anon` y para `PUBLIC` a propósito.



## TAREAS PARA ARRANCAR 

- Opción "Sin registro" en padre/madre/potrero del alta: hoy son obligatorios sin excepción, así que un establecimiento recién creado NO puede cargar su primer animal (no hay ningún caballo para elegir como padre). La salida es una opción explícita en el select, no aflojar la validación.

- **Campos del mockup de la ficha que necesitan datos que hoy no existen.** Se dejaron afuera a propósito en vez de inventarlos: **Estado reproductivo** (columna nueva en `caballos`), **Estado corporal** (idem, o un evento de condición corporal) y **"Responsable" de cada evento** con su avatar (`eventos` no guarda quién lo cargó — hace falta un `user_id`).

- Mejoras funcionales/ esteticas: 
  (si no saben como mejorar una vista de un apartado le sacan captura  y le consultan a la ia, por fuera de la ia de la terminal por buenas practicas de disenio, etc.)
 
  - Registro de actividad sea no solo el dia sino la hora, ver si se puede agregar mas filtros
  - AUDITORIA: FALTA ROL PERO ESO ES A FUTURO.
  - Mejorar la exportacion de excel


- QA de responsive: revisar cada vista en un celular real (no en el navegador achicado) y reportar lo que se vea mal 

- Próximos partos en el dashboard (ver "a confirmar" arriba — necesita la fecha de servicio)

- Pasada de estética general (seguir skill equdata-diseno-y-estructura) mejorar (sigan el estilo de la pagina) los disenios por seccion para no hacer un pr grande 
- Limpiar los 2 errores de `no-explicit-any` que tienen roto `npm run lint`
- `CajaView` (líneas ~60 y ~103) todavía usa
  `new Date().toISOString()` para el default de fecha, que después de las 21hs
  precarga el día siguiente. Ya se arregló en el modal de eventos de
  `FichaCaballoView`; falta este.



