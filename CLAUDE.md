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

## Reglas por área (`docs/reglas/`)

Las reglas de cada área viven en su archivo y **valen igual que las de acá**. Antes
de tocar un área, leer su archivo entero: ahí está el porqué de cada decisión.

| Área | Archivo |
|---|---|
| Hacienda: lista, filtros, favoritos, selección, archivados | `docs/reglas/hacienda.md` |
| Ficha del caballo, croquis, formulario de alta | `docs/reglas/ficha-y-alta.md` |
| Potreros, labores, parcelas, mapa, `potrero_desde` | `docs/reglas/potreros.md` |
| Eventos masivos y lotes | `docs/reglas/masivos-y-lotes.md` |
| Registro de actividad, informes PDF y Excel | `docs/reglas/actividad-e-informes.md` |
| Suscripción, planes, Mi Plan, plan vencido | `docs/reglas/suscripcion.md` |
| Bienvenida y guía del usuario nuevo | `docs/reglas/bienvenida.md` |
| Landing pública (`public/inicio/`) y el salto desde `index.html` | `docs/reglas/landing.md` |

**Una regla nueva de un área va a su archivo, no acá.** CLAUDE.md se carga entero en
cada conversación y tiene un límite de 150k caracteres; acá queda lo que vale para
toda la app (arquitectura, base, dominio del animal, patrones de UI).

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
                     # 012 POTRILLA → POTRANCA,
                     # 013 condición del animal + eventos de sanidad,
                     # 014 varias condiciones por animal (array),
                     # 015 labores + parcelas + estado del potrero,
                     # 016 la categoría se parte en cuatro ejes:
                     #     categoria (etapa) + tipo + estado_reproductivo +
                     #     calificacion; PREÑADA sale de condiciones,
                     # 017 genealogía por NOMBRE (padres de otro campo),
                     # 018 índice de `datos_extra.batch_id` (eventos en lote),
                     # 019 lotes (grupos de manejo) + caballos.lote_id,
                     # 020 pelaje NOMENCLADO + datos propios del origen
                     #     (centro, pelaje de la receptora, observaciones),
                     # 021 categorías REPRODUCCION y PASEO,
                     # 022 catálogo de planes + cupo TOTAL de la cuenta
                     #     (RPC cupo_caballos),
                     # 023 equipo: roles ADMINISTRADOR/PEON/VETERINARIO,
                     #     código de 6 números, RLS de caja y labores por rol,
                     # 024 evento ANEMIA (análisis de AIE),
                     # 025 evento MOVIMIENTO (entre potreros)
scripts/
  verificar-busqueda.ts      # ejercita src/busqueda.ts (ver Comandos)
  verificar-informes.ts      # ejercita src/informes.ts (ver Comandos)
  verificar-periodo.ts       # ejercita src/periodo.ts (ver Comandos)
  verificar-series.ts        # ejercita src/series.ts (ver Comandos)
  verificar-caja.ts          # ejercita tipoMovimientoDeEvento() y src/caja.ts (ver Comandos)
  verificar-sanidad.ts       # ejercita la lógica pura de src/sanidad.ts (ver Comandos)
  verificar-anemia.ts        # ejercita src/anemia.ts (ver Comandos)
  verificar-datos-evento.ts  # ejercita src/datosEvento.ts (ver Comandos)
  verificar-validaciones.ts  # ejercita src/validaciones.ts (ver Comandos)
  verificar-suscripcion.ts   # ejercita src/suscripcion.ts (ver Comandos)
  verificar-geo.ts           # ejercita src/geo.ts (ver Comandos)
  verificar-croquis.ts       # ejercita src/croquis.ts (ver Comandos)
  verificar-ficha.ts         # ejercita src/ficha.ts (ver Comandos)
  verificar-condicion.ts     # ejercita efectoEnCondicion() (ver Comandos)
  verificar-actividad.ts     # ejercita src/actividad.ts (ver Comandos)
  verificar-potrero.ts       # ejercita src/potrero.ts (ver Comandos)
  verificar-categoria.ts     # ejercita efectoEnCategoria() y
                             # efectoEnEstadoReproductivo() (ver Comandos)
  verificar-colores.ts       # valida COLOR_CATEGORIA contra daltonismo
  verificar-genealogia.ts    # ejercita src/genealogia.ts (ver Comandos)
  verificar-masivos.ts       # ejercita src/masivos.ts (ver Comandos)
  verificar-lotes.ts         # ejercita src/lotes.ts (ver Comandos)
  verificar-agenda.ts        # ejercita src/agenda.ts (ver Comandos)
  verificar-parto.ts         # ejercita src/parto.ts (ver Comandos)
  verificar-errores.ts       # ejercita src/errores.ts (ver Comandos)
  verificar-bienvenida.ts    # ejercita src/bienvenida.ts (ver Comandos)
  verificar-contraste.ts     # contraste WCAG de la paleta de src/theme.ts
  verificar-telefono.ts      # ejercita src/telefono.ts (ver Comandos)
  verificar-rutas.ts         # ejercita src/rutas.ts (ver Comandos)
  verificar-codigo-campo.ts  # ejercita src/codigoCampo.ts + esAdminDelCampo() y
                             # puedeEditarLabor() (ver Comandos)
  pruebas-codigo-campo.sql   # pruebas de la 023 CONTRA LA BASE: un DO que termina
                             # en RAISE, así no deja nada (ver "Equipo y roles")
  auditar-ui.mjs             # localizador de candidatos de UI (M1-M13), copiado de RC
src/
  hooks/
    useAuth.ts             # session, user, perfil, loading, recuperandoPassword,
                           # signIn/signOut/signUp, actualizarPerfil,
                           # cambiarEmail, enviarResetPassword, cambiarPassword
    useEstablecimientos.ts # establecimientos, rolesPorCampo, rolActual, campoId,
                           # crearEstablecimiento(userId, datos) — ÚNICA implementación
                           # del alta (crea la suscripción si falta),
                           # updateEstablecimiento, contarDependencias,
                           # eliminarEstablecimiento (RPC, nunca .delete()),
                           # entrarConCodigo(userId, codigo) — RPC y recarga la lista
                           # ya parada en el campo nuevo
    useCaballos.ts         # caballos, loading, fetchCaballos(establecimientoId)
    useEventos.ts          # eventos, loading, fetchEventos(caballoId), addEvento(payload),
                           # registrarEventoMasivo(plan) — manda el plan de src/masivos.ts,
                           # no decide nada; updateEstadoCaballo(caballoId, estado, detalle?),
                           # updateDerivadosCaballo(id, parche),
                           # agendarPartos(filas) — reemplaza el parto pendiente de cada yegua
    useAgenda.ts           # tareas, loading, fetchAgenda(establecimientoId), addTarea, toggleCompletado,
                           # completarVarias(ids) — un solo UPDATE, deleteTarea
    useCaja.ts             # movimientos, loading, fetchMovimientos(establecimientoId), addMovimiento,
                           # updateMovimiento, deleteMovimiento — sólo para los MANUALES
    useEquipo.ts           # miembros, invitaciones (códigos vigentes), fetchEquipo(campoId),
                           # generarCodigo(campoId, rol), anularCodigo, guardarApodo,
                           # quitarMiembro — todo de admin; la base lo rechaza si no
    useActividad.ts        # items, loading, fetchActividad(establecimientoId) — altas + eventos + caja
                           # unificados. Cada item trae `etiqueta` (ALTA/VENTA/PARTO…), el tipo crudo
                           # que antes quedaba enterrado dentro de `titulo`
    usePotreros.ts         # potreros, loading, fetchPotreros(establecimientoId),
                           # addPotrero, updatePotrero, deletePotrero,
                           # updateGeometria(id, poligono, hectareas) — guarda sólo la
                           # forma, que es lo que edita el mapa sin formulario abierto
    useLabores.ts          # labores, fetchLabores(establecimientoId), addLabor, updateLabor,
                           # deleteLabor, aplicarEfectoEnPotrero — TODAS las del campo,
                           # no las de un potrero: la lista las necesita para la última
                           # labor de cada tarjeta y la ficha filtra las suyas de acá
    useParcelas.ts         # parcelas, fetchParcelas(establecimientoId), addParcela,
                           # updateParcela, deleteParcela
    useLotes.ts            # lotes, fetchLotes(establecimientoId), addLote, updateLote,
                           # deleteLote, asignarLote(ids, loteId | null) — un solo UPDATE
    useSanidad.ts          # eventosSanidad, fetchSanidad(establecimientoId) — sólo los eventos, NO los caballos
    useNotificaciones.ts   # avisos, noLeidas, fetchNotificaciones(campoId, userId), marcarTodasLeidas
    useRuta.ts             # vista + caballoId sincronizados con la dirección
                           # (pushState al navegar, popstate para atrás)
    useSuscripcion.ts      # suscripcion (la del DUEÑO del campo activo), planes,
                           # cargarSuscripcion(ownerUserId), cargarPlanes()
                           # verificarLimite(establecimientoId) → { permitido, limite, actual }
                           #   (RPC cupo_caballos: TOTAL de los campos del dueño)
                           # verificarLimiteEstablecimientos(userId) → mismo shape,
                           # contra los campos PROPIOS del usuario
  views/             # una vista por sección del navbar
  components/        # componentes reutilizables
  rutas.ts           # la DIRECCIÓN de cada pantalla, en los dos sentidos — PURO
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
  datosEvento.ts     # lo PROPIO de cada evento en datos_extra — PURO. El
                     # MOVIMIENTO entre potreros (origen/destino, cuándo mueve),
                     # el DOMADOR de la doma y la línea que muestran ficha y PDF
  anemia.ts          # análisis de ANEMIA infecciosa (AIE) — PURO. Estado de la
                     # ficha (Al día / Positivo / Vencido) derivado del último
                     # análisis, PLAZO_ANEMIA_DIAS (60) y los datos del certificado
  suscripcion.ts     # vencimiento del plan (vencida / por vencer / vigente) — PURO
  ficha.ts           # edad, estado de sanidad y resumen de la ficha — PURO.
                     # Todo DERIVADO: ninguna cifra sale de una columna nueva
  croquis.ts         # reseña gráfica del caballo — PURO. Trazos normalizados 0..1,
                     # validación de lo que sale del jsonb y ruta del bucket
  geo.ts             # superficie, centro y encuadre de los potreros del mapa — PURO.
                     # Único lugar que traduce entre GeoJSON [lng,lat] y Leaflet [lat,lng]
  lotes.ts           # grupos de MANEJO de animales — PURO. Quiénes están en
                     # cada lote, en cuántos potreros está repartido y cuándo
                     # un nombre está repetido
  agenda.ts          # cómo se lee la AGENDA — PURO. Secciones por cercanía
                     # (Atrasadas · Hoy · Mañana · Esta semana · Más adelante),
                     # la fecha en palabras, los atajos de "¿Para cuándo?" y
                     # los de "¿Cuándo te avisamos?" (aviso previo)
  parto.ts           # el PARTO ESTIMADO de la yegua — PURO (portado de RodeoControl).
                     # 340 días desde el servicio (meses del tacto o último SERVICIO),
                     # la fila "Parto: <yegua>" de la agenda, cuándo deja de aplicar,
                     # la ventana de la campana y los grupos de "Partos esperados"
  errores.ts         # qué se le dice al usuario cuando algo falla — PURO.
                     # `mensajeDeError(error, siNo?)` traduce Postgres, Auth,
                     # Storage y la falta de señal; lo crudo va a la consola
  masivos.ts         # UN evento sobre MUCHOS animales — PURO. Qué animales
                     # entran, cómo se reparte el costo, qué le queda cambiado
                     # a cada uno y en cuántos UPDATEs entra todo eso
  genealogia.ts      # vínculos de padre/madre/receptora/dador — PURO. Decide
                     # si el nombre tipeado es un animal DEL CAMPO o de afuera
  potrero.ts         # potreros, labores y parcelas — PURO. Días en el potrero,
                     # ocupación, carga animal, filtro del historial de labores y
                     # qué labor cambia el estado del potrero
  bienvenida.ts      # guía del usuario NUEVO — PURO. Qué renglones lleva el
                     # "¿Qué querés hacer?" de Inicio, cuándo se apaga y si
                     # al paso 1 de la bienvenida le falta algo que pedir
  telefono.ts        # teléfono de la persona — PURO (libphonenumber-js, portado de
                     # RodeoControl). País + número mientras se escribe; se
                     # guarda SIEMPRE internacional ("+54 9 2345 12 3456")
  banderas.ts        # URLs de las banderas SVG (country-flag-icons). Aparte de
                     # telefono.ts porque usa import.meta.glob y los scripts no
  caja.ts            # cómo se lee la CAJA — PURO. Origen de cada movimiento (manual /
                     # evento / labor), categoría legible, sugerencias y unificación
                     # de categorías, monto abreviado del gráfico
  pago.ts            # CBU, alias, WhatsApp, mail de soporte e Instagram — fuente única
  iconoRol.ts        # ICONO_ROL: un ícono por rol (edificio = campo propio). Fuera
                     # de types.ts porque los íconos arrastran React a los scripts
  codigoCampo.ts     # el CÓDIGO DEL CAMPO — PURO. Formato "482 913", mensaje de
                     # WhatsApp, vencimiento en hora argentina y el texto de cada
                     # rechazo. Quién entra lo decide la base, nunca esto
  validaciones.ts    # esquemas Zod de TODOS los formularios + validar()
  supabase.ts        # cliente único de Supabase — NO TOCAR
  App.tsx            # coordinador liviano
  theme.ts           # paleta (petróleo + suela), dimmed, TONOS_VARIANTE, LIENZO
  main.tsx           # MantineProvider + Notifications + estilos
