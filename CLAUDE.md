# CabalData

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
                     # 009 geometría + color de potreros (mapa),
                     # 010 croquis del caballo + PRIMER bucket de Storage,
                     # 011 potrero_desde (días en el potrero actual),
                     # 012 POTRILLA → POTRANCA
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
  verificar-croquis.ts       # ejercita src/croquis.ts (ver Comandos)
  verificar-ficha.ts         # ejercita src/ficha.ts (ver Comandos)
  verificar-actividad.ts     # ejercita src/actividad.ts (ver Comandos)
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
  periodo.ts         # rangos de fecha (hoy / semana / mes / día) — PURO.
                     # También el cambio de granularidad y el "volver a hoy"
                     # del almanaque: lo que el calendario de Mantine no sabe
  actividad.ts       # cómo se lee el Registro de actividad — PURO: agrupado
                     # por día ("Hoy", "Martes 18/08") y cuándo se CARGÓ cada
                     # cosa, que no es cuándo pasó
  pdf.ts             # dibujo de los informes en A4. Único lugar del estilo
  excel.ts           # exportación .xlsx de la hacienda. Comparte columnas y
                     # filas con el PDF: no pueden decir cosas distintas
  formato.ts         # presentación y normalización de texto (formatoARS,
                     # normalizarTexto, soloDigitos, LABEL_CATEGORIA)
  sanidad.ts         # lógica pura de sanidad vencida + PLAZOS_SANIDAD
  suscripcion.ts     # vencimiento del plan (vencida / por vencer / vigente) — PURO
  ficha.ts           # edad, estado de sanidad y resumen de la ficha — PURO.
                     # Todo DERIVADO: ninguna cifra sale de una columna nueva
  croquis.ts         # reseña gráfica del caballo — PURO. Trazos normalizados 0..1,
                     # validación de lo que sale del jsonb y ruta del bucket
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
| `caballos` | croquis JSONB (reseña gráfica: trazos normalizados 0..1 + foto opcional), nombre, fecha_nacimiento, generacion, sexo (MACHO/HEMBRA), categoria (PADRILLO/CAPADO/YEGUA/POTRILLO/POTRANCA/YEGUA_RECEPTORA), pelaje, tipo_origen (NATURAL/EMBRION/CLON), centro_transferencia, domador, microchip, estado (ACTIVO/VENDIDO/MUERTO/ELIMINADO), detalle_baja, notas | padre_id, madre_id, receptora_id, dador_id → caballos (self-ref); establecimiento_id; potrero_id |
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
- **Microchip:** 15 dígitos, **obligatorio siempre**. La vieja excepción de Criollo y Mestizo YA NO EXISTE (decisión de Tomás: todos los campos del alta son obligatorios). **Se guarda normalizado a dígitos**: el usuario puede tipearlo con puntos o guiones, pero a la base va sólo el número — si no, el mismo chip cargado con distinta puntuación queda como dos chips distintos y el control de duplicados no sirve.
- **TODOS los campos del alta de un caballo son obligatorios.** Nombre, sexo, categoría, tipo de origen, fecha de nacimiento, pelaje, raza, generación, microchip, potrero y la genealogía que corresponda al tipo de origen. La ÚNICA excepción son las observaciones, que son notas libres y no un dato del animal. Vive entero en `esquemaCaballo` de `validaciones.ts` — no es una constante con excepciones ni una fábrica que reciba opciones.
- **La genealogía no tiene escape por campo vacío.** Padre y madre (NATURAL/EMBRIÓN), receptora y dador (EMBRIÓN), dador (CLON) se exigen siempre, aunque el establecimiento no tenga todavía un macho o una hembra para elegir. **Consecuencia aceptada y conocida: en un campo recién creado no se puede dar de alta el primer animal.** Se probó la salida contraria —exigirlos sólo si había algo para elegir— y se rechazó: dejaba pasar caballos sin padres, que es lo que rompe la genealogía. Cuando el caso aparezca, la salida es una opción explícita "Sin registro" en los selects, nunca aflojar la regla en silencio.
- **Pelaje y raza son SÓLO texto, sin números** (`textoSinNumeros` en `validaciones.ts`). "Alazán" y "Cuarto de Milla" se describen con palabras: un dígito ahí adentro es siempre un dedazo. La **generación queda afuera de esta regla a propósito** — `P-24` es justamente un código con número.
- **Categoría según sexo:** `CATEGORIAS_POR_SEXO` en `validaciones.ts`. MACHO → PADRILLO / CAPADO / POTRILLO; HEMBRA → YEGUA / POTRANCA / YEGUA_RECEPTORA. Las seis categorías están repartidas sin superposición: si alguna vez se agrega una neutra, esa tabla es lo primero a revisar.
- **La hembra joven es POTRANCA, no "potrilla".** Se corrigió en la migración 012, en el enum y en la etiqueta. **El valor viejo quedó FUERA del CHECK a propósito**, no como valor tolerado: aceptando los dos, el mismo animal se podría cargar de dos formas y los conteos por categoría darían distinto según quién lo cargó. El color de `COLOR_CATEGORIA` no cambió —sólo la clave—, así que no hace falta volver a pasar el validador de daltonismo.
- **Fecha de nacimiento:** ventana de los últimos 20 años (`ANIOS_HACIA_ATRAS` en `validaciones.ts`), sin fechas futuras. **Riesgo conocido:** una yegua madre de 22 años no va a poder cargar su fecha real; si aparece el caso, subir esa constante. El resto de las fechas (evento, agenda, caja) usa un rango ancho 1900-2100 que sólo atrapa dedazos de año — la agenda NO puede llevar la ventana de nacimiento porque programar a futuro es justamente para lo que sirve.
- **Duplicados dentro del campo:** el **microchip** se compara contra TODOS los animales, incluidos los dados de baja (es un identificador físico único: repetido significa que un registro está mal). El **nombre**, sólo contra la hacienda activa (reusar el nombre de un animal vendido diez años después es normal).
- **Comparar texto tipeado a mano:** siempre con `normalizarTexto()` de `formato.ts` (sin tildes, sin mayúsculas, sin espacios de sobra) y el microchip con `soloDigitos()`. Lo usan el control de duplicados y el buscador de Hacienda: si los dos no normalizan igual, buscar un animal por un nombre con tilde falla. **Nunca comparar strings crudos.**
- **El buscador se comporta IGUAL en Hacienda, Agenda y Caja**: `coincideEnCampos()` de `formato.ts`, por comienzo de palabra y sin tildes ni mayúsculas. Se aprende una vez y sirve en toda la app — no reimplementar el matcheo en una vista.
- **La semana va de LUNES a DOMINGO** (`lunesDeLaSemana()` en `periodo.ts`). Calculado a mano y no con `startOf('week')` de dayjs, que arranca en **domingo**: con eso, un domingo caía en la semana siguiente. Hay un chequeo específico para ese caso en el script.
- **El período elegido se dice con todas las letras.** Las tarjetas de Caja llevan la etiqueta real ("Ingresos · Hoy", "Ingresos · Marzo 2026"), nunca un "del mes" fijo — con el período en un día, decir "del mes" es mentira. Lo mismo en el título del PDF y en el nombre del archivo. El nombre del mes sale de `etiquetaDePeriodo()` en `periodo.ts` y de ningún otro lado: `informes.ts` tenía su propia tabla de meses y con dos, el papel podía decir una cosa y la pantalla otra.
- **La semana del período tiene ANCLA opcional (`EstadoPeriodo.semana`) y sin ancla es la de hoy.** La escribe sólo la navegación con flechas, que es la única que necesita pararse en una semana que no es la de esta semana; Agenda y Caja nunca la tocan y por eso su "Semana" sigue significando lo mismo que antes. El ancla pasa igual por `lunesDeLaSemana()`: así da lo mismo que apunte al lunes o al domingo — y el domingo es justamente el borde que ya rompía con dayjs. Hay chequeos de los dos casos en el script.
- **El almanaque del período es UN botón con un popover** (prop `calendario` de `SelectorPeriodo`), no una fila de controles sueltos. Adentro van la granularidad, el calendario de Mantine y el pie con "Todo el historial" y "Hoy"; afuera queda sólo el botón, **con ancho fijo**. No es estética: con los controles sueltos, elegir "Mes" cambiaba la forma de la fila y **todo lo que estaba al lado se corría de lugar** (rechazado explícitamente por Augusto). Hoy lo usa sólo el Registro de actividad; Agenda y Caja siguen con el selector de siempre y ese día es esta misma prop. Dos reglas que hacen que se entienda: cambiar de granularidad **conserva dónde estabas parado** (`cambiarTipoDePeriodo()` — de "Marzo 2026" a semana se queda en marzo, o revisar un mes viejo día por día sería imposible), y **"Hoy" conserva la granularidad** (`volverAHoy()` — desde "Marzo 2026" cae en el mes actual, no en el día de hoy; la única excepción es desde "Todo el historial", donde conservarla lo dejaría sin hacer nada).
- **La semana del calendario arranca en LUNES** (`DatesProvider` en `main.tsx`, `firstDayOfWeek: 1`), igual que `lunesDeLaSemana()`. Con la grilla arrancando en domingo, la semana que el filtro pinta como seleccionada queda **partida en dos renglones** y deja de leerse como una semana. El locale de dayjs (`import 'dayjs/locale/es'`) se carga ahí y una sola vez: sin ese import, el `locale: 'es'` no tiene de dónde sacar los nombres y el almanaque cae al inglés.
- **En "Semana" el calendario pinta la semana ENTERA, no el día tocado** (`getDayProps` en `SelectorPeriodo`). Marcando un solo día, el calendario diría una cosa y la lista traería siete.
- **Buscar por nombre es por el COMIENZO, no por el medio.** Escribir "t" trae a Trueno; escribir "u" no, aunque la "u" esté adentro. Se compara palabra por palabra, así que "Don Trueno" aparece con "don" y con "trueno", pero nunca con "rueno". El **microchip es la excepción**: ahí sí se busca por cualquier parte, porque son 15 dígitos y la gente se acuerda de los últimos.
- **Caja automática:** si un evento se registra con `costo > 0`, se inserta automáticamente un movimiento en `caja` (con `caballo_nombre_en_momento` copiado). **De qué lado cae lo decide `tipoMovimientoDeEvento()` de `types.ts`, nunca un literal**: `VENTA` es INGRESO (el importe es el precio de venta), todo el resto EGRESO — incluida `BAJA`, que puede tener costo de disposición. Si aparece otro evento por el que entre plata, se agrega a `EVENTOS_QUE_INGRESAN` y a ningún otro lado. La UI usa la misma función para la etiqueta del campo ("Precio de venta" vs "Costo") y para el color del importe en el historial.
- **`eventos.costo` no siempre es un costo.** En una VENTA esa columna guarda el precio de venta. Cualquier reporte que sume `costo` como si fuera gasto tiene que excluir los tipos de `EVENTOS_QUE_INGRESAN`.
- **Movimiento automático vs manual:** los movimientos que genera un evento SIEMPRE traen `caballo_id`; los cargados a mano desde Caja lo dejan en NULL (`useCaja.addMovimiento`). Esa diferencia es lo que permite distinguirlos en SQL — la migración 005 la usa para corregir sólo las filas que generó el bug.
- **Mapa de potreros:** la forma del potrero se guarda como **GeoJSON en `potreros.geometria`**, no en PostGIS (está disponible pero sin consultas espaciales sólo agrega peso; el GeoJSON convierte con `ST_GeomFromGeoJSON` el día que haga falta). **El orden de las coordenadas es la trampa**: GeoJSON usa `[lng, lat]` y Leaflet `[lat, lng]`. `src/geo.ts` es el ÚNICO lugar que traduce entre las dos — invertirlas no tira ninguna excepción, sólo dibuja el potrero en otro continente. Todo lo que venga de la columna pasa por `esPoligonoValido()` antes de usarse: es `jsonb` y el CHECK sólo mira el `type`, así que una fila tocada a mano puede romper el render del mapa y con él la vista entera.
- **Las hectáreas del potrero salen del polígono** (`hectareasDe()` en `geo.ts`), redondeadas a un decimal — más decimales simulan una precisión que no existe cuando se marcó un alambrado con el dedo. El área esférica sale **con signo según el sentido del trazo**: sin valor absoluto, todo potrero dibujado al revés queda con hectáreas negativas. Un potrero **sin dibujar no es un error**: se puede seguir cargando la superficie a mano y la UI lo muestra con un badge neutro, nunca como una alerta.
- **Se dibuja tocando esquina por esquina y el mapa NO se bloquea.** Con la vista congelada un potrero de 800 m no entra en la pantalla de un celular. Lo único que se congela es el arrastre al agarrar un vértice, y de eso se encarga Geoman solo. La capa satelital es Esri (sin API key, **atribución obligatoria**, endpoint legacy: si el mapa sale gris, se cambia esa URL y nada más).
- **Croquis del caballo (reseña gráfica):** los trazos se guardan como **datos** en `caballos.croquis` (jsonb), NUNCA como imagen con las marcas quemadas encima. Mismo criterio que `potreros.geometria`: un croquis se corrige, y aplastado hay que rehacerlo entero. La versión aplastada se genera desde los datos cuando haga falta (el PDF); al revés no se puede.
- **Los puntos del croquis van NORMALIZADOS 0..1** sobre el ancho y el alto, nunca en píxeles. Es la misma clase de trampa que el `[lng,lat]` de los potreros: **no tira ninguna excepción**, sólo dibuja las marcas corridas — un croquis hecho en un celular de 320px aparece descolocado en una pantalla de 1400px, que en una reseña es justamente el error que importa. `src/croquis.ts` es el ÚNICO lugar que traduce entre pantalla y dato, y el grosor del trazo va en unidades del lienzo (`LIENZO = 1000`) por lo mismo.
- **Todo lo que sale de `caballos.croquis` pasa por `croquisDe()`** antes de dibujarse. La columna es `jsonb` y el CHECK de la migración 010 sólo mira lo grueso, así que una fila tocada a mano puede romper el render y llevarse la ficha entera — igual que `esPoligonoValido()` en el mapa.
- **El croquis se dibuja sobre la plantilla de la app (`public/plantilla-croquis.png`) o sobre una foto que suba el veterinario.** La foto es opcional y va al bucket `croquis`, **privado**: se muestra con URLs firmadas de una hora, nunca con URL pública. La ruta es `{establecimiento_id}/{caballo_id}.{ext}` y **de esa convención depende toda la seguridad del bucket** —las policies leen el id del campo de la primera carpeta—, por eso la arma sólo `rutaFotoCroquis()`.
- **El croquis se DIBUJA en un modal grande y centrado, no en la ficha.** En la columna derecha se ve chico y sólo para mirar; marcar un remolino con el dedo dentro de 300px es imposible, y en el celular el modal va a pantalla completa. La superficie de dibujo es UN solo componente usado en los dos lugares: con dos implementaciones, el croquis se vería distinto según dónde lo mirás. Mientras se dibuja se bloquea el scroll táctil (`touch-action: none`), y fuera del modal no, para que el dedo no quede atrapado al pasar de largo la ficha.
- **La ficha del caballo va en DOS columnas** (`lg`): a la izquierda lo que se lee en detalle —datos, genealogía, salud, historial—, a la derecha el croquis y el resumen. En mobile se apila y **el croquis queda abajo**: parado en el campo lo primero que se busca son los datos, no el dibujo.
- **Todo lo de "Salud y manejo" y "Resumen" es DERIVADO** (`src/ficha.ts`), no hay ninguna columna nueva. Si falta el dato para calcular una cifra, va un guión: **nunca un 0 o un "al día" fabricado**, que el que lo lee no tiene cómo distinguir de un dato real. Es la misma regla que los precios de los planes.
- **En Salud y manejo, "sin historial" se escribe "Sin registro", no un guión.** El guión se lee como "falta cargar este dato"; lo cierto es que la práctica nunca se hizo o nunca se anotó. Y **no se pinta de rojo**: sin registro NO es lo mismo que vencida — misma regla que `sanidad.ts` en el dashboard.
- **El historial de eventos es una LÍNEA DE TIEMPO: los puntos van unidos por una línea.** Sueltos se leían como viñetas de una lista cualquiera. La línea **no baja del último punto** — colgando hacia la nada sugiere que hay más eventos abajo cuando se terminaron.
- **En celular cada evento del historial se APILA**: fecha y tipo arriba, y debajo descripción, resultado e importe. En una línea eran seis columnas en 360px y el monto terminaba montado encima de la descripción. Va con más separación entre eventos que en escritorio, porque ahí cada uno ocupa varias líneas y con el espaciado de escritorio el final de uno se pega al comienzo del siguiente.
- **"Exportar caballo" exporta la ficha ENTERA, no lo que se ve filtrado.** Es el documento del animal, no un informe de pantalla: uno que omite media historia porque quedó un filtro puesto es peligroso. Es la única excepción a la regla de que el PDF exporta exactamente lo que se está viendo, y por eso el encabezado no declara filtros.
- **Si no hay plantilla de croquis ni foto, se dibuja sobre una SILUETA de caballo**, no sobre una hoja en blanco. Marcar sobre un animal dibujado es lo que hace útil a la reseña; en blanco, el veterinario tiene que dibujar el caballo antes de poder señalar nada. Es un respaldo: `public/plantilla-croquis.png` le gana en cuanto exista.
- **La plantilla se dibuja ACLARADA; una foto, a plena intensidad.** El contorno de la plantilla es negro y grueso y el color de dibujo por defecto es el marino de la app: sin aclararla, una marca no se distingue del dibujo del propio caballo. Aclarada queda como lo que es —una referencia— y lo que se lee arriba son las marcas. Una foto NO se toca: ahí el fondo es el dato, no la guía.
- **La edad se cuenta en meses hasta el año** (`edadDe()`). "0 años" de un potrillo de tres meses no le sirve a nadie, y en un haras la edad de los chicos se dice justamente en meses.
- **"Alta en el sistema" NO es "ingreso a la hacienda".** Es `created_at`: cuándo se cargó el animal en la app, que no tiene por qué ser cuándo entró al campo. El rótulo lo dice así de claro para no dar por cierto algo que la base no sabe.
- **`caballos.potrero_desde` la escribe un TRIGGER, nunca el cliente** (migración 011). El potrero se puede cambiar desde la edición de la ficha, y mañana desde el mapa, una carga masiva o una RPC: si la fecha la escribiera cada camino, alcanza con que uno se olvide para que el contador mienta. El trigger usa `IS DISTINCT FROM` —con `<>`, pasar de un potrero a NULL da NULL y el cambio se escapaba— y **conserva la fecha cuando el potrero no cambió**, o corregir un microchip reseteaba el contador.
- **Un animal sin potrero NO lleva "0 días" en ninguno**, lleva un guión. Cero días es lo que corresponde a uno movido hoy, y son cosas distintas: si las dos se muestran igual, quien lee no puede distinguirlas. Para los animales cargados antes de la migración 011 se rellenó con `created_at`, que es una cota real (no pudo entrar al potrero antes de existir), no un invento.
- **Imágenes:** siempre a Supabase Storage; guardar la URL en `imagenes.url`. NUNCA Base64 en la DB.
- **El Registro de actividad en ESCRITORIO es una `Table` de Mantine con `withColumnBorders`, y es la ÚNICA excepción a "`ItemLista` es la única forma de listar"** (decisión de Augusto, con una captura de referencia). Se justifica por el contenido: acá no se listan entidades con identidad propia, se lee una planilla —filas todas iguales, cuatro datos por fila, que se recorren de arriba abajo—. Con las cajitas de `ItemLista`, las celdas vacías se leían como agujeros. **Si aparece otra vista que quiere una tabla, esta excepción hay que discutirla de nuevo**, no copiarla. El encabezado va UNA vez arriba de todo y **el día entra como una banda que cruza las cinco columnas** (`colSpan`), así no hay que repetir la cabecera por cada día. La tabla vive dentro de un `Table.ScrollContainer` con `minWidth`: por debajo de ese ancho scrollea de costado **adentro de su tarjeta**, y la página nunca se mueve.
- **En CELULAR sigue siendo una lista de `ItemLista`, una tarjeta por día** (`Lista plana` + `plano`). Cinco columnas en 360px dejan quince caracteres cada una, y una tabla que se scrollea de costado con el pulgar es peor que no tener la tabla. Las filas van planas y separadas por una línea fina: con borde propio quedaban diez cajitas sueltas flotando bajo un título.
- **El ícono de categoría es chico y sin círculo en la tabla, y medallón en el celular** (`Medallon` en `ActividadView.tsx`). Un medallón de 38px por fila estira la tabla a lo alto y la vuelve a separar justo en lo que se quería juntar; en la tarjeta del celular, en cambio, ancla la fila.
- **El Registro de actividad se agrupa POR DÍA, con la fecha una sola vez arriba** (`agruparPorDia()` en `actividad.ts`). Repetida en cada fila, el ojo la lee diez veces y las filas dejan de leerse como una línea de tiempo. Los tres días de alrededor van por su nombre relativo ("Hoy", "Ayer", "Mañana") y el resto lleva **el día de la semana además de la fecha**: en un campo se recuerda "el martes lo vacunamos". Se agrupa DESPUÉS de recortar con el "Ver más": los encabezados son de lo que se está viendo.
- **"Cuándo se cargó" NO es "cuándo pasó", y se dice separado** (`textoDeCarga()` / `cargaCompacta()` en `actividad.ts`). `fecha` la tipeó una persona; `registradoEn` es `created_at`. Iban pegadas con un punto en el medio ("12/08/2026 · 14:30") y se leía como si el evento hubiera sido a esa hora — misma trampa que "Alta en el sistema" en la ficha. En pantalla va "Cargado a las 14:30", y **si la carga fue otro día se dice la fecha entera**: sin ella, la hora suelta miente. En el PDF son dos columnas, "Fecha" y "Cargado". El día de la carga sale de `fechaArgentina()`, nunca de recortar el ISO: `created_at` viene en UTC y todo lo cargado después de las nueve de la noche quedaría contado como del día siguiente.
- **Las filas del Registro de actividad abren la ficha del animal**, con una flecha al final que marca cuáles llevan a algún lado. Las que no tienen animal —un movimiento de caja cargado a mano, un evento de un caballo borrado— no son clickeables: una fila que abre una pantalla vacía es peor que una que no responde. La ficha vuelve al registro, no a Hacienda (`abrirFicha(id, 'actividad')`).
- **El "Ver más" del Registro de actividad NO recorta el informe.** La vista pinta de a 10 (`PASO` en `ActividadView.tsx`) porque el registro crece para siempre y lo que interesa es lo último, pero el PDF sale con TODO lo que pasa el período y los filtros: si dependiera de cuánto scrolleó el que lo generó, el mismo campo daría dos informes distintos el mismo día. Cuántas se están viendo se dice arriba de los botones ("Mostrando 10 de 47") — una lista cortada en diez sin ese número se lee como todo lo que hay. Al pie van **dos** botones: "Ver 10 más" y **"Ver todas (47)"**, que evita los seis toques que hacen falta para llegar al final de un año de historial y **dice cuántas son antes de abrirlas** — en un campo cargado pueden ser cientos.
- **El buscador del Registro de actividad es UNO SOLO para todo**: animal, tipo de actividad, detalle y fecha (`coincideActividad()` en `actividad.ts`). El que busca algo no sabe de antemano en cuál de los cuatro campos está lo que recuerda. La fecha entra dos veces a propósito —como número ("18/08/2026") y como el encabezado del día ("Martes 18/08/2026", "Ayer")—, así se puede **buscar lo que se está leyendo en pantalla**. Se declara en el encabezado del PDF como cualquier otro filtro. El contador del botón "Filtros" del celular **no lo cuenta**: el buscador está siempre a la vista con lo escrito adentro.
- **El Registro de actividad arranca en "Todas", no en el mes actual.** Se abre para ver qué pasó últimamente; con el mes puesto de fábrica, los primeros días de cada mes la pantalla aparece casi vacía aunque el campo tenga años cargados. Lo que acota la lista es el "Ver más", no un filtro que el usuario no puso.
- **Informes descargables:** el PDF exporta **exactamente lo que se está viendo**, con los mismos filtros aplicados. Y el encabezado **declara qué filtros había puestos** — un informe que no lo dice es peligroso: el que lo recibe lee un balance que no es el balance. Si no hay filtros, no se escribe nada: un informe sin filtrar no aclara que no filtró. En Actividad, el animal NO va entre los filtros sino **destacado en grande**: un informe de un solo caballo se lee muy distinto que uno de todo el campo. Los totales se calculan sobre lo exportado, nunca sobre el mes entero.
- **El botón de generar informe se ve IGUAL en las tres pantallas** (`variant="default"`, en Caja, Hacienda y Actividad). Es la misma acción, así que no puede tener un color por vista. En particular **no va en rojo**: en esta app el rojo significa "esto requiere atención" —plan vencido, sanidad vencida, egresos— y un botón de descarga en rojo le enseña al usuario que el rojo no siempre es urgente.
- **Hacienda exporta EXCEL, no PDF** (`excel.ts`). El listado se trabaja: se filtra, se ordena y se le suman columnas del lado del contador o del veterinario, y eso en un PDF no se puede. Los informes de Caja y Actividad siguen en PDF porque son documentos para leer y mandar, no planillas.
- **Excel y PDF comparten `COLUMNAS_HACIENDA` y `filasDeHacienda()`.** Es lo que impide que las dos exportaciones digan cosas distintas del mismo campo.
- **El Excel declara los filtros ARRIBA de la tabla, y sólo si hay alguno puesto.** Misma regla y mismo motivo que el PDF: quien recibe una planilla de tres animales sin saber que estaba filtrada entiende que el campo tiene tres. Sin filtros no se escribe nada encima, así la exportación completa —el caso normal— queda como una tabla limpia desde la fila 1, lista para ordenar y filtrar dentro de Excel.
- **La librería de Excel es `write-excel-file`, NO `xlsx` (SheetJS).** La versión de SheetJS publicada en npm quedó congelada con vulnerabilidades conocidas y los arreglos sólo salen por su CDN propio. Se importa por `write-excel-file/browser` —el build de Node escribe al disco y el de navegador devuelve un objeto con `toFile()`— y va con `import()` dinámico como jsPDF: queda en su propio chunk de ~14 KB gzip.
- **Suscripción:** el DUEÑO del establecimiento paga; veterinarios y cuidadores acceden por invitación bajo la suscripción del dueño. `useSuscripcion().verificarLimite(establecimientoId)` consulta contra el `user_id` del dueño del campo, no del usuario logueado, y devuelve `{ permitido, limite, actual }`.
- **Límites de suscripción:** verificar `limite_caballos` / `limite_establecimientos` ANTES de crear, con `verificarLimite`.
- **`suscripciones` es de SÓLO LECTURA para el cliente** (migración 007). No tiene policy de INSERT, UPDATE ni DELETE, y los GRANT de escritura están revocados —TRUNCATE incluido, que no pasa por RLS—. La fila la crea un trigger sobre `auth.users` al registrarse y la escribirá la futura RPC de aprobación de pagos, ambas SECURITY DEFINER. **Nunca volver a agregarle una policy de escritura**: con la clave publishable en el bundle, un UPDATE propio alcanza para que cualquiera se regale límites y vencimiento desde la consola del navegador, y todo el cobro deja de significar nada. Cambiar un límite a mano se hace desde el dashboard, que usa service_role y no pasa por RLS.
- **El acceso lo gobierna la suscripción del DUEÑO del campo activo, no la del usuario logueado.** Es lo que permite que un veterinario invitado a un campo al día trabaje normalmente aunque su propio campo esté vencido, y que cambiar de campo en el selector cambie el estado de bloqueo. `cargarSuscripcion` recibe el `user_id` del dueño, nunca el de la sesión.
- **El día del vencimiento TODAVÍA cuenta como vigente.** A quien pagó hasta el 30 se le corta el 31, no el 30 a la mañana. La regla vive en `estaVencida()` de `suscripcion.ts` y en `suscripcion_estado_derivado(date)` en la base: **son espejo y tienen que decir lo mismo el mismo día**. Hay un chequeo específico de ese borde en el script.
- **`suscripciones.estado` es DERIVADO y es informativo — no leerlo para bloquear.** Lo escribe un trigger a partir de `fecha_vencimiento`; el candado real evalúa la fecha con `estaVencida()`. Como el trigger sólo corre cuando alguien escribe la fila, una suscripción se vence sin que nadie la toque y la columna queda desactualizada hasta la próxima escritura. **Pendiente:** el job de pg_cron que la sincroniza cada hora (la extensión todavía no está habilitada).
- **Con el plan vencido sólo quedan vivas `miPlan`, `misEstablecimientos` y `miCuenta`** (`VISTAS_SIN_SUSCRIPCION` en `navegacion.ts`). La app no fuerza la navegación con un `setVista` dentro de un efecto: **deriva** `vistaEfectiva`, así se conserva dónde estaba el usuario y vuelve solo ahí cuando el campo se regulariza. Los destinos bloqueados se **deshabilitan con un candado, nunca por opacidad** —bajar el contraste justo en el ítem que hay que poder leer es lo peor que se puede hacer— y tampoco se ocultan: esconderlos hace parecer que la app perdió las secciones y los datos con ellas.
- **Precios: `planes.precio_mensual` es la única fuente.** Ningún componente puede hardcodear ni recalcular un monto. Si el catálogo viene vacío o falla la consulta, se muestra la card "Planes a definir" — **nunca precios de relleno**: un precio inventado termina en una transferencia por el monto equivocado, que es peor que no mostrar nada. `PRUEBA` no está en el catálogo a propósito (no se vende, no tiene precio).
- **Datos de cobro sólo en `src/pago.ts`.** CBU, alias, WhatsApp y mail viven ahí y en ningún otro lado: duplicar la cadena es cómo se termina con un CBU viejo en una pantalla y una transferencia perdida. Hoy son los mismos de RodeoControl, por decisión de Gero.
- **Mi Plan entra en pantalla sin scrollear**: encabezado contenido, una tarjeta grande con el plan y tres columnas parejas abajo (uso del cupo / contacto / datos de cobro). La vista toma el alto disponible y las tarjetas se estiran hasta el pie. **NO se corta el desborde a la fuerza**: en una pantalla chica o con zoom es preferible scrollear a que el CBU quede recortado fuera de la caja sin que nadie lo note.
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
- **Las dos tarjetas de indicadores de Inicio van en UNA columna en el celular** (`base: 1`, dos desde `xs`). En dos columnas cada tarjeta queda en ~185px y el medallón más la flecha se comen 96: no alcanza ni achicando la tipografía, y la fecha de "Próxima tarea" se salía del borde.
- **El cuerpo de la cifra de un indicador depende de cuánto mide** (`cuerpoValor()` en `InicioView.tsx`). "75%" y "18/08/2026" no pueden ir al mismo tamaño. Y va con `truncate` como último recurso: una cifra cortada adentro de la tarjeta se lee como que falta algo, una que se sale por encima del borde se lee como que la app se rompió.
- **`Vista` son los destinos del navbar; `VistaKey` suma las pantallas a las que se entra desde adentro de otra** (`altaCaballo`, `fichaCaballo`, `miCuenta`). **Mi cuenta NO va al navbar**: se entra por el menú del círculo del header, que es donde se la busca, y tenerla en los dos lados la duplicaba.
- Navegación: agregar un destino es tocar SOLO `navegacion.ts`. `primario: true` lo pone en la barra de mobile; el resto vive en el panel "Más". La barra no banca más de 4 primarios + "Más" sin comerse el ancho de los labels.
- Lógica de agregación o parseo: función pura exportada en su propio módulo (`sanidad.ts`, `busqueda.ts`, `informes.ts`), ejercitada por un script de `scripts/`. No enterrarla en el render.
- **Un color por categoría de caballo, FIJO** (`COLOR_CATEGORIA` en `components/DistribucionCategorias.tsx`). Atado a la categoría y no a la posición en el gráfico: con colores por orden de aparición, la misma categoría cambia de color entre dos campos y el gráfico deja de poder leerse de memoria. Los seis pasaron el validador de daltonismo (ΔE ≥ 8 en protan/deuteran/tritan); **si se agrega una categoría hay que volver a correrlo**, no alcanza con elegir "otro color que se vea distinto". Y la referencia siempre lleva el número al lado del color: el color solo no alcanza.
- **Librerías pesadas SIEMPRE diferidas.** `jspdf` con `import()` dinámico y los gráficos con `lazy()` + `Suspense`. Cada una queda en su propio chunk (~100 KB gzip cada una) y sólo baja cuando el usuario la usa. Metidas en el bundle principal, las descarga hasta el que nunca entra a esa pantalla — y la app se usa a campo con mala señal.
- **El gráfico de Caja NO responde al filtro de mes**, a propósito: un gráfico de un solo mes es una barra sola. Su rango se elige DENTRO de la tarjeta, nunca en la fila de filtros de la página, para que quede claro qué gobierna cada control. El mes elegido arriba se marca con una línea de referencia; si queda fuera del rango, se avisa con texto en vez de estirar el rango solo.
- **Un mes sin movimientos va igual, en cero.** `series.ts` genera los meses por calendario y no a partir de los datos: si un mes vacío se saltea, el gráfico muestra marzo pegado a mayo y la tendencia se lee mal.
- **PDF: los números en `informes.ts`, el dibujo en `pdf.ts`.** Esa separación es la que permite verificar los totales y los textos con un script, sin abrir un visor. **Cambiar el estilo del PDF es tocar SÓLO `pdf.ts`.**
- **El logo ya NO está duplicado**: `public/logo-cabaldata.png` es la única fuente y lo usan tanto `components/LogoCabalData.tsx` (pantalla) como `pdf.ts` (informes, que lo pasa a escala de grises por canvas porque la hoja es en blanco y negro). Antes el caballo estaba dibujado dos veces —componente de React + trazos SVG— y cambiar la marca obligaba a tocar los dos lados.
- **Filtros y buscador (Hacienda y Bajas):** buscador y filtros **siempre a la vista**, en una sola tarjeta y sin botón que los despliegue. Antes vivían detrás de un `Collapse` con un contador de filtros puestos; el contador existía justamente para avisar de un filtro que no se veía, así que mostrándolos el problema desaparece de raíz. Dos reglas más, que siguen valiendo: las **tarjetas de conteo NO cambian con el filtro** (si el número grande baja al filtrar, nadie sabe cuántos animales tiene), y el vacío distingue **"ninguno coincide"** de **"no hay animales"**.
- **En CELULAR los filtros sí van detrás de un botón "Filtros", y el botón LLEVA EL CONTADOR.** No contradice la regla de arriba, la completa: en escritorio los cuatro selects entran sin costo, en 360px se comen la pantalla entera antes de que aparezca el primer animal. El contador es lo que hace tolerable esconderlos — un filtro activo que no se ve en ningún lado es cómo se termina mirando una lista recortada creyendo que es toda la hacienda. En el celular el buscador, "Filtros" y el cuadrado de ordenar van en UNA línea.
- **Las cuatro columnas del registro van en orden de importancia: Actividad · Detalle · Cargado · Importe.** La hora de carga es un metadato y había quedado en la columna del medio, que es la más visible. **El detalle es contenido y va en `gray.7`; la carga es metadato y va en `dimmed`** — en el mismo gris se leían como una sola cosa partida al medio. **UNA línea por actividad, siempre**: lo que no entra se corta con puntos suspensivos (`layout="fixed"` + `truncate`). Con el detalle a dos líneas, las filas medían distinto según lo que hubiera escrito el veterinario y la lista se veía dispareja. El importe va **alineado a la derecha**, que es la única forma de poder recorrer los montos de arriba abajo.
- **El botón "Generar informe" del registro va AFUERA de la tarjeta de filtros, arriba contra el borde DERECHO, en rojo y con contorno bordó** (decisión de Augusto). Es la acción de la pantalla, no un control más del recorte, y el rojo es lo que se reconoce como "PDF". **Es la única excepción al rojo semántico de la app**, que en todo el resto significa "esto requiere atención": si aparece otro botón rojo que no sea un PDF, esta excepción hay que revisarla. El relleno es `red.9` y **no el rojo por defecto**: `red.6` con letras blancas da 3.3:1, por debajo del piso de 4.5:1 de la app; el 9 da 5.5:1. El bordó del contorno (`BORDO` en `ActividadView.tsx`) es un color suelto de UN botón a propósito — el día que haya un segundo botón de exportar, se muda al theme como una variante.
- **En la fila de filtros del registro, el buscador va a la IZQUIERDA y el almanaque contra el borde derecho** (decisión de Augusto). El popover del almanaque se abre con `position="bottom-end"` por eso mismo: alineado al borde izquierdo, el panel crecía hacia afuera de la pantalla.
- **En celular cada animal va en TARJETA, no en renglón** (`enTarjeta` de `ItemLista`): nombre y tipo arriba, microchip y potrero abajo, estado en el medio. Un renglón de cinco columnas en 360px deja ~60px por columna y el microchip —quince dígitos— se corta justo cuando más se lo necesita. Usa los MISMOS slots que el modo fila a propósito: con slots distintos, cada vista armaría dos veces los mismos datos.
- **Ningún `ActionIcon` baja del `size="xl"` (44px) que le da el theme.** Es el piso de área de toque de la app y no se ajusta caso por caso. La estrella de favoritos lo tenía bajado a `md`/`lg` (28 y 34px) y era el peor lugar posible: pegada al borde de una fila que entera abre la ficha, así que errarle no es "no pasó nada", es "se me abrió otra pantalla". Si 44px no entra en un lugar, se agranda el área clickeable sin agrandar el ícono — nunca al revés.
- **En celular el encabezado de Hacienda es: título + conteo arriba, "Nuevo animal" a ancho completo, y el resto en un menú de "⋯".** Con cuatro piezas en un `Group` se partían en varios renglones de anchos distintos, y "Generar Excel" terminaba con el mismo peso visual que el alta cuando uno se usa todos los días y el otro cada tanto desde la oficina. El menú es además donde caen las acciones que se agreguen después.
- **`ALTO_HEADER` vive en `navegacion.ts`**, igual que `ANCHO_NAVBAR`. Lo necesitan el AppShell y cualquier barra `sticky` que quiera quedar pegada arriba (la de selección de Hacienda): el header es `position: fixed`, así que con `top: 0` la barra se le mete por debajo y queda tapada.
- **El corte celular/escritorio es `48em`, el mismo del AppShell**, y se decide con `useMediaQuery` y `getInitialValueInEffect: false`. Con el valor por defecto se pinta una vez el layout de escritorio y recién después cambia: un parpadeo en toda la lista cada vez que se entra. La app no tiene SSR, así que medir en el primer render no puede desincronizarse con nada.
- **El nombre del filtro va DENTRO, como placeholder, no arriba en una etiqueta.** Así la fila baja de dos alturas a una y los filtros quedan alineados con el buscador. Cada `Select` lleva igual su `aria-label`: el placeholder desaparece en cuanto se elige un valor, y sin la etiqueta accesible un lector de pantalla anuncia "Yegua" sin decir nunca de qué filtro se trata.
- **Cada fila de la hacienda va en UN renglón: nombre · microchip · tipo · estado · potrero, repartidos como COLUMNAS** (`ANCHO_CAMPO` en `ListadoCaballos.tsx`). El nombre entra en el mismo reparto que el resto —no está aparte— porque si se alineara con otra regla las filas dejarían de leerse como una tabla. El potrero queda al final, pegado a la estrella. **Un campo sin valor deja su columna vacía en vez de desaparecer**: si se cayera, esa fila arrancaría corrida respecto de las de arriba. Los pesos se van a ir regulando mirando datos reales.
- **El renglón único es el prop `enLinea` de `ItemLista`, no otra implementación de fila.** Sin él, el detalle va DEBAJO del nombre, que es lo que corresponde cuando es texto corrido (una descripción, un resultado) y lo que siguen usando Agenda, Caja, Actividad y el dashboard.
- **El `secundario` de `ItemLista` va en un `<div>`, no en el `<p>` por defecto de `Text`.** El detalle de una fila no siempre es texto suelto —la hacienda le mete badges adentro— y un `<div>` dentro de un `<p>` es HTML inválido: el navegador lo "arregla" partiendo el párrafo y rompiendo el renglón.
- **El cuadrado de Hacienda hace dos cosas: ordena y filtra por favoritos.** "Sólo favoritos" es un criterio más (`soloFavoritos` en `CriteriosBusqueda`), no un prop suelto: así lo cuenta "Mostrando N de M", lo borra "Limpiar todo" y el PDF lo declara en el encabezado como cualquier otro filtro. **Los ids de favoritos NO viven en los criterios** —se guardan por dispositivo en `useFavoritos`— y se le pasan aparte a `filtrarCaballos`. Con el filtro puesto el botón se marca en dorado y cambia a estrella: un filtro que recorta la lista y no se ve en ningún lado es el problema que se resolvió sacando los filtros de atrás del `Collapse`.
- **Con "Sólo favoritos" puesto, manda el orden elegido.** `conFavoritosArriba()` fija arriba sólo cuando hay algo que separar: si están todos marcados (o ninguno), ordena normal. Sin ese caso, el botón de ordenar dejaba de tener efecto justo cuando la lista es toda de favoritos. Hay un chequeo específico en el script.
- **El vacío de la hacienda distingue TRES casos, no dos:** "no hay animales", "ninguno coincide" y **"todavía no marcaste ningún favorito"**. El tercero es el que se ve la primera vez que alguien toca "Sólo favoritos", y ahí hay que explicarle que se marca con la estrella — decirle "ninguno coincide" es correcto e inútil.
- **Los favoritos son POR DISPOSITIVO y hay que decirlo en pantalla.** Viven en `localStorage` (`useFavoritos`), así que quien marca cinco animales desde el celular y después abre la compu no encuentra ninguno — y eso se lee como "se borraron", no como "esto se guarda en cada aparato". Se aclara en el menú del cuadrado y en el vacío de "todavía no marcaste ninguno". Documentarlo sólo en el comentario del hook no alcanza: el que se confunde es el usuario, no el que lee el código.
- **El botón de ordenar dice en qué orden está la lista.** En escritorio lleva el label (`LABEL_ORDEN[orden]`) y en el celular, donde no hay ancho, se marca cuando el orden no es `ORDEN_POR_DEFECTO`. Es la misma regla que ya tenía "Sólo favoritos" en dorado: el orden no recorta la lista pero decide **qué animales ves primero**, y sin señal alguien que dejó puesto "más jóvenes primero" no tiene cómo enterarse de por qué su padrillo viejo no está arriba.
- **El renglón de escritorio lleva encabezado de columnas** (`ROTULOS_COLUMNA` en `ListadoCaballos.tsx`, con los MISMOS pesos que `ANCHO_CAMPO`). La lista ya se dibujaba como tabla; sin rótulos, un animal al que le falta el microchip deja `[vacío] · Yegua · Activo · Norte` y hay que contar posiciones contra la fila de arriba. Dos listas de pesos separadas harían que los títulos apunten a la columna de al lado, así que salen de la misma constante. En el celular no va: ahí cada animal es una tarjeta y no hay columnas.
- **La hacienda pinta de a `PASO` (25) con "Ver más", igual que el Registro de actividad.** El paso es más alto que el del registro (10) a propósito: aquél se lee de arriba hacia abajo y lo que importa es lo último, mientras que la hacienda se recorre buscando un animal. El corte se reinicia al cambiar los criterios — si no, quien abrió doscientos animales y después filtra se queda con el "Ver más" gastado. **"N de M coinciden" (filtro) y "Mostrando N de M" (pintado) son dos números distintos** y por eso están en dos lugares distintos.
- **La selección para acciones en lote es un MODO explícito**, encendido por un botón, no checkboxes permanentes. Con la casilla siempre puesta, cada toque en la lista pasa a ser ambiguo —¿abro la ficha o marco?— y se rompe el gesto ya aprendido. Durante la selección la fila entera marca, **la estrella se esconde** (dos acciones distintas a milímetros es cómo se termina marcando favorito a un animal que sólo querías mover) y **cambiar el filtro vacía la selección**: lo marcado tiene que ser siempre un subconjunto de lo que se está viendo, o se mueven animales que no se pueden contra-verificar mirando la lista. La lista sólo dibuja las casillas; la barra de acciones y el modal viven en la vista, igual que los criterios.
- **Mover de potrero en lote va por un solo UPDATE** (`moverAPotrero` en `useCaballos`), nunca por un `for` de updates sueltos: con veinte animales son veinte viajes sobre la señal de un campo, y si el décimo falla queda la mitad movida sin que nadie sepa cuál. **No escribe `potrero_desde`** — la escribe el trigger de la migración 011, que ya contempla la carga masiva.
- **Hacienda Activa e Historial de Bajas son dos vistas del navbar, no dos filtros.** Comparten `components/ListadoCaballos.tsx` (buscador + filtros + lista): se ven y se buscan igual, y lo único que cambia es qué animales entran, las tarjetas de conteo de arriba y el filtro de **Motivo de baja**, que sólo existe en Bajas. Cada vista monta el listado por separado, así que cambiar de sección arranca sin filtros puestos — no hace falta limpiarlos a mano.
- **Opciones de filtro derivadas de los datos, no de una query.** Potreros y generaciones salen de la lista de caballos ya cargada (`opcionesDePotrero`, `opcionesDeGeneracion`): ahorra una consulta y, sobre todo, evita ofrecer un filtro que devuelve cero.
- **Etiquetas legibles de los enums en `formato.ts`** (`LABEL_CATEGORIA`, `LABEL_ESTADO`, `LABEL_EVENTO`). En pantalla nunca va el valor crudo del enum: se lee "Yegua receptora", no `YEGUA_RECEPTORA`, y "Desparasitación", no `DESPARASITACION`. `LABEL_EVENTO` nació adentro de la ficha y se mudó acá cuando el Registro de actividad necesitó las mismas etiquetas: con una copia por vista, el mismo evento terminaba llamándose distinto según dónde se lo mirara. **Falta pasar por ahí Agenda e Inicio**, que todavía muestran `t.tipo` crudo en un badge.
- **Lienzo gris, tarjetas blancas.** `AppShell.Main` va en `gray.0`. Sin eso las tarjetas blancas no tienen contra qué recortarse y todo se lee como una sola hoja. Vale para TODAS las vistas — el contraste tarjeta/fondo tiene que ser el mismo en toda la app.
- **`c="dimmed"` sólo sobre blanco.** Gris 6 sobre un fondo teñido (`*-0`) queda por debajo del piso de 4.5:1. Sobre tinte usar `gray.7`; sobre marino, `rgba(255,255,255,0.82)` (nunca `dimmed`, nunca opacidad).
- **Fondo teñido = significado, no decoración.** Un bloque con fondo `{color}-0` + borde izquierdo `{color}-6` toma el color del estado semántico (rojo/naranja = requiere acción, verde = al día, marino = no sabemos), igual que `colorEstado()` o `colorUrgencia()`. No teñir "porque queda lindo".
- **`components/AvatarUsuario.tsx` es el placeholder de la foto de perfil**: hoy dibuja las iniciales sobre marino. Subir una foto necesita un bucket de Supabase Storage, que todavía no existe; cuando exista, la foto entra **sólo en ese archivo** (un `src` cuando haya URL, las iniciales como respaldo) y el header y Mi cuenta se enteran solos.
- **La marca vive en `components/LogoCabalData.tsx`**, que muestra `public/logo-cabaldata.png`. **Para cambiar el logo se reemplaza el PNG, no el componente.** Va por `public/` y no por `src/assets/` a propósito: desde `public` no pasa por el bundler, así que un archivo faltante no rompe `npm run build`. El `IconHorse` de tabler quedó adentro SÓLO como respaldo si la imagen no carga — sin él, el header muestra el ícono roto del navegador y se lee como "se cayó la app".
- **El logo va en BLANCO sobre marino** (prop `sobreOscuro` de `LogoCabalData`, filtro `brightness(0) invert(1)`). El PNG es turquesa oscuro y el header es `#2C3E50`: en su color original da **1.4:1** y el caballo se pierde adentro del fondo. En blanco da 10.8:1. Sobre tarjeta blanca (la pantalla de contraseña nueva) va en su color, sin filtro. **No es una preferencia estética**: si algún día entra un logo claro, lo que cambia es el filtro, no la regla de que tiene que contrastar. Se eligió blanco y no el dorado de la marca porque el dorado da 5.3:1 y porque el nombre que va al lado ya se dibuja en blanco — dorado + blanco se leían como dos piezas sueltas.
- **La pestaña del navegador dice `CabalData | <campo activo>`** (`tituloPestana()` en `formato.ts`, escrito desde un efecto en `App.tsx`). La app se usa con varias pestañas abiertas —un veterinario mirando un campo y el dueño otro—, y con "CabalData" a secas en todas la única forma de saber cuál es cuál es abrirlas de a una. **La marca va primero** porque la pestaña se recorta por la derecha, así que lo que sobrevive tiene que identificar a la app. Sin campo elegido queda sólo la marca: un separador colgando sin nada después se lee como un error.
- **El título lo escribe SÓLO `App.tsx`, nunca una vista.** Es el título de la ventana, no de la pantalla: si lo tocara cada vista, cambiar de sección lo pisaría y se volvería a perder de cuál pestaña es cada una. Y el efecto va con los demás hooks, **antes de cualquier `return` temprano** — después de un return, React lo rechaza porque deja de correr siempre en el mismo orden.
- **Login partido:** panel marino al 50% con la marca centrada + lienzo gris con la tarjeta del formulario. En mobile se apila y el filo dorado pasa de vertical a horizontal — eso vive en `views/login.module.css` porque las props de borde de Mantine no aceptan valores responsive, y el breakpoint es el mismo `48em` (`sm`) que usa el AppShell. Es el **único lugar de la app donde se le explica a alguien qué es CabalData**: adentro ya se asume que sabe.
- Header de desktop: logo + `CabalData` + barra separadora dorada + nombre del campo en negrita al 82% de blanco (o el selector si hay más de uno). El dorado se usa como filo o separador, nunca como fondo de botón. La separadora se alinea con el borde derecho del sidebar usando `ANCHO_NAVBAR` de `navegacion.ts` — ese número no se escribe suelto en ningún lado.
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
  npx esbuild scripts/verificar-croquis.ts      --bundle --platform=node --format=esm --outfile=tmp.mjs && node tmp.mjs
  npx esbuild scripts/verificar-ficha.ts        --bundle --platform=node --format=esm --outfile=tmp.mjs && node tmp.mjs
  npx esbuild scripts/verificar-actividad.ts    --bundle --platform=node --format=esm --outfile=tmp.mjs && node tmp.mjs
  ```
