# EquData

SaaS de gestión veterinaria para establecimientos equinos (haras, cabañas, campos de cría).

## Stack

- React 19 + TypeScript + Vite
- Mantine UI v7 (`@mantine/core`, `hooks`, `notifications`, `dates`, `charts`)
- Supabase (auth, Postgres con RLS, storage) — Project ID: `badjjdcftdfjzigwnblg`, región `sa-east-1`
- `@tabler/icons-react`, `recharts`, `dayjs`
- `zod` v4 — validación de formularios (ver `src/validaciones.ts`)
- `jspdf` + `jspdf-autotable` — informes descargables. **Siempre con `import()` dinámico**: pesan y no tienen por qué viajar en el bundle de alguien que nunca exporta.

## Arquitectura (no negociable)

1. **NUNCA un God Component.** `App.tsx` es un coordinador liviano: consume hooks, decide qué vista renderizar. Sin fetches directos, sin estado de datos — solo estado de UI (vista activa, navbar).
2. **Estado global en hooks custom** (`src/hooks/`), no en `App.tsx` ni en componentes.
3. **`src/types.ts` es la única fuente de tipos del dominio.** Toda interface compartida va ahí.
4. Vistas en `src/views/`, componentes reutilizables en `src/components/`.

## Estructura de carpetas

```
supabase/
  migrations/        # SQL versionado: 001 schema, 002 RLS, 003 RPCs,
                     # 004 raza, 005 corrección de ventas en caja,
                     # 006 eliminar_establecimiento,
                     # 007 planes + vencimiento + cierre RLS de suscripciones,
                     # 008 endurecer permisos,
                     # 009 geometría + color de potreros (mapa)
scripts/
  verificar-busqueda.ts      # ejercita src/busqueda.ts (ver Comandos)
  verificar-informes.ts      # ejercita src/informes.ts (ver Comandos)
  verificar-periodo.ts       # ejercita src/periodo.ts (ver Comandos)
  verificar-series.ts        # ejercita src/series.ts (ver Comandos)
  verificar-caja.ts          # ejercita tipoMovimientoDeEvento() (ver Comandos)
  verificar-sanidad.ts       # ejercita la lógica pura de src/sanidad.ts (ver Comandos)
  verificar-validaciones.ts  # ejercita src/validaciones.ts (ver Comandos)
  verificar-suscripcion.ts   # ejercita src/suscripcion.ts (ver Comandos)
  verificar-geo.ts           # ejercita src/geo.ts (ver Comandos)
src/
  hooks/
    useAuth.ts             # session, user, perfil, loading, recuperandoPassword,
                           # signIn/signOut/signUp, actualizarPerfil,
                           # cambiarEmail, enviarResetPassword, cambiarPassword
    useEstablecimientos.ts # establecimientos, rolesPorCampo, rolActual, campoId,
                           # crearEstablecimiento(userId, datos) — ÚNICA implementación
                           # del alta (crea la suscripción si falta),
                           # updateEstablecimiento, contarDependencias,
                           # eliminarEstablecimiento (RPC, nunca .delete())
    useCaballos.ts         # caballos, loading, fetchCaballos(establecimientoId)
    useEventos.ts          # eventos, loading, fetchEventos(caballoId), addEvento(payload), updateEstadoCaballo(caballoId, estado, detalle?)
    useAgenda.ts           # tareas, loading, fetchAgenda(establecimientoId), addTarea, toggleCompletado, deleteTarea
    useCaja.ts             # movimientos, loading, fetchMovimientos(establecimientoId), addMovimiento
    useActividad.ts        # items, loading, fetchActividad(establecimientoId) — altas + eventos + caja
                           # unificados. Cada item trae `etiqueta` (ALTA/VENTA/PARTO…), el tipo crudo
                           # que antes quedaba enterrado dentro de `titulo`
    usePotreros.ts         # potreros, loading, fetchPotreros(establecimientoId),
                           # addPotrero, updatePotrero, deletePotrero,
                           # updateGeometria(id, poligono, hectareas) — guarda sólo la
                           # forma, que es lo que edita el mapa sin formulario abierto
    useSanidad.ts          # eventosSanidad, fetchSanidad(establecimientoId) — sólo los eventos, NO los caballos
    useNotificaciones.ts   # avisos, noLeidas, fetchNotificaciones(campoId, userId), marcarTodasLeidas
    useSuscripcion.ts      # suscripcion (la del DUEÑO del campo activo), planes,
                           # cargarSuscripcion(ownerUserId), cargarPlanes()
                           # verificarLimite(establecimientoId) → { permitido, limite, actual }
                           # verificarLimiteEstablecimientos(userId) → mismo shape,
                           # contra los campos PROPIOS del usuario
  views/             # una vista por sección del navbar
  components/        # componentes reutilizables
  navegacion.ts      # VISTAS, DESTINOS, SECCIONES + colores de nav — fuente única
  types.ts           # TODOS los tipos del dominio + esCaballoActivo()
  busqueda.ts        # filtrado puro de la hacienda (texto + filtros)
  informes.ts        # filas, totales y textos de los informes — PURO, sin PDF
  series.ts          # agrupación mensual de la caja para el gráfico — PURO
  periodo.ts         # rangos de fecha (hoy / semana / mes / día) — PURO
  pdf.ts             # dibujo de los informes en A4. Único lugar del estilo
  formato.ts         # presentación y normalización de texto (formatoARS,
                     # normalizarTexto, soloDigitos, LABEL_CATEGORIA)
  sanidad.ts         # lógica pura de sanidad vencida + PLAZOS_SANIDAD
  suscripcion.ts     # vencimiento del plan (vencida / por vencer / vigente) — PURO
  geo.ts             # superficie, centro y encuadre de los potreros del mapa — PURO.
                     # Único lugar que traduce entre GeoJSON [lng,lat] y Leaflet [lat,lng]
  pago.ts            # CBU, alias, WhatsApp y mail de soporte — fuente única
  validaciones.ts    # esquemas Zod de TODOS los formularios + validar()
  supabase.ts        # cliente único de Supabase — NO TOCAR
  App.tsx            # coordinador liviano
  main.tsx           # MantineProvider + Notifications + estilos
```