```

`InicioView` es el dashboard (vista por defecto). No trae datos propios: compone
`useAgenda`, `useCaballos`, `useActividad`, `useSanidad`, `usePotreros` y
`useLotes` (estos dos sólo para la guía de primeros pasos) con un único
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
| `caballos` | croquis JSONB (reseña gráfica: trazos normalizados 0..1 + foto opcional), nombre, fecha_nacimiento, generacion, sexo (MACHO/HEMBRA), categoria (etapa: AL_PIE/DESTETE/RECRIA/EN_DOMA/NUEVO/TRAINING/TRABAJO/REPRODUCCION/PASEO/DESCANSO, **nullable**), tipo (PADRILLO/CAPADO para machos, MANADA/RECEPTORA para hembras), estado_reproductivo (EN_SERVICIO/VACIA/PREÑADA, sólo hembras), calificacion (A..E, opcional), pelaje (lista cerrada de once, migración 020), tipo_origen (NATURAL/EMBRION/CLON), centro_transferencia (embrionario o de clonación según el origen), receptora_pelaje, origen_notas, domador, microchip, estado (ACTIVO/VENDIDO/MUERTO/ELIMINADO), condiciones TEXT[] (cualquier combinación de ENFERMO/LESIONADO; vacío = sin novedad), detalle_baja, notas | padre_id, madre_id, receptora_id, dador_id → caballos (self-ref); establecimiento_id; potrero_id; parcela_id (SET NULL); lote_id (SET NULL) |
| `potreros` | nombre, hectareas, geometria JSONB (GeoJSON Polygon, CHECK sobre el `type`), color (nombre de la paleta, no un hex), estado (SEMBRADO/DESCANSO), cultivo_actual | establecimiento_id |
| `lotes` | nombre, descripcion — grupo de MANEJO, **no de ubicación**: puede estar repartido en varios potreros | establecimiento_id (CASCADE) |
| `parcelas` | nombre, hectareas — divisiones internas del potrero, **NO se dibujan en el mapa** | potrero_id (CASCADE), establecimiento_id |
| `labores` | fecha, actividad (SIEMBRA/FUMIGADA/COSECHA/FERTILIZACION/DESMALEZADA/ALAMBRADO/AGUADA/OTRO), cultivo, detalle, costo, creado_por, creado_por_nombre_en_momento | potrero_id (CASCADE), establecimiento_id |
| `eventos` | tipo (VACUNACION, DESPARASITACION, ECOGRAFIA, ANEMIA, TACTO, PREÑEZ, PARTO, SERVICIO, DESTETE, INICIO_RECRIA, DOMA, FIN_DOMA, TRATAMIENTO, ENFERMEDAD, LESION, ALTA_MEDICA, HERRADO, DENTADO, MOVIMIENTO, OTRO, BAJA, VENTA), fecha_evento, descripcion, resultado, costo, datos_extra JSONB | caballo_id, establecimiento_id |
| `imagenes` | url, tipo (CROQUIS/FOTO/RADIOGRAFIA/ECOGRAFIA/OTRO), descripcion; CHECK: caballo_id o evento_id no nulos | caballo_id, evento_id, establecimiento_id |
| `agenda` | titulo, descripcion, fecha_programada, tipo, completado, dias_anticipacion | caballo_id (opcional), establecimiento_id |
| `caja` | fecha, tipo (INGRESO/EGRESO), categoria, detalle, monto, caballo_nombre_en_momento | establecimiento_id, caballo_id (SET NULL), labor_id (CASCADE) |
| `suscripciones` | plan_nombre (default PRUEBA), estado (DERIVADO por trigger), fecha_vencimiento (default hoy+30), limite_caballos (20), limite_establecimientos (1); UNIQUE(user_id); **sólo SELECT** | user_id → auth.users |
| `planes` | nombre (PK), titulo, precio_mensual, limite_caballos, limite_establecimientos, tagline, color, orden (unique); **vacía a propósito**, sólo SELECT | — |
| `campo_miembros` | rol (ADMINISTRADOR/PEON/VETERINARIO), apodo, invitado_por; UNIQUE(establecimiento, user); **sin INSERT** (entra sólo por la RPC), UPDATE sólo de `apodo` | establecimiento_id, user_id |
| `campo_invitaciones` | rol, codigo (6 dígitos, único entre los vigentes), token (de la época del link, ya no se usa), usado (no se revive), expires_at (48 h) | establecimiento_id, creado_por |
| `intentos_codigo_campo` | user_id, created_at — los intentos FALLIDOS de entrar con código; sin grants: sólo la RPC la toca | user_id → auth.users |

RPCs (SECURITY DEFINER): `aceptar_invitacion(p_token)` (muerta: ver "Equipo y roles"),
`obtener_miembros_campo(p_campo_id)` (sólo a un admin; trae email, nombre y teléfono),
`generar_codigo_campo(p_establecimiento_id, p_rol)`, `entrar_con_codigo_campo(p_codigo)`,
`es_admin_del_campo(p_id)`,
`eliminar_establecimiento(p_establecimiento_id)` y `cupo_caballos(p_establecimiento_id)`
(migración 022: límite + animales activos de TODOS los campos del dueño).

Funciones de suscripción (migración 007): `hoy_argentina()` —usar SIEMPRE en vez de
`CURRENT_DATE`, el servidor está en UTC y adelanta el día hasta 3 horas—,
`suscripcion_estado_derivado(date)` y los triggers
`trg_suscripciones_estado_derivado` (mantiene `estado`) y
`on_auth_user_created_suscripcion` (crea la fila al registrarse, PRUEBA + 30 días).

**Borrar un establecimiento va SIEMPRE por `eliminar_establecimiento`**, nunca por un
`.delete()` desde el cliente: la función verifica en el servidor que `auth.uid()` sea el
dueño (la UI esconde el botón, pero eso no es una garantía) y borra todo en una sola
transacción. Las once FK que apuntan a `establecimientos` son `ON DELETE CASCADE`
(caballos, potreros, parcelas, lotes, labores, eventos, imágenes, agenda, caja,
campo_miembros, campo_invitaciones),
así que un único DELETE arrastra el campo entero; `suscripciones` no cuelga del
establecimiento sino del usuario y sobrevive a propósito.

## Reglas críticas de negocio

- **Soft-delete:** NUNCA hacer DELETE en `caballos`. Dar de baja = `estado = 'ELIMINADO'` (o VENDIDO/MUERTO) + `detalle_baja`. El historial (eventos, caja) debe sobrevivir.
- **`esCaballoActivo()`** de `types.ts` es la única forma de saber si un caballo está activo. Nunca filtrar por estado a mano.
- **Cascada de baja:** `updateEstadoCaballo` (en `useEventos.ts`) borra las tareas pendientes (`completado = false`) del caballo en `agenda` al cambiar su estado. Es best-effort (no bloquea si falla). Cualquier flujo nuevo que cambie el estado de un caballo debe reusar esta función, no reimplementar la cascada.
- **La CONDICIÓN del animal (enfermo / lesionado / preñada) es una columna aparte de `estado`, no un valor más.** `estado` es el ciclo de vida —sigue acá / se vendió / se murió / se borró— y de él dependen el soft-delete, los Archivados y `esCaballoActivo()`. Metiendo ENFERMO ahí adentro, un animal enfermo dejaría de contar como hacienda activa, que es lo contrario de lo que pasa en el campo. `condicion` en NULL es "sin novedad".
- **La CATEGORÍA se partió en CUATRO EJES** (migración 016, pedido del veterinario). Antes mezclaba tres preguntas en una columna —qué ES el animal (PADRILLO/CAPADO), en qué ETAPA está (POTRILLO), para qué SE USA (YEGUA_RECEPTORA)— y mezcladas no se podía contestar ninguna: un padrillo que entraba en descanso no tenía dónde decirlo sin dejar de ser padrillo. Ahora: `sexo` (biología), `tipo` (qué es), `categoria` (en qué anda) y `estado_reproductivo` (cómo viene la yegua), más `calificacion`.
- **`sexo` NO se convirtió en padrillo/capado, aunque sean "el tipo de macho".** De `sexo` dependen `padre_id → MACHO` y `madre_id → HEMBRA` y los selects de genealogía: metiendo el tipo ahí adentro, la genealogía entera se queda sin criterio. Por eso el tipo va en columna propia al lado — y de yapa entran en ella MANADA y RECEPTORA, que son lo mismo del lado de las hembras.
- **Las diez categorías valen para los DOS sexos.** Se evaluó reservar las de adulto para los machos —el pizarrón del veterinario las dibuja en una rama aparte de las yeguas— y se descartó: una yegua también entra en training y también descansa. Lo exclusivo de la hembra es el estado reproductivo, no la etapa. Por eso `CATEGORIAS_POR_SEXO` murió y en su lugar está **`TIPOS_POR_SEXO`**. **REPRODUCCION y PASEO se sumaron el 12/09/2026** (pedido de Gero, migración 021): son dos destinos de adulto que antes había que forzar dentro de TRABAJO, y con los tres en la misma etiqueta no se podía contestar cuántos animales del campo están afectados a la reproducción. ⚠️ REPRODUCCION es la **etapa**, no el estado reproductivo ni el tipo: una yegua puede estar en REPRODUCCION y además PREÑADA, y un PADRILLO sigue siendo padrillo esté en reproducción, en training o en descanso.
- **La categoría de una CRÍA la mueve el EVENTO, nunca la edad** (`efectoEnCategoria()` en `types.ts`). Un potrillo no está destetado porque cumplió seis meses: está destetado porque lo destetaron y alguien lo registró. Los rangos del pizarrón (0-6m, 6m-1,5a, 1,5-2,5a, 2,5-3,5a) son una AYUDA en el desplegable y nunca una regla — el que se desteta tarde es un caso normal, no un error de carga. Los eventos: DESTETE→DESTETE, INICIO_RECRIA→RECRIA, DOMA→EN_DOMA, FIN_DOMA→NUEVO.
- **Las categorías de ADULTO se cambian A MANO, y en lote** (`cambiarCategoria` en `useCaballos`, un solo UPDATE). Pasar de trabajo a descanso y volver es una decisión de manejo que se toma varias veces al año: atarla a un evento obligaría a inventar cuatro eventos que nadie querría cargar. Cuando termina la temporada la tropa entera pasa a descanso, y hacerlo animal por animal son cincuenta idas y vueltas.
- **El ESTADO REPRODUCTIVO es una columna, no un valor más de `condiciones`.** Los tres son EXCLUYENTES —una yegua no puede estar vacía y preñada a la vez— y las condiciones son un conjunto libre donde nada lo impedía. Además faltaban los otros dos: EN_SERVICIO y VACIA no son condiciones sanitarias, y meterlas ahí les daba tres badges más compitiendo con ENFERMO por el lugar visible de la fila. La regla vive en `efectoEnEstadoReproductivo()`: SERVICIO→EN_SERVICIO, PARTO→VACIA, TACTO/PREÑEZ según el resultado. **Sólo HEMBRA**, con el guard en la función pura y un CHECK de dos columnas en la base.
- **`null` en el estado reproductivo es "todavía no se sabe", NO "vacía".** Una yegua que nadie revisó no fue declarada vacía por nadie. Por eso no lleva badge, el filtro tiene la opción explícita "Sin registro" y la corrección manual puede volver a ese valor — sin eso, un tacto cargado por error no tenía vuelta atrás salvo afirmando algo falso.
- **La CALIFICACIÓN va de A (mejor) a E y es OPCIONAL.** Es la segunda excepción a "todos los campos del alta son obligatorios" después de las observaciones: a un potrillo al pie nadie le puede poner una A todavía, y exigirla garantiza que se cargue cualquier cosa para pasar de pantalla. `null` no es una E. Se guarda la LETRA y no un número —traducida a 1..5 hay que recordar cada vez si el 1 es el mejor— y **el color nunca va solo**: la letra se muestra siempre al lado.
- **Un animal puede tener VARIAS condiciones a la vez** (migración 014). Un animal enfermo se lesiona sin dejar de estar enfermo. Por eso `condiciones` es un `TEXT[]` y no un valor único: la primera versión guardaba una sola y marcarle una lesión a un enfermo le borraba la enfermedad. Se descartaron los valores combinados tipo `ENFERMO_LESIONADO`, con los que cada condición nueva multiplica la lista. **La preñez salió de acá en la 016**: las condiciones se acumulan y los estados reproductivos son excluyentes.
- **Las condiciones se leen SIEMPRE con `ordenarCondiciones()`**, que ordena por `ORDEN_CONDICIONES` y saca repetidos. El orden es **por urgencia y no por orden de carga**: si dependiera de eso, el mismo animal se leería distinto según en qué orden se enfermó y quedó preñado. Lo que requiere acción va primero, así **cortar por el final en una lista angosta nunca esconde lo que hay que atender**.
- **En pantalla se muestran los badges de las condiciones, y si no hay ninguna, el del estado** (`badgesDeEstado()` en `formato.ts`, que devuelve una LISTA y nunca vacía). "Activo" se ve **sólo cuando no hay otra cosa que decir**. En las **listas** de animales ni eso: ahí va "Sin novedad" en gris (`sinNovedad()`, ver [hacienda.md](docs/reglas/hacienda.md)). La excepción es el ciclo de vida: un animal vendido dice "Vendido" aunque tenga condiciones viejas encima — lo primero que hay que saber de un animal que no está más es que no está más.
- **En el renglón de la hacienda entran DOS badges y el resto se anuncia con "+N"** (`MAX_BADGES_EN_FILA`). Tres no entran sin romper el renglón único, y dejar que se corten solos esconde justo el dato que hay que ver. En la tarjeta del celular van todos: ahí apila y no hay renglón que romper. La ficha siempre los muestra todos — es la pantalla del animal.
- **El menú manual de Condición es de CASILLAS, no de opciones excluyentes.** Tildar una no puede destildar las otras, que es exactamente el bug que se está corrigiendo. Lleva "Quitar todas" aparte para el caso de dejarlo sin novedad.
- **El filtro de condición filtra por PERTENENCIA, no por igualdad.** Pedir "las preñadas" tiene que traer también a la que además está enferma: con una comparación por igual, el animal que más importa vigilar era justo el que no salía en ninguna lista.
- **El CHECK de `condiciones` prohíbe repetidos con una suma de `CASE`, no con `SELECT DISTINCT`**: un CHECK de Postgres **no admite subconsultas** (error 0A000), así que la versión obvia ni siquiera se puede crear. Contar cuántos valores aparecen y exigir que dé igual al largo del array logra lo mismo — pero **si se agrega o se saca una condición hay que tocarla en los dos lados del CHECK**, que es exactamente lo que hizo la 016 al sacar PREÑADA.
- **Qué evento cambia las condiciones lo decide `efectoEnCondicion()` de `types.ts`, nunca un `if` dentro de un formulario.** Cada evento **suma o resta** del conjunto que el animal ya tenía, nunca lo reemplaza entero: ENFERMEDAD suma ENFERMO, LESION suma LESIONADO, ALTA_MEDICA saca lo sanitario, PARTO saca la preñez, TACTO y PREÑEZ dependen del resultado. Cada regla tiene su caso borde en `verificar-condicion.ts`: **`ALTA_MEDICA` saca lo sanitario pero NO la preñez**, y **`PARTO` saca la preñez pero NO cura una enfermedad**. Y devuelve `cambia: false` cuando el conjunto resultante es igual al que había — sin eso, registrar dos enfermedades seguidas avisaba "ahora figura como enfermo" de algo que ya era así, y escribía en la base al pedo.
- **`TRATAMIENTO` NO cura, a propósito** (decisión de Gero). Registra el historial de lo que se le está haciendo al animal, que sigue enfermo hasta que haya un `ALTA_MEDICA`. Es la diferencia entre "lo estoy atendiendo" y "ya está": si el tratamiento curara, no habría forma de saber cuáles siguen en tratamiento.
- **El resultado de un TACTO o una PREÑEZ es un desplegable (Preñada / Vacía), no texto libre.** De ese valor depende que el animal quede marcado, y escrito a mano "preñada"/"PREÑADA"/"positivo" son tres respuestas distintas para la base y ninguna se puede usar. Se guarda en `eventos.resultado`, que ya existía — no hace falta columna nueva. **Un tacto sin resultado cargado no cambia nada**: no autoriza a afirmar ni que está preñada ni que está vacía.
- **`PREÑADA` sólo se le aplica a una HEMBRA**, y la regla vive en `efectoEnEstadoReproductivo()`, no sólo en el formulario. La ficha ya no ofrece el resultado para un macho, pero el guard va igual en la función pura: es el único lugar que lo garantiza para cualquier camino futuro (una carga masiva, una RPC), mismo criterio que el trigger de `potrero_desde`.
- **El aviso al guardar enumera el conjunto RESULTANTE, no lo que se sumó o restó** (`textoCambioDeCondicion()`). Lo que hay que poder verificar de un vistazo es que la preñez **sigue ahí** después de marcar una enfermedad: con "se agregó Enfermo" a secas, quien viene de la versión que pisaba las condiciones no tiene cómo saberlo. Usa las etiquetas tal cual, sin concordar en género, para que la misma frase sirva para un padrillo y para una yegua.
- **La corrección manual de la condición existe y dice que no deja rastro.** El menú "Condición" de la ficha es el escape para cuando nadie cargó el evento; el camino normal es registrar el evento, que es lo que se lee dentro de seis meses. El menú lo aclara con todas las letras en vez de ofrecerse como equivalente.
- **En las listas el microchip va abreviado a los últimos cuatro dígitos** (`microchipCorto()` en `formato.ts`), con "…" adelante. Quince dígitos ocupaban la columna más ancha de la hacienda para aportar, en la práctica, el final — es el mismo motivo por el que el buscador es la única excepción a "buscar por el comienzo" y matchea el chip por cualquier parte: la gente se acuerda de los últimos. **El "…" no es decoración**: sin él, cuatro dígitos sueltos se leen como el chip entero y quien compara contra un papel piensa que el dato está mal cargado. El completo queda en el `title` de la celda y en la ficha.
- **Generación equina:** texto manual ingresado por el usuario (ej: `P-24`, `P-25`). NO calcularla desde la fecha de nacimiento.
- **Genealogía self-referencing:** `padre_id` solo puede apuntar a un MACHO, `madre_id` solo a una HEMBRA. Al armar selects de padre/madre en formularios, filtrar las opciones por sexo.
- **Microchip: OPCIONAL, y si se carga son 15 dígitos.** Pasó por dos reglas antes de ésta —primero exceptuaba a Criollo y Mestizo, después era obligatorio para todos—; lo que importa de las tres es que **la raza no entra en la decisión**, que es de donde salía la confusión. **Se guarda normalizado a dígitos**: el usuario puede tipearlo con puntos o guiones, pero a la base va sólo el número — si no, el mismo chip cargado con distinta puntuación queda como dos chips distintos y el control de duplicados no sirve.
- **Lo OBLIGATORIO del alta son CINCO campos**, y son los que identifican y clasifican al animal: **nombre, sexo, tipo, categoría y generación**. Todo lo demás —potrero, fecha de nacimiento, microchip, pelaje, raza, tipo de origen, genealogía, calificación, observaciones— se completa después desde la ficha. El potrero salió el 27/08/2026 por el mismo motivo que los otros: **un campo sin ningún potrero cargado no podía dar de alta ningún animal**, que es el mismo bloqueo que ya había pasado con la genealogía. El motivo (decisión de Gero, 27/08/2026, que revierte la de Tomás de "todos obligatorios"): un animal que entra al campo un sábado a la tarde tiene que poder quedar cargado aunque falte el pelaje o nadie tenga el lector de chips a mano, y **un formulario que no deja guardar termina en un papel que después no se pasa nunca**.
- **Opcional NO es "sin reglas".** Lo que se carga se sigue validando igual: el microchip tiene que tener sus 15 dígitos, el pelaje y la raza no pueden llevar números, el origen tiene que ser uno de los tres, y los duplicados se chequean cuando hay algo con qué comparar. Aflojar la obligatoriedad no afloja el formato — un chip de 8 dígitos no identifica a nadie. Hay un bloque entero de esto en `verificar-validaciones.ts`.
- **Todo vacío se guarda como NULL, nunca como `""`.** "No se cargó el pelaje" y "el pelaje es la cadena vacía" tienen que llegar distintos a la base; en el microchip además es lo que impide que dos animales sin chip se lean como el mismo al buscar duplicados.
- **El tipo de origen arranca VACÍO, no en `NATURAL`.** Con un default puesto, un alta rápida deja a todos los animales declarados como naturales sin que nadie lo haya dicho — misma regla que no fabricar una cifra cuando falta el dato: un origen inventado no se distingue después de uno real.
- **Cada vínculo genealógico se ELIGE de la lista o se ESCRIBE a mano, en el mismo campo** (migración 017, `src/genealogia.ts`). El padrillo que sirvió muchas veces está en otro haras y no tiene por qué estar en esta base: con un `Select` puro ese caso no tenía forma de cargarse y **el dato se perdía entero por no poder representarlo**. Se guarda `{vinculo}_id` si el nombre coincide con un animal del campo —vínculo navegable, que sobrevive a que le cambien el nombre al padre— y `{vinculo}_nombre` si no. **NUNCA los dos**, y lo garantiza un CHECK: dos fuentes para el mismo dato terminan diciendo cosas distintas.
- **Un nombre que coincide con un animal del campo PERO del sexo equivocado es un ERROR, no un nombre libre.** Quien escribió "Guapa" en el campo del padre cree que la seleccionó; guardarlo como texto de afuera le daría la razón sin avisarle nunca de que Guapa es una yegua. La comparación va por `normalizarTexto()` como el buscador y los duplicados, y **por nombre completo, no por comienzo de palabra**: acá no se busca, se identifica — "Tru" no es Trueno, es un animal que se llama Tru.
- **En la ficha, un vínculo de afuera lleva el badge "Otro campo".** Sin él se lee igual que uno de acá y alguien lo va a buscar a la hacienda sin encontrarlo nunca. Y el nombre de un vínculo real **se resuelve contra la lista, no se guarda copiado**: si al padre le corrigen el nombre, la ficha del hijo lo dice bien sola. Es lo contrario de `caballo_nombre_en_momento` en `caja`, y a propósito — allá se congela un hecho histórico, acá se apunta a algo vivo.
- **Qué se pide según el origen sale de `vinculosVisibles()` y `camposDeOrigenVisibles()`, y lo usan el formulario, la ficha, el PDF Y el guardado.** Con dos listas separadas, escribir un centro embrionario y después cambiar el origen a Natural lo guardaba igual: invisible en pantalla y presente en la base, que es la peor clase de dato porque nadie puede verlo para corregirlo. El reparto (migración 020, pedido de Gero):
  - **NATURAL** —y también sin origen elegido— pide **padre y madre**. Esconderlos hasta contestar una pregunta que es opcional volvería obligatorio al tipo de origen por la puerta de atrás.
  - **EMBRIÓN** pide **padre · madre · Nº de receptora · centro embrionario · pelaje de la receptora · observaciones**. Padre y madre habían salido en la 020 y **volvieron el 12/09/2026** (corrección de Gero, que revierte aquella decisión): la receptora no los reemplaza —es quien lo gestó, no de quién es hijo—, y en un haras los padres de un embrión son justamente el dato de más valor. Sin esos dos campos no había dónde cargarlo.
  - **CLON** pide **centro de clonación · observaciones**. Un clon no tiene padres.
- **El DADOR salió de los dos orígenes y ya no se carga en ninguna pantalla** (migración 020). Las columnas `dador_id` / `dador_nombre` **no se borran** —el CHECK de la 017 las cruza— pero nadie las escribe. Si alguien las vuelve a ofrecer "para completar el catálogo", rompe un chequeo específico de `verificar-genealogia.ts` y tiene que leer por qué están afuera.
- **La RECEPTORA se carga como NÚMERO, en un campo de texto libre, y el vínculo se mantiene si ese número coincide con una yegua del campo.** La mayoría de las veces la receptora es del centro y no está cargada acá, así que un desplegable de yeguas propias no tiene nada para ofrecer; pero cuando el número SÍ es de una yegua del establecimiento el vínculo navegable se guarda igual. Lo resuelve `resolverVinculo()`, el mismo camino que el padre y la madre — no hay una segunda regla.
- **Las observaciones del ORIGEN (`origen_notas`) son una columna aparte de `notas`.** Aquéllas son del animal y se leen en su ficha; éstas son de cómo se originó y acompañan al centro y a la receptora. Con una sola columna, corregir una pisa la otra.
- **La genealogía es OPCIONAL** (decisión de Gero, 27/08/2026, que revierte la de Tomás). Padre, madre, receptora y dador se pueden dejar vacíos, y los selects lo dicen con el placeholder **"Sin registro"** en vez de "Seleccioná": el vacío es una respuesta válida —el dato todavía no se sabe—, no un paso que falta. Tampoco llevan asterisco de obligatorio: un campo marcado como obligatorio que después deja guardar vacío enseña que los asteriscos de la app no significan nada.
- **Por qué se dio vuelta:** la regla anterior los exigía siempre, con la consecuencia anotada entonces como aceptada de que en un campo sin animales no se podía dar de alta el primero. **El caso apareció de verdad** (27/08/2026: el campo quedó con un solo animal y no se podía ni editar ni agregar otro), y ahí quedó claro que la regla no protegía la genealogía sino que impedía que existiera. Hay un chequeo específico de ese caso en `verificar-validaciones.ts` — si alguien vuelve a exigirla, rompe ahí.
- **Lo que SÍ se sigue validando es la COHERENCIA de lo que se carga**: el padre tiene que ser un macho y la madre una hembra (`erroresGenealogia`). Un vínculo cargado MAL es un error; uno sin cargar es un dato que todavía no se sabe, y son cosas distintas.
- **El PELAJE es una lista CERRADA de once** (`Pelaje` / `PELAJES` en `types.ts`, `LABEL_PELAJE` en `formato.ts`, CHECK `caballos_pelaje_check` en la migración 020): Zaino, Zaino colorado, Alazán, Tostado, Tordillo, Tobiano, Overo, Gateado, Lobuno, Moro, Rosillo. Era texto libre, y con eso "Alazan", "alazán" y "Al." eran tres pelajes distintos para la base: ninguno se podía contar, filtrar ni comparar. Sigue siendo **opcional** —vacío = todavía no se cargó—, pero lo que se carga tiene que ser uno de los once. **Se guarda la CLAVE sin tildes y la etiqueta se pone en pantalla**: con la tilde adentro del valor, el mismo pelaje llega distinto a la base según cómo lo tipeó quien escribió el código. Los `Select` van **`searchable`**: son once y escribir "tor" llega a Tordillo más rápido que recorrerlos con el dedo. El pelaje de la **receptora** usa la MISMA lista — son la misma clase de dato y tienen que poder compararse. Los valores viejos que no coincidían exactamente con uno de los once quedaron en **NULL y no se mapearon a ojo**, mismo criterio que la 012 y la 016.
- **La RAZA sigue siendo SÓLO texto, sin números** (`textoSinNumerosOpcional` en `validaciones.ts`) y opcional desde el 27/08/2026. "Cuarto de Milla" se describe con palabras: un dígito ahí adentro es siempre un dedazo. El **centro** (embrionario o de clonación) queda **afuera** de esa regla — "Haras El 25" es un nombre de establecimiento legítimo—, y la **generación** también: `P-24` es justamente un código con número.
- **Corregir el SEXO borra el estado reproductivo, y hay que decirlo antes de guardar** (`estadoReproductivoTrasCambioDeSexo()` en `types.ts`). No es una preferencia: el CHECK `caballos_estado_reproductivo_check` cruza las dos columnas, así que un UPDATE que cambia el sexo **sin limpiar esa columna es RECHAZADO por Postgres** y la edición falla con un "violates check constraint" crudo delante del veterinario. Por eso `estado_reproductivo` viaja en `CaballoPayload` aunque no sea un campo del formulario. Al revés no se inventa nada: una recién corregida a hembra queda en `null` ("todavía no se sabe"), no en VACIA. El formulario muestra un aviso naranja con el estado que se va a perder — sin él, el dato más caro de un haras desaparece en silencio.
- **Tipo según sexo:** `TIPOS_POR_SEXO` en `validaciones.ts`. MACHO → PADRILLO / CAPADO; HEMBRA → MANADA / RECEPTORA. Los cuatro repartidos sin superposición, con un CHECK de dos columnas en la base como segunda barrera: el front da el mensaje entendible, el CHECK es el que lo garantiza cuando el camino no pasa por el formulario. **Cambiar el sexo en el formulario LIMPIA el tipo**: dejarlo puesto mostraría un valor que ya no está entre las opciones, que se ve como un campo vacío con algo cargado adentro.
- **Los seis valores viejos de `categoria` quedaron FUERA del CHECK, no como valores tolerados** (migración 016, misma decisión que la 012 con POTRILLA): aceptando los dos juegos, el mismo animal se podría cargar de dos formas y los conteos por categoría darían distinto según quién lo cargó. Los animales ya cargados quedan en **NULL y no se mapean**: un POTRILLO podía ser un al pie, un destete o una recría según su edad, y elegir por él es fabricar un dato que después nadie puede distinguir de uno real. En pantalla dicen **"Sin categoría"** (`textoCategoria()`) y, si les falta el tipo, **"Sin tipo"** (`textoTipo()`), no un guión — el guión se lee como "este dato no aplica" y acá sí aplica, falta cargarlo.
- **Fecha de nacimiento: OPCIONAL, y si se carga cae en la ventana de los últimos 20 años** (`ANIOS_HACIA_ATRAS` en `validaciones.ts`), sin fechas futuras. Que sea opcional **destraba el riesgo que estaba anotado acá**: hasta el 27/08/2026 un animal comprado de más de 20 años no se podía cargar de ninguna manera —la fecha era obligatoria y su año real caía fuera de la ventana—, así que la única salida era inventar una. Ahora se carga sin fecha, que es la verdad: no se sabe cuándo nació. Si el caso se vuelve frecuente, lo que hay que subir sigue siendo esa constante. Hay un chequeo de los dos lados en `verificar-validaciones.ts`.
- **Sin fecha de nacimiento no hay edad, y se dice con un guión.** `edadDe()` devuelve `null` y al ordenar por edad esos animales **van al final en los dos sentidos** (`ordenarCaballos`): dejándolos ordenar como cadena vacía quedarían primeros en "más viejos", o sea la app diría que el animal más viejo del campo es uno del que no sabemos cuándo nació. El resto de las fechas (evento, agenda, caja) usa un rango ancho 1900-2100 que sólo atrapa dedazos de año — la agenda NO puede llevar la ventana de nacimiento porque programar a futuro es justamente para lo que sirve.
- **Duplicados dentro del campo:** el **microchip** se compara contra TODOS los animales, incluidos los dados de baja (es un identificador físico único: repetido significa que un registro está mal). El **nombre**, sólo contra la hacienda activa (reusar el nombre de un animal vendido diez años después es normal).
- **El RENSPA se escribe SOLO con sus puntos y su barra** (`formatearRenspa()` en `formato.ts`). Son trece dígitos con cuatro separadores en posiciones fijas —`01.118.0.01327/00`— y ponerlos a mano es donde se cuela el error que después nadie encuentra: un punto de más o la barra donde va un punto, en el número con el que el campo está inscripto en SENASA. **Se arma siempre desde los dígitos**, nunca agregando separadores al final de lo que ya hay: así escribirlo, pegarlo ya formateado del portal o borrar desde el medio dan todos el mismo texto. El separador aparece con el **primer dígito del grupo siguiente** y no apenas se completa el anterior — dejando "01." pegado, el backspace borra el punto y el campo se lo repone en el acto, con el cursor trabado (hay un chequeo de ida y vuelta en `verificar-validaciones.ts`). **El formato NO se valida en el esquema**: sigue como texto libre (decisión pendiente anotada en `validaciones.ts`), porque la máscara ya garantiza la forma y una variante inesperada trabaría el alta.
- **Comparar texto tipeado a mano:** siempre con `normalizarTexto()` de `formato.ts` (sin tildes, sin mayúsculas, sin espacios de sobra) y el microchip con `soloDigitos()`. Lo usan el control de duplicados y el buscador de Hacienda: si los dos no normalizan igual, buscar un animal por un nombre con tilde falla. **Nunca comparar strings crudos.**
- **El buscador se comporta IGUAL en Hacienda, Agenda y Caja**: `coincideEnCampos()` de `formato.ts`, por comienzo de palabra y sin tildes ni mayúsculas. Se aprende una vez y sirve en toda la app — no reimplementar el matcheo en una vista.
- **La semana va de LUNES a DOMINGO** (`lunesDeLaSemana()` en `periodo.ts`). Calculado a mano y no con `startOf('week')` de dayjs, que arranca en **domingo**: con eso, un domingo caía en la semana siguiente. Hay un chequeo específico para ese caso en el script.
- **El período elegido se dice con todas las letras.** Las tarjetas de Caja llevan la etiqueta real ("Ingresos · Hoy", "Ingresos · Marzo 2026"), nunca un "del mes" fijo — con el período en un día, decir "del mes" es mentira. Lo mismo en el título del PDF y en el nombre del archivo. El nombre del mes sale de `etiquetaDePeriodo()` en `periodo.ts` y de ningún otro lado: `informes.ts` tenía su propia tabla de meses y con dos, el papel podía decir una cosa y la pantalla otra.
- **La semana del período tiene ANCLA opcional (`EstadoPeriodo.semana`) y sin ancla es la de hoy.** La escribe sólo la navegación con flechas, que es la única que necesita pararse en una semana que no es la de esta semana; Agenda y Caja nunca la tocan y por eso su "Semana" sigue significando lo mismo que antes. El ancla pasa igual por `lunesDeLaSemana()`: así da lo mismo que apunte al lunes o al domingo — y el domingo es justamente el borde que ya rompía con dayjs. Hay chequeos de los dos casos en el script.
- **El almanaque del período es UN botón con un popover** (prop `calendario` de `SelectorPeriodo`), no una fila de controles sueltos. Adentro van la granularidad, el calendario de Mantine y el pie con "Todo el historial" y "Hoy"; afuera queda sólo el botón, **con ancho fijo**. No es estética: con los controles sueltos, elegir "Mes" cambiaba la forma de la fila y **todo lo que estaba al lado se corría de lugar** (rechazado explícitamente por Augusto). Lo usan el Registro de actividad y Caja (desde el 10/12/2026, al lado del título: manda sobre los totales y tiene que estar antes que ellos). La Agenda ya no tiene selector de período: va por secciones (ver más abajo). Dos reglas que hacen que se entienda: cambiar de granularidad **conserva dónde estabas parado** (`cambiarTipoDePeriodo()` — de "Marzo 2026" a semana se queda en marzo, o revisar un mes viejo día por día sería imposible), y **"Hoy" conserva la granularidad** (`volverAHoy()` — desde "Marzo 2026" cae en el mes actual, no en el día de hoy; la única excepción es desde "Todo el historial", donde conservarla lo dejaría sin hacer nada).
- **La semana del calendario arranca en LUNES** (`DatesProvider` en `main.tsx`, `firstDayOfWeek: 1`), igual que `lunesDeLaSemana()`. Con la grilla arrancando en domingo, la semana que el filtro pinta como seleccionada queda **partida en dos renglones** y deja de leerse como una semana. El locale de dayjs (`import 'dayjs/locale/es'`) se carga ahí y una sola vez: sin ese import, el `locale: 'es'` no tiene de dónde sacar los nombres y el almanaque cae al inglés.
- **En "Semana" el calendario pinta la semana ENTERA, no el día tocado** (`getDayProps` en `SelectorPeriodo`). Marcando un solo día, el calendario diría una cosa y la lista traería siete.
- **Buscar por nombre es por el COMIENZO, no por el medio.** Escribir "t" trae a Trueno; escribir "u" no, aunque la "u" esté adentro. Se compara palabra por palabra, así que "Don Trueno" aparece con "don" y con "trueno", pero nunca con "rueno". El **microchip es la excepción**: ahí sí se busca por cualquier parte, porque son 15 dígitos y la gente se acuerda de los últimos.
- **Caja automática:** si un evento se registra con `costo > 0`, se inserta automáticamente un movimiento en `caja` (con `caballo_nombre_en_momento` copiado). **De qué lado cae lo decide `tipoMovimientoDeEvento()` de `types.ts`, nunca un literal**: `VENTA` es INGRESO (el importe es el precio de venta), todo el resto EGRESO — incluida `BAJA`, que puede tener costo de disposición. Si aparece otro evento por el que entre plata, se agrega a `EVENTOS_QUE_INGRESAN` y a ningún otro lado. La UI usa la misma función para la etiqueta del campo ("Precio de venta" vs "Costo") y para el color del importe en el historial.
- **`eventos.costo` no siempre es un costo.** En una VENTA esa columna guarda el precio de venta. Cualquier reporte que sume `costo` como si fuera gasto tiene que excluir los tipos de `EVENTOS_QUE_INGRESAN`.
- **Movimiento automático vs manual:** los movimientos que genera un evento SIEMPRE traen `caballo_id`; los cargados a mano desde Caja lo dejan en NULL (`useCaja.addMovimiento`). Esa diferencia es lo que permite distinguirlos en SQL — la migración 005 la usa para corregir sólo las filas que generó el bug. **Sólo los MANUALES se corrigen o se borran desde Caja** (`esEditableDesdeCaja()` en `caja.ts`): el de una labor lo mantiene el trigger y la próxima edición de la labor pisaría el cambio, y el de un evento es la otra mitad de `eventos.costo` — tocarlo deja a la ficha y a la caja diciendo dos importes distintos. En la planilla esos dicen "De un evento" / "De una labor" en vez de "Opciones".
- **La categoría de un movimiento se muestra con `textoCategoriaCaja()`**: los automáticos guardan el valor crudo (`TRATAMIENTO`, `FERTILIZACION`) y se traduce sólo la coincidencia EXACTA con un enum; lo escrito a mano queda tal cual. Al cargar a mano se SUGIEREN las categorías ya usadas (`Autocomplete`, sólo las de movimientos manuales) y lo tipeado se **unifica** con la que ya existe por `normalizarTexto()` (`unificarCategoria()`): sin eso "alimento" y "Alimento" son dos categorías y ninguna suma todo el gasto.
- **El tipo del movimiento manual arranca VACÍO**, con dos botones grandes (Sale / Entra). Con "Ingreso" por defecto, un gasto cargado apurado entraba como plata que entró — y casi todo lo que se carga a mano son gastos.
- **Imágenes:** siempre a Supabase Storage; guardar la URL en `imagenes.url`. NUNCA Base64 en la DB.
- **Roles:** `DUENO` (implícito: `establecimientos.user_id`), `ADMINISTRADOR`, `VETERINARIO` y `PEON` (en `campo_miembros`). La matriz y el código del campo están en **"Equipo y roles"**, más abajo.
- **Urgencia de tareas:** `urgenciaTarea()`, `colorUrgencia`, `labelUrgencia` y `textoCountdown` de `types.ts` son la única fuente del semáforo de la agenda. Una tarea pasa a `proxima` cuando entra en su ventana `dias_anticipacion` (la define el usuario tarea por tarea). No recalcular días dentro de una vista. La Agenda ya no pinta un semáforo por tarea —va por secciones de `agenda.ts`—, pero la campana y el Inicio siguen usando éste.
- **Parto estimado (portado de RodeoControl, 11/12/2026, `src/parto.ts`):** un TACTO o una PREÑEZ con resultado "Preñada" en una hembra (`dejaPrenada()`, que le pregunta a `efectoEnEstadoReproductivo()`) anota sola en la Agenda la tarea **"Parto: <yegua>"**, `tipo = 'PARTO_ESTIMADO'`, a **340 días** del servicio (`DIAS_GESTACION`, el número del relevamiento). El servicio sale de los **meses de gestación** que se eligen en el tacto (opcionales, 1-11, guardados en `datos_extra.meses_gestacion`) o, si no se eligieron, del **último SERVICIO cargado** (`servicioVigente()`: posterior al último parto y dentro de los 340 días). **Mandan los meses**: en RodeoControl la fecha de servicio la deduce la base del mismo tacto, acá una yegua puede tener dos servicios y el último no es necesariamente el que prendió. Sin ninguno de los dos no se anota nada y el formulario lo dice. **Un solo armador** (`filaAgendaParto()`) para la ficha y Masivos —en lote sólo con meses—, y **un tacto nuevo reemplaza el parto pendiente** de esa yegua (`agendarPartos`): dos "Parto: Guapa" y uno miente. Es best-effort como la caja, pero avisa en naranja si falla. **No se borra ni se completa solo** cuando la yegua pare o queda vacía: `partoYaNoAplica()` lo esconde de la Agenda, Inicio, la campana y la ficha, y la Agenda ofrece "Marcarlos como hechos" (un tacto cargado por error no tiene por qué llevárselo). En la Agenda los partos van **aparte**, en "Partos esperados" agrupados por semana hasta 45 días y por mes después; atrasados más de 30 días pasan a "Partos sin registrar" con "Sacarlos de la lista". En Inicio entran a "Tareas que necesitan atención" una semana antes (`ANTICIPACION_PARTO`).
- **MOVIMIENTO entre potreros y DOMADOR (11/12/2026, migración 025, `src/datosEvento.ts`):** el evento MOVIMIENTO pide **a qué potrero va** (obligatorio; en la ficha no se ofrece el actual) y **mueve al animal**: `potrero_id` al destino y `parcela_id` en NULL —la parcela era del potrero viejo—, con la regla en `efectoDeMovimiento()` para la ficha y Masivos; `potrero_desde` lo sigue escribiendo el trigger de la 011. En `datos_extra` guarda origen y destino **con los nombres copiados** además de los ids: es un hecho histórico, como `caballo_nombre_en_momento`, y tiene que sobrevivir a que renombren o borren el potrero. En lote, cada animal guarda SU origen y **los que ya están en el destino quedan afuera** con nombre ("ya están en ese potrero"): un movimiento del Norte al Norte sería una mentira en el historial. **"Mover a potrero" de Hacienda y la edición de la ficha siguen moviendo sin evento**. El DOMA suma el **domador**, opcional, en `datos_extra.domador` (no en la columna `caballos.domador`, que sigue sin pantalla). Lo que la ficha, su buscador y el PDF muestran de cada evento sale de `textoDatosExtra()`, una sola línea para las tres.
- **Sanidad vencida:** se DERIVA del historial de `eventos` (`VACUNACION` / `DESPARASITACION`), no de la agenda — la agenda muestra lo que alguien se acordó de cargar; esto muestra lo que nadie se acordó. Lógica pura en `sanidad.ts`. **Nunca contar "sin registro" como "vencida"**: un campo que recién empieza no tiene historial y decirle que tiene 80 prácticas vencidas es falso. Los dos estados se muestran por separado y, si nadie tiene nada cargado, el título es "Sin historial sanitario" (neutro), no "Sanidad al día" (verde).
- **Plazos de sanidad — SUPUESTO A CONFIRMAR:** `PLAZOS_SANIDAD` en `sanidad.ts` (vacunación 365 días, desparasitación 120). Elegidos hacia el extremo largo del rango a propósito: una lista que grita todos los días se deja de mirar. Varía por establecimiento y por vacuna; el día que se vuelva configurable por campo, esa constante es lo que se reemplaza.
- **Perfil del usuario (nombre, apellido, teléfono): en `user_metadata`, no en una tabla.** Se escribe con `supabase.auth.updateUser({ data })` desde `useAuth`, así que no necesita migración, ni RLS, ni un `select` extra al entrar — y sólo el dueño de la sesión puede tocar el suyo. `updateUser` dispara `USER_UPDATED`, que el `onAuthStateChange` de `useAuth` ya escucha: el nombre del header se actualiza solo. **`PerfilUsuario.nombre` no es `campo_miembros.apodo`**: aquél es global (cómo se llama la persona en toda la app), el apodo es por campo.
- **El teléfono se carga con `components/CampoTelefono.tsx` y es OBLIGATORIO en la bienvenida Y en Mi cuenta** (05/12/2026, copiado de RodeoControl). Dos partes: el **país** (bandera SVG + prefijo, con buscador; arranca en el del aparato por la zona horaria) y el **número sin prefijo**, que sólo acepta dígitos y se agrupa mientras se escribe. En Argentina el 0, el 15 y el 9 tipeados por costumbre se limpian y se guarda como **celular** (`+54 9 …`): el contacto real es por WhatsApp. **Se guarda en formato internacional**, nunca "tal cual se tipeó" como antes: así cualquier teléfono sirve para un `tel:` o un `wa.me` sin adivinar de qué país es (`telefonoInternacional()`). Qué número es válido lo decide `libphonenumber-js` para ese país (`telefonoParaGuardar()`, dentro de `telefonoObligatorio` de `validaciones.ts`), no una cuenta de dígitos. Los guardados viejos de texto libre se leen como argentinos; uno que no se entiende hace que la bienvenida vuelva a pedirlo (`faltanDatosPersonales()`).
- **En pantalla el usuario se nombra con `nombreParaMostrar()` de `formato.ts`**, que cae al email mientras no haya cargado su nombre — nunca dejar un saludo hablándole a un espacio en blanco. La única excepción es el saludo de Inicio, que prefiere "Buen día" pelado antes que "Buen día, tomas@ejemplo.com".
- **La contraseña se cambia SIEMPRE por mail**, nunca con un campo "contraseña actual": `enviarResetPassword()` manda el link y `NuevaPasswordView` lo recibe. Ese aterrizaje **no es opcional** — el link deja una sesión abierta igual que un login normal, así que sin la pantalla el usuario cae en el dashboard y nunca cambia nada. Se detecta por el evento `PASSWORD_RECOVERY` **y** por `type=recovery` en el hash de la URL: el cliente de Supabase procesa la URL al construirse, antes de que el hook llegue a suscribirse, así que el evento solo se puede perder.
- ⚠️ **Config de Supabase (Gero, una sola vez):** las *Redirect URLs* de Auth tienen que incluir `http://localhost:5173` y el dominio de producción. Si no están, el link del mail de recuperación rebota y el usuario queda a pie. Es configuración del dashboard, no una migración.
- **Cambiar el email no es inmediato y hay que decirlo.** `updateUser({ email })` manda confirmación a la casilla nueva y **hasta que no se abre, se sigue entrando con la vieja**. `MiCuentaView` muestra un aviso naranja diciendo con cuál se entra mientras tanto: sin eso el usuario cierra sesión, prueba con el email nuevo y queda afuera.
- **Notificaciones:** hoy **no hay tabla** `notificaciones`. Los avisos de la campana se derivan de datos que ya existen (agenda pendiente, sanidad vencida, límite del plan), por eso el `id` es determinístico y **el estado de leído vive en `localStorage`, por dispositivo y no por cuenta**. El id de un aviso de agenda incluye la urgencia (`agenda-{id}-vencida`): cuando una tarea próxima pasa a vencida cambia de id y vuelve a aparecer sin leer, a propósito. Sanidad entra como **un aviso agregado**, no uno por animal, para no tapar las tareas del día. Los **partos estimados** también: UN aviso, y sólo de 45 días antes a 30 después de la fecha (`partosParaAvisar()` en `parto.ts`). Si algún día hacen falta avisos que el servidor empuje (miembro nuevo, pago rechazado), ahí sí hace falta la tabla y cambia sólo `useNotificaciones`.

