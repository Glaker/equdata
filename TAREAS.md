# Backlog — EquData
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

### Grandes pendientes (arquitectura — orden de prioridad y conveniencia)

> A diferencia del resto de este archivo, esta lista no son tareas
> sueltas: son decisiones grandes que hay que pensar en el chat de
> Claude.ai antes de asignarlas, no arrancar directo en Claude Code.
> Reemplaza a la vieja sección "despues, ahora es inutil".

#### 1. Fix: límite de caballos por establecimiento — HECHO (2026-08-13)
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

#### 2. Sistema de planes y cobro real — EN CURSO
**Etapa 1 HECHA (14/08/2026).** Ver HECHO.md. Quedó la base: el plan se vence de
verdad, el bloqueo por campo funciona según el dueño, `suscripciones` es de sólo
lectura para el cliente (antes cualquiera se regalaba límites desde la consola),
la tabla `planes` existe vacía y está la vista "Mi Plan" con la card "Planes a
definir".

**Novedad importante que cambia el plan original:** RodeoControl **no usa
pasarela de pago**. Cobra por transferencia bancaria + comprobante subido por el
usuario + un panel donde el admin aprueba. O sea que MercadoPago **no es un
bloqueante** para empezar a facturar — se puede portar el circuito de
RodeoControl tal cual y dejar la pasarela para más adelante.

**Etapa 2 — lo que falta (en orden):**
1. **Definir los planes**: cuántos, con qué límites y a qué precio. Es lo único
   que hoy bloquea todo lo demás; sin precio no hay monto que transferir.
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

#### 4. Storage: mapa de potreros + fotos de caballos
- **Por qué van juntas:** comparten la misma infraestructura
  (bucket de Supabase Storage, políticas de acceso) — configurarlo
  una sola vez para las dos evita hacerlo dos veces por separado.
- **Mapa de potreros:** usa `imagen_mapa_url` (ya existe la
  columna), hoy PotrerosView es solo cards sin imagen de fondo.
- **Fotos de caballos:** deferida desde el arranque del proyecto
  por su complejidad — confirmar con Gero si sigue en pie o se
  descarta, no está en el radar reciente.
- **SUBIÓ DE PRIORIDAD (14/08/2026):** ya no es "cuando haya
  tiempo". La etapa 2 del punto 2 necesita un bucket para los
  comprobantes de pago, así que Storage pasó a ser prerrequisito
  parcial de facturar. Conviene configurarlo una sola vez para las
  tres cosas (comprobantes, mapa de potreros, fotos).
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

**Orden sugerido de ejecución (actualizado 14/08/2026):** 1 ✔ →
etapa 1 del 2 ✔ → **definir los planes** (es lo único que bloquea
todo lo demás) → 4 (Storage, ahora prerrequisito de los
comprobantes) → etapa 2 del 2 → 3.

El 3 (roles) sigue siendo autocontenido y puede ir en paralelo en
cualquier momento; conviene decidir junto con el 2 si el límite de
miembros invitados va atado al plan pago (probablemente sí).

#### Seguridad — RESUELTO el 14/08/2026 (migración 008)
TRUNCATE revocado en todas las tablas, `anon` sin ningún privilegio
en `public`, `search_path` fijo en todas las funciones y `EXECUTE`
revocado de `PUBLIC`. Ver HECHO.md. Auditoría de inyección SQL:
**no hay superficie** — ninguna función usa SQL dinámico.

**Leaked Password Protection: NO se puede activar hoy.** Chequea la
contraseña contra HaveIBeenPwned al registrarse, pero es una feature
de plan **Pro** y la organización está en **free** — el toggle no
aparece en el dashboard, no está escondido. Verificado por API:
`password_hibp_enabled = false`. Revisar cuando haya clientes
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

- LOGO Y NOMBRE de la marca/pagina ( urgente )
- mejoras funcionales/ esteticas: 
  (si no saben como mejorar una vista de un apartado le sacan captura 
  y le consultan a la ia, por fuera de la ia de la terminal por buenas practicas de disenio, etc.)
  - que todos los campos cuando das de alta un caballo sean OBLIGATORIOS.
  - Registro de actividad sea no solo el dia sino la hora, ver si se puede agregar mas filtros
  - AUDITORIA: que las ultimas actividades lleven 
        QUIEN LAS HIZO(ROL) FECHA Y HORA.
  - descargar un excel de la hacienda. 
  - sacar o mejorar el recuento de animales de arriba, mejorar el boton de nuevo animal 
  - mejorar las cards de los caballos, simualar que es una tabla, que tenga mas info y mas legible


- Filtro por tipo de evento en el historial de la Ficha: cuando un
  animal tiene muchos eventos cargados, poder filtrar por tipo
  (VACUNACION, TRATAMIENTO, etc.) usando el mismo enum TipoEvento
  que ya existe.

- Ficha individual en PDF: informes.ts/pdf.ts ya tiene el patrón
  armado para los informes generales — extenderlo a un PDF de un
  solo animal (útil para llevar a una feria o mostrarle a un
  comprador).

- QA de responsive: revisar cada vista en un celular real (no en
  el navegador achicado) y reportar lo que se vea mal — no es
  código, pero es tan valioso como el resto.

- Próximos partos en el dashboard (ver "a confirmar" arriba — necesita la fecha de servicio)
- Pasada de estética general (seguir skill equdata-diseno-y-estructura)
    mejorar (sigan el estilo de la pagina) los disenios por seccion para no hacer un pr grande 
- Limpiar los 2 errores de `no-explicit-any` que tienen roto `npm run lint`
- `CajaView` (líneas ~60 y ~103) todavía usa
  `new Date().toISOString()` para el default de fecha, que después de las 21hs
  precarga el día siguiente. Ya se arregló en el modal de eventos de
  `FichaCaballoView`; falta este.