`InicioView` es el dashboard (vista por defecto). No trae datos propios: compone
`useAgenda`, `useCaballos`, `useActividad` y `useSanidad` con un único
`Promise.all` y un solo gate de carga. Su forma en desktop son **dos columnas**:
a la izquierda lo que ya pasó (última actividad + gráfico de distribución), a la
derecha lo que viene (indicadores de sanidad y próxima tarea + tareas que
necesitan atención). En mobile se apila y **cambia el orden**: primero los
indicadores y las tareas, que es lo que se mira parado en el campo.

**Toda la app vive dentro de `components/LimiteDeError.tsx`** (en `main.tsx`, adentro
del `MantineProvider` porque la pantalla de error usa Mantine). Sin ese límite,
cualquier error de render deja la pantalla **completamente en blanco** —React
desmonta el árbol entero— y el usuario no puede distinguir "se rompió la app" de
"no hay internet", ni contar qué pasó. Con el límite, el peor caso muestra el
mensaje del error y un botón para recargar.

## Base de datos

Todas las tablas tienen RLS habilitado. El acceso multiusuario se centraliza en la
función SQL `tiene_acceso_a_campo(establecimiento_id)` (SECURITY DEFINER): devuelve
true si el usuario es dueño del establecimiento o miembro en `campo_miembros`.

| Tabla | Campos clave | Relaciones |
|---|---|---|
| `establecimientos` | nombre, renspa, user_id (dueño), imagen_mapa_url | user_id → auth.users |
| `caballos` | nombre, fecha_nacimiento, generacion, sexo (MACHO/HEMBRA), categoria (PADRILLO/CAPADO/YEGUA/POTRILLO/POTRILLA/YEGUA_RECEPTORA), pelaje, tipo_origen (NATURAL/EMBRION/CLON), centro_transferencia, domador, microchip, estado (ACTIVO/VENDIDO/MUERTO/ELIMINADO), detalle_baja, notas | padre_id, madre_id, receptora_id, dador_id → caballos (self-ref); establecimiento_id; potrero_id |
| `potreros` | nombre, hectareas, geometria JSONB (GeoJSON Polygon, CHECK sobre el `type`), color (nombre de la paleta, no un hex) | establecimiento_id |
| `eventos` | tipo (VACUNACION, DESPARASITACION, ECOGRAFIA, TACTO, PREÑEZ, PARTO, DESTETE, DOMA, TRATAMIENTO, HERRADO, DENTADO, OTRO, BAJA, VENTA), fecha_evento, descripcion, resultado, costo, datos_extra JSONB | caballo_id, establecimiento_id |
| `imagenes` | url, tipo (CROQUIS/FOTO/RADIOGRAFIA/ECOGRAFIA/OTRO), descripcion; CHECK: caballo_id o evento_id no nulos | caballo_id, evento_id, establecimiento_id |
| `agenda` | titulo, descripcion, fecha_programada, tipo, completado, dias_anticipacion | caballo_id (opcional), establecimiento_id |
| `caja` | fecha, tipo (INGRESO/EGRESO), categoria, detalle, monto, caballo_nombre_en_momento | establecimiento_id, caballo_id (SET NULL) |
| `suscripciones` | plan_nombre (default PRUEBA), estado (DERIVADO por trigger), fecha_vencimiento (default hoy+30), limite_caballos (20), limite_establecimientos (1); UNIQUE(user_id); **sólo SELECT** | user_id → auth.users |
| `planes` | nombre (PK), titulo, precio_mensual, limite_caballos, limite_establecimientos, tagline, color, orden (unique); **vacía a propósito**, sólo SELECT | — |
| `campo_miembros` | rol (VETERINARIO/CUIDADOR), apodo, invitado_por; UNIQUE(establecimiento, user) | establecimiento_id, user_id |
| `campo_invitaciones` | rol, token único, usado, expires_at (7 días) | establecimiento_id, creado_por |

RPCs (SECURITY DEFINER): `aceptar_invitacion(p_token)`, `obtener_miembros_campo(p_campo_id)`
y `eliminar_establecimiento(p_establecimiento_id)`.

Funciones de suscripción (migración 007): `hoy_argentina()` —usar SIEMPRE en vez de
`CURRENT_DATE`, el servidor está en UTC y adelanta el día hasta 3 horas—,
`suscripcion_estado_derivado(date)` y los triggers
`trg_suscripciones_estado_derivado` (mantiene `estado`) y
`on_auth_user_created_suscripcion` (crea la fila al registrarse, PRUEBA + 30 días).