## Equipo y roles (migración 023, portado de RodeoControl, 05/12/2026)

- **Cuatro roles: DUEÑO · ADMINISTRADOR · VETERINARIO · PEÓN.** El dueño es implícito (`establecimientos.user_id`); los otros tres viven en `campo_miembros`. **CUIDADOR desapareció** y en su lugar entró PEON, con etiqueta "Peón" (decisión de Gero). No había ningún miembro cargado, así que no hubo nada que migrar.
- **El ADMINISTRADOR tiene los permisos del dueño salvo lo estructural**: editar y borrar el establecimiento siguen siendo del dueño solo (`MisEstablecimientosView` mira `rolesPorCampo === 'DUENO'`, y `eliminar_establecimiento` lo verifica en el servidor). Todo lo demás —caja, ventas, Mi Plan, Equipo, borrar labores y potreros— lo hace igual que el dueño.
- **Un permiso se chequea SIEMPRE con `esAdminDelCampo(rol)` de `types.ts`** (y en SQL con `es_admin_del_campo()`), nunca con `rol === 'DUENO'` suelto: con la comparación cruda el administrador queda afuera de todo lo que el dueño puede, que es exactamente el bug que hay que evitar. `null` (rol todavía sin cargar) NO administra: mejor no mostrar la caja un instante que mostrársela a un peón.
- **La matriz:** todos ven la hacienda, lotes, agenda, potreros, masivos y el registro, y cargan eventos, labores y tareas. **Sólo admin:** Caja, Mi Plan, Equipo, el evento VENTA, borrar una labor o un potrero, y los avisos del cupo y del "por vencer" en la campana. **Editar una labor:** el admin cualquiera, los demás sólo las que cargaron ellos (`puedeEditarLabor()`; una labor sin autor es sólo de admin).
- **"Carga la plata pero no la ve" (decisión de Gero).** El peón y el veterinario cargan el costo de un evento o de una labor —el dato lo tiene quien estuvo en el campo—, pero después no lo ven: ni en el historial de la ficha, ni en el Registro de actividad (sin columna Importe y sin la opción "Caja" del filtro), ni en Inicio, ni en el total de labores del potrero, ni en los PDF (`sinPlata` de `pdf.ts` saca la columna entera: vacía se leería "no costó nada"). Se corta en `useActividad` (`verPlata`) y no en cada vista. Al EDITAR una labor el costo no aparece y viaja sin tocar.
- **La base es la que garantiza; la UI sólo no ofrece.** `caja` tiene la RLS partida por comando: SELECT/UPDATE/DELETE para admin, **INSERT para cualquier miembro** —es lo que deja que un peón registre un evento con costo—. Por eso los inserts en caja van **sin `.select()`**: pedir la fila de vuelta es un SELECT y el peón no lo tiene. La VENTA de un no-admin la frena un trigger (`trg_eventos_venta_solo_admin`, 42501) aunque el formulario ya no la ofrezca.
- **El movimiento de caja de una labor EDITADA lo sincroniza un trigger** (`trg_labores_sincronizar_caja`, SECURITY DEFINER), ya no `useLabores.updateLabor`. Desde el cliente un peón no puede leer la caja: no encontraba el movimiento de su labor y le metía uno duplicado. El alta de la labor sigue insertando desde el cliente (INSERT sí tiene).
- **Se OCULTA, no se deshabilita** (`ocultas` de `SidebarNav`/`BottomNav`, `DESTINOS_SOLO_ADMIN` en `navegacion.ts`): no hay nada que el peón pueda hacer para que se le habilite Caja, y un ítem gris es una pregunta que termina en una llamada. El candado sigue siendo sólo para el plan vencido, que sí tiene arreglo. App **deriva** la vista (`vistaEfectiva`) igual que con el plan: un veterinario parado en Caja de su campo que cambia a uno ajeno cae en Inicio, y al volver vuelve a Caja. Con el plan vencido, Mi Plan lo ve todo el mundo: es la pantalla que explica el corte.
- **El selector de campo es `components/SelectorCampo.tsx`, con el formato de RodeoControl** (pedido de Gero, 05/12/2026): cada campo con el ícono de su rol (`ICONO_ROL`), "Mis campos" / "Otros campos" si hay de los dos, el activo marcado con fondo + ícono en color + "Campo seleccionado", el badge del rol sólo en los ajenos y el RENSPA sólo con más de un campo propio. Popover en escritorio, panel desde abajo en el celular. El recuadro del pie del menú mide **56px** (más alto que el Select de antes); en el celular va en el **pie del panel "Secciones"** (el de "Más"), fijo abajo igual que en el sidebar, y el header del celular dice sólo el nombre del campo (10/12/2026, pedido de Gero). Sin la entrada "Administrar mis campos" de RodeoControl: acá Mis Establecimientos ya está en el menú.
- **En un campo ajeno el header lleva el rol al lado del nombre del campo** (badge con su palabra). En los propios no: diría "Dueño" siempre y no informa nada.
- **Se entra SÓLO con el código de 6 números, no hay link** (decisión de Gero). Lo saca un admin en **Equipo** eligiendo el rol ANTES (el código lleva el rol adentro: quien entra no elige con qué mano), y se manda por WhatsApp con el mensaje armado o se dicta ("482 913"). Se tipea en la **bienvenida** ("Tengo un código del campo") o en **Mis Establecimientos** ("Entrar a otro campo"), en UN campo grande y no seis cajitas.
- **Los límites son los de RodeoControl:** dura **48 h**, sirve para **una persona**, **5 intentos fallidos por hora** por usuario y **20 códigos sin usar** por campo. El código lo sortea la base con `gen_random_bytes` (nunca el cliente) y es único entre los vigentes por un índice parcial. Un rechazo por código inválido dice lo mismo si no existe, venció o ya se usó: distinguirlos le diría a quien prueba números cuáles existieron. Un código usado o anulado **no se revive** (trigger): si no, anular uno dado por error no garantizaba nada.
- **Cambiar el rol de alguien = sacarlo del equipo y mandarle otro código.** No hay UPDATE del rol desde el cliente (sólo de `apodo`): un admin que se "baja" a peón a otro admin sin pasar por una decisión explícita es justo lo que no tiene que poder pasar con un toque.
- **`scripts/pruebas-codigo-campo.sql` es la prueba de verdad de todo esto** (63 casos: cada rol contra cada tabla, los límites, el no-revivir). Va contra la base y termina en `RAISE`, así que no deja nada. Si se toca la RLS de caja, labores, eventos o del equipo, se corre.

## Patrones de código

- Mantine v7 siempre antes que HTML nativo (`Button`, `TextInput`, `Select`, `Table`, …).
- **Las PLANILLAS (filas y columnas, tipo Excel) van todas por `components/Planilla.tsx`**. El encabezado es UN bloque petróleo pegado a la primera fila —título con medallón arriba (petróleo 8), rótulos de columna abajo en versalitas blancas (petróleo 7) y un filo suela que lo cierra—, sin aire ni línea en el medio: el título afuera flotaba sobre el lienzo gris, la tabla arrancaba **blanco sobre blanco** y las dos piezas se leían como dos cajas sueltas. Las filas van **alternadas en `petroleo.0`** (un tinte, no un gris: sobre el lienzo gris un gris no se distingue, que es lo que hacía ver la pantalla toda blanca), el hover en `suela.0` —un TERCER color, para que "la fila que estoy tocando" no se confunda con "esta fila es par"— y el interlineado es compacto (8px): con el aire de una lista entran cinco renglones en pantalla. El estilo vive en `Planilla.module.css` y **no viaja por props** — con un gris por vista, la misma planilla se ve distinta según la pantalla.
- **El alternado por `nth-of-type` no sirve cuando el cuerpo lleva bandas separadoras**: la banda del día del Registro de actividad es una fila más para el CSS, así que después de cada día el alternado se da vuelta. Para ese caso está `alternadoManual`, y la paridad la marca quien dibuja con `data-par`.
- La clase de la banda (`.banda`) la importa quien la necesite **desde el CSS module**, no desde `Planilla.tsx`: un archivo de componente que exporta constantes rompe el fast refresh de Vite.
- **`Planilla` puede ir SIN banda de título** (`titulo` es opcional). La hacienda la usa así: el título ya es el de la página, y repetido adentro del cuadro ocupaba un renglón para no decir nada. Sin banda, la tabla arranca directo en los rótulos marino, que siguen marcando dónde empieza.
- Listas: `ItemLista` / `Lista` de `components/ItemLista.tsx`. No crear otra implementación de fila — si falta algo, se le agrega un prop. Los que hay hoy además de los de contenido: **`plano`/`plana`** (fila sin borde propio, separada por una línea, para cuando la lista ya vive dentro de una tarjeta — si no, quedan cajas dentro de cajas) y **`fin`** (badges o flechas al final de la fila que SÍ acompañan el click, a diferencia de `derecha`, que es para acciones y lo intercepta).
- **En Inicio, lo plegable depende del ancho, y eso se decide en JS** (`useMediaQuery`, `62em`), no con `visibleFrom`: en el celular el panel de tareas arranca cerrado porque las tres filas más el pie miden media pantalla; en la computadora hay dos columnas y esconder lo que entra sin scrollear sólo agrega un click. Es el mismo corte en el que el saludo pasa a banner con los botones adentro — a menos de 62em el sidebar ya se comió 300px y no entran en una línea.
- **Tres cifras de resumen NO van apiladas de a una en el celular** (27/11/2026): se comían media pantalla antes del primer dato. En Potreros van en una fila de tres con el rótulo arriba; en Caja, los tres totales van en **una tarjeta de tres renglones** con el período dicho una vez (el rótulo "Ingresos · Noviembre 2026" no entra en un tercio de pantalla). Inicio es la excepción de abajo porque cada tarjeta lleva una línea de texto.
- **El gráfico de Caja no rotula las barras en cero**: doce "$0" en fila se encimaban y tapaban el único monto que importaba.
- **Las dos tarjetas de indicadores de Inicio van en UNA columna en el celular** (`base: 1`, dos desde `xs`). En dos columnas cada tarjeta queda en ~185px y el medallón más la flecha se comen 96: no alcanza ni achicando la tipografía, y la fecha de "Próxima tarea" se salía del borde.
- **El cuerpo de la cifra de un indicador depende de cuánto mide** (`cuerpoValor()` en `InicioView.tsx`). "75%" y "18/08/2026" no pueden ir al mismo tamaño. Y va con `truncate` como último recurso: una cifra cortada adentro de la tarjeta se lee como que falta algo, una que se sale por encima del borde se lee como que la app se rompió.
- **`Vista` son los destinos del navbar; `VistaKey` suma las pantallas a las que se entra desde adentro de otra** (`altaCaballo`, `fichaCaballo`, `miCuenta`). **Mi cuenta NO va al navbar**: se entra por el menú del círculo del header, que es donde se la busca, y tenerla en los dos lados la duplicaba.
- **Cada pantalla tiene su dirección** (`/hacienda`, `/agenda`, `/hacienda/animal/<id>`…, `src/rutas.ts` + `hooks/useRuta.ts`, 10/12/2026): F5, atrás y un link compartido llegan a la misma pantalla. **Inicio es `/panel`, no `/inicio`**: `/inicio/` es la landing y un F5 abriría la propaganda. La dirección se escribe sólo ya adentro de la app (el login necesita su `?registro`); una que no es de la app (`/`, `/?ingresar`) se REEMPLAZA, no se apila. **Cerrar sesión vuelve a `/` y a Inicio** (`salir()` de `useRuta`): si no, el login quedaba diciendo `/caja` y el próximo que entraba arrancaba ahí. En Vercel lo sostiene el rewrite de `vercel.json`, que deja afuera `/inicio`. Una vista nueva suma su dirección en `RUTA_DE_VISTA`.
- Navegación: agregar un destino es tocar `navegacion.ts` y su dirección en `rutas.ts`. `primario: true` lo pone en la barra de mobile; el resto vive en el panel "Más". La barra no banca más de 4 primarios + "Más" sin comerse el ancho de los labels.
- Lógica de agregación o parseo: función pura exportada en su propio módulo (`sanidad.ts`, `busqueda.ts`, `informes.ts`), ejercitada por un script de `scripts/`. No enterrarla en el render.
- **Un color por categoría de caballo, FIJO** (`COLOR_CATEGORIA` en `types.ts`, junto a los demás colores semánticos del dominio). Atado a la categoría y no a la posición en el gráfico: con colores por orden de aparición, la misma categoría cambia de color entre dos campos y el gráfico deja de poder leerse de memoria. Vive en `types.ts` y no en el componente del gráfico por dos motivos: un archivo de componente que exporta constantes rompe el fast refresh de Vite, y el validador tiene que poder leerlos sin arrastrar recharts. Los DIEZ salen de las escalas de `theme.ts` y pasan el validador de daltonismo (ΔE ≥ 8 en protan/deuteran/tritan), que **ahora es un script real** —`scripts/verificar-colores.ts`— y no una instrucción sin comando: si se agrega una categoría, se corre. **Ningún rojo en esa lista, a propósito**: en esta app el rojo significa "requiere atención". Y la referencia siempre lleva el número al lado del color.
- **Librerías pesadas SIEMPRE diferidas.** `jspdf` con `import()` dinámico y los gráficos con `lazy()` + `Suspense`. Cada una queda en su propio chunk (~100 KB gzip cada una) y sólo baja cuando el usuario la usa. Metidas en el bundle principal, las descarga hasta el que nunca entra a esa pantalla — y la app se usa a campo con mala señal.
- **El gráfico de Caja NO responde al filtro de mes**, a propósito: un gráfico de un solo mes es una barra sola. Su rango se elige DENTRO de la tarjeta, nunca en la fila de filtros de la página, para que quede claro qué gobierna cada control. Son los N meses que **terminan** en el mes del período elegido, así que ese mes es siempre la última barra y el subtítulo lo dice con el nombre ("Los 6 meses hasta Agosto 2026"); la línea de referencia "Mes visto" se sacó el 10/12/2026 — caía encima de la barra de egresos y su rótulo gris sobre rojo no se leía. Va **al final de la pantalla**, debajo de la planilla: es contexto, no lo que se viene a mirar. Los rótulos de barras y ejes van a 14px (el piso) y **abreviados** (`montoCorto()`: "$4,5 M", "$900 mil"); el exacto queda en el globito y en la planilla.
- **Caja es una PLANILLA en escritorio** (`Planilla`, sin banda de título: el período lo dice la franja de totales que tiene arriba) y una lista en el celular. Orden de la pantalla: título + período + Nuevo movimiento · totales en UNA franja con el período dicho una vez · buscador + tipo + informe en un renglón · planilla con pie de total ("Total de lo filtrado" si hay filtro) · gráfico. Sin badge de tipo: el signo y el color ya lo dicen. Un movimiento con fecha posterior a hoy dice "A futuro" y la franja avisa cuántos entran en los totales.
- **Un mes sin movimientos va igual, en cero.** `series.ts` genera los meses por calendario y no a partir de los datos: si un mes vacío se saltea, el gráfico muestra marzo pegado a mayo y la tendencia se lee mal.
- **PDF: los números en `informes.ts`, el dibujo en `pdf.ts`.** Esa separación es la que permite verificar los totales y los textos con un script, sin abrir un visor. **Cambiar el estilo del PDF es tocar SÓLO `pdf.ts`.**
- **El logo ya NO está duplicado**: `public/logo-cabaldata.png` es la única fuente y lo usan tanto `components/LogoCabalData.tsx` (pantalla) como `pdf.ts` (informes, que lo pasa a escala de grises por canvas porque la hoja es en blanco y negro). Antes el caballo estaba dibujado dos veces —componente de React + trazos SVG— y cambiar la marca obligaba a tocar los dos lados.
- **`ALTO_HEADER` vive en `navegacion.ts`**, igual que `ANCHO_NAVBAR`. Lo necesitan el AppShell y cualquier barra `sticky` que quiera quedar pegada arriba (la de selección de Hacienda): el header es `position: fixed`, así que con `top: 0` la barra se le mete por debajo y queda tapada.
- **El corte celular/escritorio es `48em`, el mismo del AppShell**, y se decide con `useMediaQuery` y `getInitialValueInEffect: false`. Con el valor por defecto se pinta una vez el layout de escritorio y recién después cambia: un parpadeo en toda la lista cada vez que se entra. La app no tiene SSR, así que medir en el primer render no puede desincronizarse con nada.
- **La Agenda va por SECCIONES de cercanía** (rediseño del 26/11/2026 sobre la de RodeoControl, lógica en `src/agenda.ts`): **Atrasadas · Hoy · Mañana · Esta semana · Más adelante**, con el estado del día en una línea abajo del título ("1 atrasada · Nada para hoy", que no depende del buscador). "Esta semana" son los **próximos siete días**, no lunes a domingo: un domingo a la noche, la semana del calendario tendría un solo día. Se fueron la tira de días, el selector de período y la casilla "sólo pendientes": las **hechas van plegadas al final** y nunca se mezclan con las pendientes. Cada tarea lleva el animal como **botón** a su ficha y un menú **"Opciones"** con texto (pasar a mañana —una atrasada pasa a mañana, no a su fecha + 1—, editar, borrar **con confirmación**). El formulario va a pantalla completa en el celular, no se cierra tocando afuera si hay algo escrito, y pide la fecha con **cuatro botones** (Hoy · Mañana · En una semana · Otra fecha). **El tipo ya no se pide**: una tarea vieja que lo tenga lo conserva al editarla. **El aviso previo volvió el 11/12/2026** (lo pide el relevamiento): "¿Cuándo te avisamos?" con **cuatro botones** (El mismo día · 1 día antes · 3 días antes · Una semana antes, 3 por defecto) y abajo, con palabras, desde qué día aparece en la campana y en Inicio. Una tarea con otro valor suma su botón (`opcionesDeAviso()`): sin él, editarla le pisaría el aviso. El buscador aparece recién con más de ocho tareas.
- **Opciones de filtro derivadas de los datos, no de una query.** Potreros y generaciones salen de la lista de caballos ya cargada (`opcionesDePotrero`, `opcionesDeGeneracion`): ahorra una consulta y, sobre todo, evita ofrecer un filtro que devuelve cero.
- **Etiquetas legibles de los enums en `formato.ts`** (`LABEL_CATEGORIA`, `LABEL_ESTADO`, `LABEL_EVENTO`). En pantalla nunca va el valor crudo del enum: se lee "Yegua receptora", no `YEGUA_RECEPTORA`, y "Desparasitación", no `DESPARASITACION`. Desde la 016 se sumaron `LABEL_TIPO`, `LABEL_ESTADO_REPRODUCTIVO`, `LABEL_CALIFICACION` y `RANGO_ETARIO_CATEGORIA`; `LABEL_ORIGEN` se mudó desde la ficha cuando el origen pasó a ser opcional y el PDF necesitó las mismas etiquetas. `LABEL_EVENTO` nació adentro de la ficha y se mudó acá cuando el Registro de actividad necesitó las mismas etiquetas: con una copia por vista, el mismo evento terminaba llamándose distinto según dónde se lo mirara. Agenda e Inicio muestran el tipo de una tarea con `textoTipoTarea()`: `agenda.tipo` es texto libre, y si trae el valor crudo de un evento se lee con su etiqueta; lo escrito a mano queda tal cual.
- **Cada color tiene UN papel** (paleta B, elegida por Gero el 26/11/2026; escalas en `src/theme.ts`): **petróleo** = marca (header, navbar, botones primarios, planillas); **suela** = filo y acento (separadoras, filo de las planillas, borde de los botones del encabezado, hover de fila); **verde / rojo / naranja** = estado (al día, requiere atención); **uva** = lote y reproducción; **azul** = manejo e información; **dorado** = sólo la estrella de favoritos y el cultivo. El verde dejó de ser marca: un número verde se lee "al día". Todas las escalas llevan en el **6** el tono medido para texto y relleno: `red`, `orange`, `blue` y `grape` de Mantine se REEMPLAZAN por nombre, así el próximo `color="red"` sale legible sin que nada avise. **Al escribir un tono a mano, el 6 alcanza**: desde el 7 estas escalas son más oscuras que las de Mantine y se leen negras. Los colores de Mantine que se siguen usando por nombre (`gray`, `yellow`, `teal`…) toman un tono por variante de `TONOS_VARIANTE`. `scripts/verificar-contraste.ts` verifica todo: si se toca una escala, se corre.
- **Lienzo gris, tarjetas blancas.** `AppShell.Main` va en `LIENZO` (`#f2f5f5`, de `theme.ts`), y el login y la contraseña nueva también. No se pisa `gray.0`, que se usa como tinte. Sin eso las tarjetas blancas no tienen contra qué recortarse y todo se lee como una sola hoja. Vale para TODAS las vistas — el contraste tarjeta/fondo tiene que ser el mismo en toda la app.
- **`dimmed` está corregido en el theme** (`DIMMED = '#5c636a'` en `src/theme.ts`, vía `cssVariablesResolver`): 6,1:1 sobre blanco, 5,6:1 sobre el lienzo y 5,5:1 sobre `petroleo.0`. El de Mantine (`gray.6`) daba 3,3:1 hasta sobre blanco. Ahora sirve sobre blanco, lienzo y los tintes `*-0`; sobre petróleo sigue siendo `rgba(255,255,255,0.82)` (nunca `dimmed`, nunca opacidad). `gray.7` queda para las etiquetas que hay que leer sí o sí: con el mismo tono, las dos jerarquías se confundían. **El texto de ejemplo de los campos** (`PLACEHOLDER = '#6c757d'`, 4,7:1) también está corregido: el de Mantine daba 2,1:1, y en un filtro "Todas" ES el dato. Va más claro que `dimmed` a propósito, para no leerse como algo ya escrito.
- **Los campos miden lo mismo que los botones (42px, letra 16px)**: `vars` de `Input` en `theme.ts`. En `sm` medían 36 y en una fila de filtros los botones sobresalían. Va por `vars` y no por `defaultProps` porque Mantine calcula el alto con las props del componente de afuera (TextInput, Select…) y el default de `Input` nunca llegaba. Un `size` explícito sigue mandando.
- **Fondo teñido = significado, no decoración.** Un bloque con fondo `{color}-0` + borde izquierdo `{color}-6` toma el color del estado semántico (rojo/naranja = requiere acción, verde = al día, petróleo = no sabemos), igual que `colorEstado()` o `colorUrgencia()`. No teñir "porque queda lindo".
- **`components/AvatarUsuario.tsx` es el placeholder de la foto de perfil**: hoy dibuja las iniciales sobre petróleo. Subir una foto necesita un bucket de Supabase Storage, que todavía no existe; cuando exista, la foto entra **sólo en ese archivo** (un `src` cuando haya URL, las iniciales como respaldo) y el header y Mi cuenta se enteran solos.
- **La marca vive en `components/LogoCabalData.tsx`**, que muestra `public/logo-cabaldata.png`. **Para cambiar el logo se reemplaza el PNG, no el componente.** Va por `public/` y no por `src/assets/` a propósito: desde `public` no pasa por el bundler, así que un archivo faltante no rompe `npm run build`. El `IconHorse` de tabler quedó adentro SÓLO como respaldo si la imagen no carga — sin él, el header muestra el ícono roto del navegador y se lee como "se cayó la app".
- **El logo va en BLANCO sobre petróleo** (prop `sobreOscuro` de `LogoCabalData`, filtro `brightness(0) invert(1)`). El PNG es petróleo (`#22515a`, de donde sale la marca) y el header es `petroleo.8`: en su color original el caballo se pierde adentro del fondo. Sobre tarjeta blanca (la pantalla de contraseña nueva) va en su color, sin filtro. **No es una preferencia estética**: si algún día entra un logo claro, lo que cambia es el filtro, no la regla de que tiene que contrastar. Se eligió blanco y no la suela del acento porque el nombre que va al lado ya se dibuja en blanco — color + blanco se leían como dos piezas sueltas.
- **La pestaña del navegador dice `CabalData | <campo activo>`** (`tituloPestana()` en `formato.ts`, escrito desde un efecto en `App.tsx`). La app se usa con varias pestañas abiertas —un veterinario mirando un campo y el dueño otro—, y con "CabalData" a secas en todas la única forma de saber cuál es cuál es abrirlas de a una. **La marca va primero** porque la pestaña se recorta por la derecha, así que lo que sobrevive tiene que identificar a la app. Sin campo elegido queda sólo la marca: un separador colgando sin nada después se lee como un error.
- **El título lo escribe SÓLO `App.tsx`, nunca una vista.** Es el título de la ventana, no de la pantalla: si lo tocara cada vista, cambiar de sección lo pisaría y se volvería a perder de cuál pestaña es cada una. Y el efecto va con los demás hooks, **antes de cualquier `return` temprano** — después de un return, React lo rechaza porque deja de correr siempre en el mismo orden.
- **Login partido:** panel de marca al 50% + lienzo gris con la tarjeta del formulario. En mobile se apila y el filo suela pasa de vertical a horizontal (`views/login.module.css`, mismo `48em` que el AppShell). El panel lleva **la foto y la frase de la portada de la landing** con el mismo velo petróleo, y **ya no explica qué hace CabalData** (10/12/2026): eso lo cuenta la landing, y la lista de cuatro funciones que había era una segunda versión de lo mismo. El formulario es un **`<form>` de verdad**, con campos en `lg` y `autoComplete`, el placeholder de la contraseña **con palabras**, nunca con puntos, y registrarse como **botón** con todas las letras. **El rechazo del servidor va en un `Alert` dentro de la tarjeta**, no en un toast que se va solo; y **después de mandar un mail** (confirmar la cuenta, recuperar la contraseña) la tarjeta pasa a **"Revisá tu correo"** con la casilla escrita, el aviso del spam y "Me equivoqué de email". Abajo de la tarjeta, para quien llega con **un código del campo** (no se pone en el login sino adentro, y ahí es donde se quedaba parado), va **sólo la pregunta**; la explicación se despliega al tocarla — entera era mucho texto para algo que le sirve a pocos. El modo se refleja en la dirección (`?ingresar` / `?registro`, con `replaceState`). Más en [landing.md](docs/reglas/landing.md).
- Header de desktop: logo + `CabalData` + barra separadora suela + nombre del campo en negrita al 82% de blanco. **El selector de campo NO va en el header de desktop: vive en el pie del sidebar, abajo a la izquierda** (igual que RodeoControl). El header dice *en qué* campo estás —dato que se lee todo el tiempo— y el pie sirve para *cambiarlo* —acción de una vez por sesión—: con el selector arriba, el dato más consultado de la pantalla vivía adentro de un desplegable. El pie **sólo se monta si hay más de un establecimiento** (con uno solo es un desplegable que no despliega nada) y **no va dentro de `SidebarNav`**, que el panel "Más" de mobile reusa tal cual — ahí el selector ya está en el header y quedaría duplicado. En mobile es el mismo reparto: el header dice el nombre del campo (texto, + badge del rol en uno ajeno) y el selector va fijo en el pie del panel "Secciones" que abre "Más" — el mismo pie del sidebar (`pieSelectorCampo` en `App.tsx`). La suela se usa como filo o separador, nunca como fondo de botón. La separadora se alinea con el borde derecho del sidebar usando `ANCHO_NAVBAR` de `navegacion.ts` — ese número no se escribe suelto en ningún lado.
- **La barra de scroll de la página es `components/BarraScroll.tsx`, flotando sobre el contenido** (10/12/2026, pedido de Gero). La nativa de Windows/Linux era una columna de 15px que le comía ancho a todo y cortaba el header antes del borde. **La página sigue scrolleando la VENTANA**: el componente sólo dibuja y arrastra. NO meter el contenido en un `ScrollArea` para lograr lo mismo: las barras `sticky` de Hacienda y Masivos se pegan a la ventana con `top: ALTO_HEADER` y adentro de otro contenedor de scroll dejan de pegarse. Sólo con `pointer: fine`: en el celular la del sistema ya flota. Va montada en `main.tsx` para que valga también en el login.
- Modales con `useDisclosure()` de `@mantine/hooks`.
- Feedback con `notifications` de `@mantine/notifications`, nunca `alert()`.
- **Un error NUNCA llega crudo a la pantalla: siempre `mensajeDeError(error)` de `src/errores.ts`.** "duplicate key value violates unique constraint" o "Failed to fetch" no le dicen nada a un veterinario, que no sabe si fue él, la app o la señal. La función traduce los casos conocidos (sin señal, sesión vencida, permisos, duplicado, FK, CHECK, login, contraseña, archivo grande) y cae en un genérico —o en el del lugar: `mensajeDeError(e, 'No se pudo generar el PDF.')`—; el error crudo queda en la consola para soporte. Un caso nuevo se agrega a `CASOS` y a `verificar-errores.ts`. Antes de esto eran 60 lugares mostrando `error.message`.
- **Los formularios en ventana van con `components/ModalFormulario.tsx`**: a pantalla completa en el celular (`48em`) y sin cerrarse tocando afuera mientras haya algo escrito (`sucio`, por defecto `true`). Centrado en 360px quedaba una caja chica con el teclado tapando el botón de guardar, y un toque de más en el fondo perdía el formulario entero. Las CONFIRMACIONES ("¿Borrar…?") siguen con `Modal` común.
- **Toda espera dice qué se espera: `<Cargando que="los animales" />`** (`components/Cargando.tsx`). Un spinner solo, con mala señal en el campo, no distingue "está cargando" de "se colgó".
- **El título de cada vista va por `components/EncabezadoVista.tsx`** (título + cifra opcional al lado + subtítulo + acciones que se parten). Un solo tamaño en toda la app (1.6rem / 2rem): antes cada vista elegía el suyo y pasar de una pantalla a otra cambiaba el tamaño de la palabra que dice dónde estás. Hacienda arma su propio encabezado (cambia de forma a 62em) y usa sólo `TituloVista`.
- **Los botones dicen qué hacen** ("Guardar movimiento", "Crear potrero", "Sí, borrar"), no "Guardar" o "Borrar" a secas, sobre todo en las ventanas, donde el objeto no está a la vista. Al lado del objeto (una fila con "Editar · Borrar") el contexto alcanza.
- Fechas locales: NUNCA `new Date().toISOString()` para inputs de fecha (corre el día por timezone). Usar `dayjs().format('YYYY-MM-DD')`.
- Tipos del dominio (los que representan algo que vive en la base) siempre en `src/types.ts`. Los tipos **derivados** —resultados calculados, no persistidos— viven en el módulo que los produce: `ActividadItem` en `useActividad.ts`, `EstadoSanidad` en `sanidad.ts`. `Notificacion` está en `types.ts` aunque hoy sea derivado, porque el día que exista la tabla va a ser una entidad real.
- **Validación de formularios: SIEMPRE con un esquema de `src/validaciones.ts`.** Nada de `if` sueltos dentro de un componente. El patrón es `const r = validar(esquema, form)`; si `!r.ok`, `setErrores(r.errores)` y colgar cada mensaje del prop `error` del input correspondiente. `r.datos` ya viene recortado, con los vacíos en `null` y los números convertidos: **no rearmar el payload a mano**.
- **Los errores se muestran EN el campo, no en un toast.** El toast queda sólo como resumen ("Revisá los campos marcados") para el caso de que el campo con problema haya quedado fuera de pantalla. El motivo: antes se cortaba en el primer error y el usuario tenía que mandar-leer-corregir-mandar por cada campo.
- **Editar un campo borra su error** (`sinError()`): dejar el rojo puesto mientras el usuario ya lo está corrigiendo hace pensar que no se arregla con nada.
- **Reglas que necesitan datos externos no van en el esquema.** Genealogía (`erroresGenealogia`) y duplicados (`erroresDuplicados`) necesitan la lista de caballos del campo: van como funciones puras aparte y su mapa de errores se fusiona con el de Zod antes de mostrarlo.
- **`superRefine` corre aunque los campos de adentro hayan fallado.** Cualquier validación cruzada tiene que asumir que los valores pueden llegar vacíos o inválidos y protegerse (ver el guard de `TIPOS_POR_SEXO`).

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
- Función SQL `aceptar_invitacion`. **Desde la 023 ya no la usa nadie**: no se puede crear una invitación con token (el cliente no tiene INSERT en `campo_invitaciones`, sólo `generar_codigo_campo` escribe ahí y deja el token vacío), así que el camino del link quedó muerto sin tocar la función. Si algún día se borra, va en una migración propia.
- Función SQL `tiene_acceso_a_campo` (impacta TODAS las políticas RLS).