**Borrar un establecimiento va SIEMPRE por `eliminar_establecimiento`**, nunca por un
`.delete()` desde el cliente: la función verifica en el servidor que `auth.uid()` sea el
dueño (la UI esconde el botón, pero eso no es una garantía) y borra todo en una sola
transacción. Las ocho FK que apuntan a `establecimientos` son `ON DELETE CASCADE`
(caballos, potreros, eventos, imágenes, agenda, caja, campo_miembros, campo_invitaciones),
así que un único DELETE arrastra el campo entero; `suscripciones` no cuelga del
establecimiento sino del usuario y sobrevive a propósito.

## Reglas críticas de negocio

- **Soft-delete:** NUNCA hacer DELETE en `caballos`. Dar de baja = `estado = 'ELIMINADO'` (o VENDIDO/MUERTO) + `detalle_baja`. El historial (eventos, caja) debe sobrevivir.
- **`esCaballoActivo()`** de `types.ts` es la única forma de saber si un caballo está activo. Nunca filtrar por estado a mano.
- **Cascada de baja:** `updateEstadoCaballo` (en `useEventos.ts`) borra las tareas pendientes (`completado = false`) del caballo en `agenda` al cambiar su estado. Es best-effort (no bloquea si falla). Cualquier flujo nuevo que cambie el estado de un caballo debe reusar esta función, no reimplementar la cascada.
- **Generación equina:** texto manual ingresado por el usuario (ej: `P-24`, `P-25`). NO calcularla desde la fecha de nacimiento.
- **Genealogía self-referencing:** `padre_id` solo puede apuntar a un MACHO, `madre_id` solo a una HEMBRA. Al armar selects de padre/madre en formularios, filtrar las opciones por sexo.
- **Microchip:** 15 dígitos. Obligatorio en caballos de raza, opcional en Criollo y Mestizo (comparación sin tildes ni mayúsculas). **Se guarda normalizado a dígitos**: el usuario puede tipearlo con puntos o guiones, pero a la base va sólo el número — si no, el mismo chip cargado con distinta puntuación queda como dos chips distintos y el control de duplicados no sirve.
- **Categoría según sexo:** `CATEGORIAS_POR_SEXO` en `validaciones.ts`. MACHO → PADRILLO / CAPADO / POTRILLO; HEMBRA → YEGUA / POTRILLA / YEGUA_RECEPTORA. Las seis categorías están repartidas sin superposición: si alguna vez se agrega una neutra, esa tabla es lo primero a revisar.
- **Fecha de nacimiento:** ventana de los últimos 20 años (`ANIOS_HACIA_ATRAS` en `validaciones.ts`), sin fechas futuras. **Riesgo conocido:** una yegua madre de 22 años no va a poder cargar su fecha real; si aparece el caso, subir esa constante. El resto de las fechas (evento, agenda, caja) usa un rango ancho 1900-2100 que sólo atrapa dedazos de año — la agenda NO puede llevar la ventana de nacimiento porque programar a futuro es justamente para lo que sirve.
- **Duplicados dentro del campo:** el **microchip** se compara contra TODOS los animales, incluidos los dados de baja (es un identificador físico único: repetido significa que un registro está mal). El **nombre**, sólo contra la hacienda activa (reusar el nombre de un animal vendido diez años después es normal).
- **Comparar texto tipeado a mano:** siempre con `normalizarTexto()` de `formato.ts` (sin tildes, sin mayúsculas, sin espacios de sobra) y el microchip con `soloDigitos()`. Lo usan el control de duplicados y el buscador de Hacienda: si los dos no normalizan igual, buscar un animal por un nombre con tilde falla. **Nunca comparar strings crudos.**
- **El buscador se comporta IGUAL en Hacienda, Agenda y Caja**: `coincideEnCampos()` de `formato.ts`, por comienzo de palabra y sin tildes ni mayúsculas. Se aprende una vez y sirve en toda la app — no reimplementar el matcheo en una vista.
- **La semana va de LUNES a DOMINGO** (`lunesDeLaSemana()` en `periodo.ts`). Calculado a mano y no con `startOf('week')` de dayjs, que arranca en **domingo**: con eso, un domingo caía en la semana siguiente. Hay un chequeo específico para ese caso en el script.
- **El período elegido se dice con todas las letras.** Las tarjetas de Caja llevan la etiqueta real ("Ingresos · Hoy", "Ingresos · Marzo 2026"), nunca un "del mes" fijo — con el período en un día, decir "del mes" es mentira. Lo mismo en el título del PDF y en el nombre del archivo.
- **Buscar por nombre es por el COMIENZO, no por el medio.** Escribir "t" trae a Trueno; escribir "u" no, aunque la "u" esté adentro. Se compara palabra por palabra, así que "Don Trueno" aparece con "don" y con "trueno", pero nunca con "rueno". El **microchip es la excepción**: ahí sí se busca por cualquier parte, porque son 15 dígitos y la gente se acuerda de los últimos.
- **Caja automática:** si un evento se registra con `costo > 0`, se inserta automáticamente un movimiento en `caja` (con `caballo_nombre_en_momento` copiado). **De qué lado cae lo decide `tipoMovimientoDeEvento()` de `types.ts`, nunca un literal**: `VENTA` es INGRESO (el importe es el precio de venta), todo el resto EGRESO — incluida `BAJA`, que puede tener costo de disposición. Si aparece otro evento por el que entre plata, se agrega a `EVENTOS_QUE_INGRESAN` y a ningún otro lado. La UI usa la misma función para la etiqueta del campo ("Precio de venta" vs "Costo") y para el color del importe en el historial.
- **`eventos.costo` no siempre es un costo.** En una VENTA esa columna guarda el precio de venta. Cualquier reporte que sume `costo` como si fuera gasto tiene que excluir los tipos de `EVENTOS_QUE_INGRESAN`.
- **Movimiento automático vs manual:** los movimientos que genera un evento SIEMPRE traen `caballo_id`; los cargados a mano desde Caja lo dejan en NULL (`useCaja.addMovimiento`). Esa diferencia es lo que permite distinguirlos en SQL — la migración 005 la usa para corregir sólo las filas que generó el bug.
- **Mapa de potreros:** la forma del potrero se guarda como **GeoJSON en `potreros.geometria`**, no en PostGIS (está disponible pero sin consultas espaciales sólo agrega peso; el GeoJSON convierte con `ST_GeomFromGeoJSON` el día que haga falta). **El orden de las coordenadas es la trampa**: GeoJSON usa `[lng, lat]` y Leaflet `[lat, lng]`. `src/geo.ts` es el ÚNICO lugar que traduce entre las dos — invertirlas no tira ninguna excepción, sólo dibuja el potrero en otro continente. Todo lo que venga de la columna pasa por `esPoligonoValido()` antes de usarse: es `jsonb` y el CHECK sólo mira el `type`, así que una fila tocada a mano puede romper el render del mapa y con él la vista entera.
- **Las hectáreas del potrero salen del polígono** (`hectareasDe()` en `geo.ts`), redondeadas a un decimal — más decimales simulan una precisión que no existe cuando se marcó un alambrado con el dedo. El área esférica sale **con signo según el sentido del trazo**: sin valor absoluto, todo potrero dibujado al revés queda con hectáreas negativas. Un potrero **sin dibujar no es un error**: se puede seguir cargando la superficie a mano y la UI lo muestra con un badge neutro, nunca como una alerta.
- **Se dibuja tocando esquina por esquina y el mapa NO se bloquea.** Con la vista congelada un potrero de 800 m no entra en la pantalla de un celular. Lo único que se congela es el arrastre al agarrar un vértice, y de eso se encarga Geoman solo. La capa satelital es Esri (sin API key, **atribución obligatoria**, endpoint legacy: si el mapa sale gris, se cambia esa URL y nada más).
- **Imágenes:** siempre a Supabase Storage; guardar la URL en `imagenes.url`. NUNCA Base64 en la DB.
- **Informes descargables:** el PDF exporta **exactamente lo que se está viendo**, con los mismos filtros aplicados. Y el encabezado **declara qué filtros había puestos** — un informe que no lo dice es peligroso: el que lo recibe lee un balance que no es el balance. Si no hay filtros, no se escribe nada: un informe sin filtrar no aclara que no filtró. En Actividad, el animal NO va entre los filtros sino **destacado en grande**: un informe de un solo caballo se lee muy distinto que uno de todo el campo. Los totales se calculan sobre lo exportado, nunca sobre el mes entero.
- **Suscripción:** el DUEÑO del establecimiento paga; veterinarios y cuidadores acceden por invitación bajo la suscripción del dueño. `useSuscripcion().verificarLimite(establecimientoId)` consulta contra el `user_id` del dueño del campo, no del usuario logueado, y devuelve `{ permitido, limite, actual }`.
- **Límites de suscripción:** verificar `limite_caballos` / `limite_establecimientos` ANTES de crear, con `verificarLimite`.
- **`suscripciones` es de SÓLO LECTURA para el cliente** (migración 007). No tiene policy de INSERT, UPDATE ni DELETE, y los GRANT de escritura están revocados —TRUNCATE incluido, que no pasa por RLS—. La fila la crea un trigger sobre `auth.users` al registrarse y la escribirá la futura RPC de aprobación de pagos, ambas SECURITY DEFINER. **Nunca volver a agregarle una policy de escritura**: con la clave publishable en el bundle, un UPDATE propio alcanza para que cualquiera se regale límites y vencimiento desde la consola del navegador, y todo el cobro deja de significar nada. Cambiar un límite a mano se hace desde el dashboard, que usa service_role y no pasa por RLS.
- **El acceso lo gobierna la suscripción del DUEÑO del campo activo, no la del usuario logueado.** Es lo que permite que un veterinario invitado a un campo al día trabaje normalmente aunque su propio campo esté vencido, y que cambiar de campo en el selector cambie el estado de bloqueo. `cargarSuscripcion` recibe el `user_id` del dueño, nunca el de la sesión.
- **El día del vencimiento TODAVÍA cuenta como vigente.** A quien pagó hasta el 30 se le corta el 31, no el 30 a la mañana. La regla vive en `estaVencida()` de `suscripcion.ts` y en `suscripcion_estado_derivado(date)` en la base: **son espejo y tienen que decir lo mismo el mismo día**. Hay un chequeo específico de ese borde en el script.
- **`suscripciones.estado` es DERIVADO y es informativo — no leerlo para bloquear.** Lo escribe un trigger a partir de `fecha_vencimiento`; el candado real evalúa la fecha con `estaVencida()`. Como el trigger sólo corre cuando alguien escribe la fila, una suscripción se vence sin que nadie la toque y la columna queda desactualizada hasta la próxima escritura. **Pendiente:** el job de pg_cron que la sincroniza cada hora (la extensión todavía no está habilitada).
- **Con el plan vencido sólo quedan vivas `miPlan`, `misEstablecimientos` y `miCuenta`** (`VISTAS_SIN_SUSCRIPCION` en `navegacion.ts`). La app no fuerza la navegación con un `setVista` dentro de un efecto: **deriva** `vistaEfectiva`, así se conserva dónde estaba el usuario y vuelve solo ahí cuando el campo se regulariza. Los destinos bloqueados se **deshabilitan con un candado, nunca por opacidad** —bajar el contraste justo en el ítem que hay que poder leer es lo peor que se puede hacer— y tampoco se ocultan: esconderlos hace parecer que la app perdió las secciones y los datos con ellas.
- **Precios: `planes.precio_mensual` es la única fuente.** Ningún componente puede hardcodear ni recalcular un monto. Si el catálogo viene vacío o falla la consulta, se muestra la card "Planes a definir" — **nunca precios de relleno**: un precio inventado termina en una transferencia por el monto equivocado, que es peor que no mostrar nada. `PRUEBA` no está en el catálogo a propósito (no se vende, no tiene precio).
- **Datos de cobro sólo en `src/pago.ts`.** CBU, alias, WhatsApp y mail viven ahí y en ningún otro lado: duplicar la cadena es cómo se termina con un CBU viejo en una pantalla y una transferencia perdida. Hoy son los mismos de RodeoControl, por decisión de Gero.
- **Roles:** `DUENO` (implícito: `establecimientos.user_id`), `VETERINARIO` y `CUIDADOR` (en `campo_miembros`). `useEstablecimientos` ya calcula `rolesPorCampo` y `rolActual` — están disponibles pero **todavía no se usan para gatear nada en la UI** (matriz de permisos pendiente de definir).
- **Urgencia de tareas:** `urgenciaTarea()`, `colorUrgencia`, `labelUrgencia` y `textoCountdown` de `types.ts` son la única fuente del semáforo de la agenda. Una tarea pasa a `proxima` cuando entra en su ventana `dias_anticipacion` (la define el usuario tarea por tarea). No recalcular días dentro de una vista.
- **Sanidad vencida:** se DERIVA del historial de `eventos` (`VACUNACION` / `DESPARASITACION`), no de la agenda — la agenda muestra lo que alguien se acordó de cargar; esto muestra lo que nadie se acordó. Lógica pura en `sanidad.ts`. **Nunca contar "sin registro" como "vencida"**: un campo que recién empieza no tiene historial y decirle que tiene 80 prácticas vencidas es falso. Los dos estados se muestran por separado y, si nadie tiene nada cargado, el título es "Sin historial sanitario" (neutro), no "Sanidad al día" (verde).
- **Plazos de sanidad — SUPUESTO A CONFIRMAR:** `PLAZOS_SANIDAD` en `sanidad.ts` (vacunación 365 días, desparasitación 120). Elegidos hacia el extremo largo del rango a propósito: una lista que grita todos los días se deja de mirar. Varía por establecimiento y por vacuna; el día que se vuelva configurable por campo, esa constante es lo que se reemplaza.
- **Perfil del usuario (nombre, apellido, teléfono): en `user_metadata`, no en una tabla.** Se escribe con `supabase.auth.updateUser({ data })` desde `useAuth`, así que no necesita migración, ni RLS, ni un `select` extra al entrar — y sólo el dueño de la sesión puede tocar el suyo. `updateUser` dispara `USER_UPDATED`, que el `onAuthStateChange` de `useAuth` ya escucha: el nombre del header se actualiza solo. **`PerfilUsuario.nombre` no es `campo_miembros.apodo`**: aquél es global (cómo se llama la persona en toda la app), el apodo es por campo.
- **En pantalla el usuario se nombra con `nombreParaMostrar()` de `formato.ts`**, que cae al email mientras no haya cargado su nombre — nunca dejar un saludo hablándole a un espacio en blanco. La única excepción es el saludo de Inicio, que prefiere "Buen día" pelado antes que "Buen día, tomas@ejemplo.com".
- **La contraseña se cambia SIEMPRE por mail**, nunca con un campo "contraseña actual": `enviarResetPassword()` manda el link y `NuevaPasswordView` lo recibe. Ese aterrizaje **no es opcional** — el link deja una sesión abierta igual que un login normal, así que sin la pantalla el usuario cae en el dashboard y nunca cambia nada. Se detecta por el evento `PASSWORD_RECOVERY` **y** por `type=recovery` en el hash de la URL: el cliente de Supabase procesa la URL al construirse, antes de que el hook llegue a suscribirse, así que el evento solo se puede perder.
- ⚠️ **Config de Supabase (Gero, una sola vez):** las *Redirect URLs* de Auth tienen que incluir `http://localhost:5173` y el dominio de producción. Si no están, el link del mail de recuperación rebota y el usuario queda a pie. Es configuración del dashboard, no una migración.
- **Cambiar el email no es inmediato y hay que decirlo.** `updateUser({ email })` manda confirmación a la casilla nueva y **hasta que no se abre, se sigue entrando con la vieja**. `MiCuentaView` muestra un aviso naranja diciendo con cuál se entra mientras tanto: sin eso el usuario cierra sesión, prueba con el email nuevo y queda afuera.
- **Notificaciones:** hoy **no hay tabla** `notificaciones`. Los avisos de la campana se derivan de datos que ya existen (agenda pendiente, sanidad vencida, límite del plan), por eso el `id` es determinístico y **el estado de leído vive en `localStorage`, por dispositivo y no por cuenta**. El id de un aviso de agenda incluye la urgencia (`agenda-{id}-vencida`): cuando una tarea próxima pasa a vencida cambia de id y vuelve a aparecer sin leer, a propósito. Sanidad entra como **un aviso agregado**, no uno por animal, para no tapar las tareas del día. Si algún día hacen falta avisos que el servidor empuje (miembro nuevo, pago rechazado), ahí sí hace falta la tabla y cambia sólo `useNotificaciones`.

## Patrones de código

- Mantine v7 siempre antes que HTML nativo (`Button`, `TextInput`, `Select`, `Table`, …).
- Listas: `ItemLista` / `Lista` de `components/ItemLista.tsx`. No crear otra implementación de fila — si falta algo, se le agrega un prop. Los que hay hoy además de los de contenido: **`plano`/`plana`** (fila sin borde propio, separada por una línea, para cuando la lista ya vive dentro de una tarjeta — si no, quedan cajas dentro de cajas) y **`fin`** (badges o flechas al final de la fila que SÍ acompañan el click, a diferencia de `derecha`, que es para acciones y lo intercepta).
- **En Inicio, lo plegable depende del ancho, y eso se decide en JS** (`useMediaQuery`, `62em`), no con `visibleFrom`: en el celular el panel de tareas arranca cerrado porque las tres filas más el pie miden media pantalla; en la computadora hay dos columnas y esconder lo que entra sin scrollear sólo agrega un click. Es el mismo corte en el que el saludo pasa a banner con los botones adentro — a menos de 62em el sidebar ya se comió 300px y no entran en una línea.
- **`Vista` son los destinos del navbar; `VistaKey` suma las pantallas a las que se entra desde adentro de otra** (`altaCaballo`, `fichaCaballo`, `miCuenta`). **Mi cuenta NO va al navbar**: se entra por el menú del círculo del header, que es donde se la busca, y tenerla en los dos lados la duplicaba.
- Navegación: agregar un destino es tocar SOLO `navegacion.ts`. `primario: true` lo pone en la barra de mobile; el resto vive en el panel "Más". La barra no banca más de 4 primarios + "Más" sin comerse el ancho de los labels.
- Lógica de agregación o parseo: función pura exportada en su propio módulo (`sanidad.ts`, `busqueda.ts`, `informes.ts`), ejercitada por un script de `scripts/`. No enterrarla en el render.
- **Un color por categoría de caballo, FIJO** (`COLOR_CATEGORIA` en `components/DistribucionCategorias.tsx`). Atado a la categoría y no a la posición en el gráfico: con colores por orden de aparición, la misma categoría cambia de color entre dos campos y el gráfico deja de poder leerse de memoria. Los seis pasaron el validador de daltonismo (ΔE ≥ 8 en protan/deuteran/tritan); **si se agrega una categoría hay que volver a correrlo**, no alcanza con elegir "otro color que se vea distinto". Y la referencia siempre lleva el número al lado del color: el color solo no alcanza.
- **Librerías pesadas SIEMPRE diferidas.** `jspdf` con `import()` dinámico y los gráficos con `lazy()` + `Suspense`. Cada una queda en su propio chunk (~100 KB gzip cada una) y sólo baja cuando el usuario la usa. Metidas en el bundle principal, las descarga hasta el que nunca entra a esa pantalla — y la app se usa a campo con mala señal.
- **El gráfico de Caja NO responde al filtro de mes**, a propósito: un gráfico de un solo mes es una barra sola. Su rango se elige DENTRO de la tarjeta, nunca en la fila de filtros de la página, para que quede claro qué gobierna cada control. El mes elegido arriba se marca con una línea de referencia; si queda fuera del rango, se avisa con texto en vez de estirar el rango solo.
- **Un mes sin movimientos va igual, en cero.** `series.ts` genera los meses por calendario y no a partir de los datos: si un mes vacío se saltea, el gráfico muestra marzo pegado a mayo y la tendencia se lee mal.
- **PDF: los números en `informes.ts`, el dibujo en `pdf.ts`.** Esa separación es la que permite verificar los totales y los textos con un script, sin abrir un visor. **Cambiar el estilo del PDF es tocar SÓLO `pdf.ts`.**
- **El caballo de la marca está duplicado**: `components/LogoEquData.tsx` para pantalla y `pdf.ts` como trazos SVG, porque un PDF no puede montar un componente de React. Cuando llegue el logo real hay que cambiar LOS DOS.
- **Filtros y buscador (Hacienda y Bajas):** buscador y filtros **siempre a la vista**, en una sola tarjeta y sin botón que los despliegue. Antes vivían detrás de un `Collapse` con un contador de filtros puestos; el contador existía justamente para avisar de un filtro que no se veía, así que mostrándolos el problema desaparece de raíz. Dos reglas más, que siguen valiendo: las **tarjetas de conteo NO cambian con el filtro** (si el número grande baja al filtrar, nadie sabe cuántos animales tiene), y el vacío distingue **"ninguno coincide"** de **"no hay animales"**.
- **Hacienda Activa e Historial de Bajas son dos vistas del navbar, no dos filtros.** Comparten `components/ListadoCaballos.tsx` (buscador + filtros + lista): se ven y se buscan igual, y lo único que cambia es qué animales entran, las tarjetas de conteo de arriba y el filtro de **Motivo de baja**, que sólo existe en Bajas. Cada vista monta el listado por separado, así que cambiar de sección arranca sin filtros puestos — no hace falta limpiarlos a mano.
- **Opciones de filtro derivadas de los datos, no de una query.** Potreros y generaciones salen de la lista de caballos ya cargada (`opcionesDePotrero`, `opcionesDeGeneracion`): ahorra una consulta y, sobre todo, evita ofrecer un filtro que devuelve cero.
- **Etiquetas legibles de los enums en `formato.ts`** (`LABEL_CATEGORIA`, `LABEL_ESTADO`). En pantalla nunca va el valor crudo del enum: se lee "Yegua receptora", no `YEGUA_RECEPTORA`.
- **Lienzo gris, tarjetas blancas.** `AppShell.Main` va en `gray.0`. Sin eso las tarjetas blancas no tienen contra qué recortarse y todo se lee como una sola hoja. Vale para TODAS las vistas — el contraste tarjeta/fondo tiene que ser el mismo en toda la app.
- **`c="dimmed"` sólo sobre blanco.** Gris 6 sobre un fondo teñido (`*-0`) queda por debajo del piso de 4.5:1. Sobre tinte usar `gray.7`; sobre marino, `rgba(255,255,255,0.82)` (nunca `dimmed`, nunca opacidad).
- **Fondo teñido = significado, no decoración.** Un bloque con fondo `{color}-0` + borde izquierdo `{color}-6` toma el color del estado semántico (rojo/naranja = requiere acción, verde = al día, marino = no sabemos), igual que `colorEstado()` o `colorUrgencia()`. No teñir "porque queda lindo".
- **`components/AvatarUsuario.tsx` es el placeholder de la foto de perfil**: hoy dibuja las iniciales sobre marino. Subir una foto necesita un bucket de Supabase Storage, que todavía no existe; cuando exista, la foto entra **sólo en ese archivo** (un `src` cuando haya URL, las iniciales como respaldo) y el header y Mi cuenta se enteran solos.
- **La marca vive en `components/LogoEquData.tsx`**, hoy un `IconHorse` de tabler en dorado como PLACEHOLDER. Para poner el logo real se cambia SOLO ese archivo — ningún otro importa el ícono de marca. Que el caballo se repita con el destino "Hacienda Activa" del nav es decisión tomada, no un descuido.
- **Login partido:** panel marino al 50% con la marca centrada + lienzo gris con la tarjeta del formulario. En mobile se apila y el filo dorado pasa de vertical a horizontal — eso vive en `views/login.module.css` porque las props de borde de Mantine no aceptan valores responsive, y el breakpoint es el mismo `48em` (`sm`) que usa el AppShell. Es el **único lugar de la app donde se le explica a alguien qué es EquData**: adentro ya se asume que sabe.
- Header de desktop: logo + `EquData` + barra separadora dorada + nombre del campo en negrita al 82% de blanco (o el selector si hay más de uno). El dorado se usa como filo o separador, nunca como fondo de botón. La separadora se alinea con el borde derecho del sidebar usando `ANCHO_NAVBAR` de `navegacion.ts` — ese número no se escribe suelto en ningún lado.
- Modales con `useDisclosure()` de `@mantine/hooks`.
- Feedback con `notifications` de `@mantine/notifications`, nunca `alert()`.
- Fechas locales: NUNCA `new Date().toISOString()` para inputs de fecha (corre el día por timezone). Usar `dayjs().format('YYYY-MM-DD')`.
- Tipos del dominio (los que representan algo que vive en la base) siempre en `src/types.ts`. Los tipos **derivados** —resultados calculados, no persistidos— viven en el módulo que los produce: `ActividadItem` en `useActividad.ts`, `EstadoSanidad` en `sanidad.ts`. `Notificacion` está en `types.ts` aunque hoy sea derivado, porque el día que exista la tabla va a ser una entidad real.
- **Validación de formularios: SIEMPRE con un esquema de `src/validaciones.ts`.** Nada de `if` sueltos dentro de un componente. El patrón es `const r = validar(esquema, form)`; si `!r.ok`, `setErrores(r.errores)` y colgar cada mensaje del prop `error` del input correspondiente. `r.datos` ya viene recortado, con los vacíos en `null` y los números convertidos: **no rearmar el payload a mano**.
- **Los errores se muestran EN el campo, no en un toast.** El toast queda sólo como resumen ("Revisá los campos marcados") para el caso de que el campo con problema haya quedado fuera de pantalla. El motivo: antes se cortaba en el primer error y el usuario tenía que mandar-leer-corregir-mandar por cada campo.
- **Editar un campo borra su error** (`sinError()`): dejar el rojo puesto mientras el usuario ya lo está corrigiendo hace pensar que no se arregla con nada.
- **Reglas que necesitan datos externos no van en el esquema.** Genealogía (`erroresGenealogia`) y duplicados (`erroresDuplicados`) necesitan la lista de caballos del campo: van como funciones puras aparte y su mapa de errores se fusiona con el de Zod antes de mostrarlo.
- **`superRefine` corre aunque los campos de adentro hayan fallado.** Cualquier validación cruzada tiene que asumir que los valores pueden llegar vacíos o inválidos y protegerse (ver el guard de `CATEGORIAS_POR_SEXO`).