## Comandos

- `npm run dev` — servidor local
- `npx tsc -p tsconfig.app.json --noEmit` — chequeo de tipos rápido. **No usar `npx tsc --noEmit` a secas**: el `tsconfig.json` raíz es solo un archivo de `references` con `"files": []`, compila cero archivos y sale con código 0 sin chequear nada.
- `npm run build` — build de producción (usa `tsc -b`, que sí sigue las `references` correctamente — este comando no tiene el problema de arriba)
- `npm run lint` — ESLint. **Ojo:** hoy falla con 2 errores preexistentes de `no-explicit-any` (`types.ts` en `datos_extra` y `useActividad.ts`). Al agregar código, chequear que no sumen errores nuevos; los `exhaustive-deps` son warnings y están en todo el repo.
- Verificar la lógica pura, sin levantar la UI ni tocar Supabase. Toda regla nueva se agrega al script que corresponda, con su caso borde:
  ```
  # uno solo:
  npx esbuild scripts/verificar-busqueda.ts --bundle --platform=node --format=esm --outfile=tmp.mjs && node tmp.mjs
  # todos (los verificar-*.ts listados en "Estructura de carpetas"):
  for f in scripts/verificar-*.ts; do echo "== $f"; npx esbuild "$f" --bundle --platform=node --format=esm --outfile=tmp.mjs --log-level=warning && node tmp.mjs || break; done
  ```
- `node scripts/auditar-ui.mjs` — candidatos de UI de toda la app (ícono sin texto, toque chico, error crudo, espera sin texto, botón que no dice qué hace…), resumidos por archivo; con un archivo de argumento da el detalle. **No da veredictos**: cada candidato se confirma leyendo el código, y un comentario que explique el porqué lo cancela. Correrlo al terminar un cambio de UI y mirar que no suban M11 ni M12, que hoy están en cero.