## Permisos de la base (migración 008)

El proyecto NO se apoya sólo en RLS. Los privilegios de Postgres son la segunda
barrera, y están recortados a propósito:

- **`anon` (visitante sin sesión) no tiene NADA en `public`**: ni tablas, ni
  secuencias, ni funciones, ni `USAGE` sobre el schema. Se puede porque ninguna
  pantalla consulta tablas antes del login —login y registro van por `/auth/v1`,
  que no usa este rol—. Si algún día hace falta algo público (una landing, una
  vista previa de invitación), se otorga **explícitamente y sólo eso**.
- **Nadie tiene `TRUNCATE`.** No es un capricho: `TRUNCATE` vacía la tabla entera
  y **no pasa por RLS** —Postgres aplica las políticas a SELECT/INSERT/UPDATE/
  DELETE y nada más—, así que era la única operación contra la que toda la RLS
  del proyecto no protegía.
- **`EXECUTE` está revocado de `PUBLIC`.** Ojo con esto: Postgres se lo concede a
  `PUBLIC` (el pseudo-rol "todos") en cada función nueva, así que revocárselo a
  `anon` NO alcanza — lo hereda igual. Se ve como una entrada sin grantee
  (`=X/postgres`) en `pg_proc.proacl`.
- **`suscripciones` es de sólo lectura** para todos los roles del cliente (ver
  arriba).

**Regla para todo lo que se agregue de acá en adelante:** una tabla o función
nueva **tiene que otorgar sus permisos explícitamente** a `authenticated`. Los
default privileges quedaron revocados, así que ya no alcanza con crearla y
confiar en que Supabase le da acceso — y una función sin grant explícito queda
inalcanzable para la app.

**Y toda función nueva va con `SET search_path = public`.** Sin eso resuelve los
nombres sin calificar usando el search_path de quien la llama; en una función
`SECURITY DEFINER` eso es una vía de escalada de privilegios.

**Nada de SQL dinámico en funciones.** Hoy ninguna de las ocho lo usa (cero
`EXECUTE`, cero `format()`, cero concatenación): por eso la inyección de SQL es
estructuralmente imposible, no "improbable". Si alguna vez hace falta, va con
`format()` + `%I`/`%L`, nunca concatenando.

## NO tocar

- `src/supabase.ts` (cliente único; usa `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` del `.env`).
- Función SQL `aceptar_invitacion` (flujo completo de invitaciones depende de ella).
- Función SQL `tiene_acceso_a_campo` (impacta TODAS las políticas RLS).

## Comandos

- `npm run dev` — servidor local
- `npx tsc -p tsconfig.app.json --noEmit` — chequeo de tipos rápido. **No usar `npx tsc --noEmit` a secas**: el `tsconfig.json` raíz es solo un archivo de `references` con `"files": []`, compila cero archivos y sale con código 0 sin chequear nada.
- `npm run build` — build de producción (usa `tsc -b`, que sí sigue las `references` correctamente — este comando no tiene el problema de arriba)
- `npm run lint` — ESLint. **Ojo:** hoy falla con 2 errores preexistentes de `no-explicit-any` (`types.ts` en `datos_extra` y `useActividad.ts`). Al agregar código, chequear que no sumen errores nuevos; los `exhaustive-deps` son warnings y están en todo el repo.
- Verificar la lógica pura, sin levantar la UI ni tocar Supabase. Toda regla nueva se agrega al script que corresponda, con su caso borde:
  ```
  npx esbuild scripts/verificar-busqueda.ts     --bundle --platform=node --format=esm --outfile=tmp.mjs && node tmp.mjs
  npx esbuild scripts/verificar-informes.ts     --bundle --platform=node --format=esm --outfile=tmp.mjs && node tmp.mjs
  npx esbuild scripts/verificar-periodo.ts      --bundle --platform=node --format=esm --outfile=tmp.mjs && node tmp.mjs
  npx esbuild scripts/verificar-series.ts       --bundle --platform=node --format=esm --outfile=tmp.mjs && node tmp.mjs
  npx esbuild scripts/verificar-caja.ts         --bundle --platform=node --format=esm --outfile=tmp.mjs && node tmp.mjs
  npx esbuild scripts/verificar-sanidad.ts      --bundle --platform=node --format=esm --outfile=tmp.mjs && node tmp.mjs
  npx esbuild scripts/verificar-validaciones.ts --bundle --platform=node --format=esm --outfile=tmp.mjs && node tmp.mjs
  npx esbuild scripts/verificar-suscripcion.ts  --bundle --platform=node --format=esm --outfile=tmp.mjs && node tmp.mjs
  npx esbuild scripts/verificar-geo.ts          --bundle --platform=node --format=esm --outfile=tmp.mjs && node tmp.mjs
  ```
