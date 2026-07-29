# EquData

SaaS de gestión veterinaria para establecimientos equinos (haras, cabañas, campos de cría).

## Stack

- React 19 + TypeScript + Vite
- Mantine UI v7 (`@mantine/core`, `hooks`, `notifications`, `dates`, `charts`)
- Supabase (auth, Postgres con RLS, storage) — Project ID: `badjjdcftdfjzigwnblg`, región `sa-east-1`
- `@tabler/icons-react`, `recharts`, `dayjs`

## Arquitectura (no negociable)

1. **NUNCA un God Component.** `App.tsx` es un coordinador liviano: consume hooks, decide qué vista renderizar. Sin fetches directos, sin estado de datos — solo estado de UI (vista activa, navbar).
2. **Estado global en hooks custom** (`src/hooks/`), no en `App.tsx` ni en componentes.
3. **`src/types.ts` es la única fuente de tipos del dominio.** Toda interface compartida va ahí.
4. Vistas en `src/views/`, componentes reutilizables en `src/components/`.

## Estructura de carpetas

```
supabase/
  migrations/        # SQL versionado: 001 schema, 002 RLS, 003 RPCs
src/
  hooks/
    useAuth.ts             # session, user, loading, signIn/signOut/signUp
    useEstablecimientos.ts # establecimientos, rolesPorCampo, rolActual, campoId
    useCaballos.ts         # caballos, loading, fetchCaballos(establecimientoId)
    useEventos.ts          # eventos, loading, fetchEventos(caballoId), addEvento(payload), updateEstadoCaballo(caballoId, estado, detalle?)
    useAgenda.ts           # tareas, loading, fetchAgenda(establecimientoId), addTarea, toggleCompletado, deleteTarea
    useSuscripcion.ts      # verificarLimite(establecimientoId) → { permitido, limite, actual }
  views/             # una vista por sección del navbar
  components/        # componentes reutilizables
  types.ts           # TODOS los tipos del dominio + esCaballoActivo()
  supabase.ts        # cliente único de Supabase — NO TOCAR
  App.tsx            # coordinador liviano
  main.tsx           # MantineProvider + Notifications + estilos
```

## Base de datos

Todas las tablas tienen RLS habilitado. El acceso multiusuario se centraliza en la
función SQL `tiene_acceso_a_campo(establecimiento_id)` (SECURITY DEFINER): devuelve
true si el usuario es dueño del establecimiento o miembro en `campo_miembros`.

| Tabla | Campos clave | Relaciones |
|---|---|---|
| `establecimientos` | nombre, renspa, user_id (dueño), imagen_mapa_url | user_id → auth.users |
| `caballos` | nombre, fecha_nacimiento, generacion, sexo (MACHO/HEMBRA), categoria (PADRILLO/CAPADO/YEGUA/POTRILLO/POTRILLA/YEGUA_RECEPTORA), pelaje, tipo_origen (NATURAL/EMBRION/CLON), centro_transferencia, domador, microchip, estado (ACTIVO/VENDIDO/MUERTO/ELIMINADO), detalle_baja, notas | padre_id, madre_id, receptora_id, dador_id → caballos (self-ref); establecimiento_id; potrero_id |
| `potreros` | nombre, hectareas | establecimiento_id |
| `eventos` | tipo (VACUNACION, DESPARASITACION, ECOGRAFIA, TACTO, PREÑEZ, PARTO, DESTETE, DOMA, TRATAMIENTO, HERRADO, DENTADO, OTRO, BAJA, VENTA), fecha_evento, descripcion, resultado, costo, datos_extra JSONB | caballo_id, establecimiento_id |
| `imagenes` | url, tipo (CROQUIS/FOTO/RADIOGRAFIA/ECOGRAFIA/OTRO), descripcion; CHECK: caballo_id o evento_id no nulos | caballo_id, evento_id, establecimiento_id |
| `agenda` | titulo, descripcion, fecha_programada, tipo, completado, dias_anticipacion | caballo_id (opcional), establecimiento_id |
| `caja` | fecha, tipo (INGRESO/EGRESO), categoria, detalle, monto, caballo_nombre_en_momento | establecimiento_id, caballo_id (SET NULL) |
| `suscripciones` | plan_nombre (default PRUEBA), estado, fecha_vencimiento, limite_caballos (20), limite_establecimientos (1) | user_id → auth.users |
| `campo_miembros` | rol (VETERINARIO/CUIDADOR), apodo, invitado_por; UNIQUE(establecimiento, user) | establecimiento_id, user_id |
| `campo_invitaciones` | rol, token único, usado, expires_at (7 días) | establecimiento_id, creado_por |

RPCs (SECURITY DEFINER): `aceptar_invitacion(p_token)` y `obtener_miembros_campo(p_campo_id)`.

## Reglas críticas de negocio

- **Soft-delete:** NUNCA hacer DELETE en `caballos`. Dar de baja = `estado = 'ELIMINADO'` (o VENDIDO/MUERTO) + `detalle_baja`. El historial (eventos, caja) debe sobrevivir.
- **`esCaballoActivo()`** de `types.ts` es la única forma de saber si un caballo está activo. Nunca filtrar por estado a mano.
- **Cascada de baja:** `updateEstadoCaballo` (en `useEventos.ts`) borra las tareas pendientes (`completado = false`) del caballo en `agenda` al cambiar su estado. Es best-effort (no bloquea si falla). Cualquier flujo nuevo que cambie el estado de un caballo debe reusar esta función, no reimplementar la cascada.
- **Generación equina:** texto manual ingresado por el usuario (ej: `P-24`, `P-25`). NO calcularla desde la fecha de nacimiento.
- **Genealogía self-referencing:** `padre_id` solo puede apuntar a un MACHO, `madre_id` solo a una HEMBRA. Al armar selects de padre/madre en formularios, filtrar las opciones por sexo.
- **Microchip:** 15 dígitos. Obligatorio en caballos de raza, opcional en criollos.
- **Caja automática:** si un evento se registra con `costo > 0`, insertar automáticamente un movimiento EGRESO en `caja` (con `caballo_nombre_en_momento` copiado).
- **Imágenes:** siempre a Supabase Storage; guardar la URL en `imagenes.url`. NUNCA Base64 en la DB.
- **Suscripción:** el DUEÑO del establecimiento paga; veterinarios y cuidadores acceden por invitación bajo la suscripción del dueño. `useSuscripcion().verificarLimite(establecimientoId)` consulta contra el `user_id` del dueño del campo, no del usuario logueado, y devuelve `{ permitido, limite, actual }`.
- **Límites de suscripción:** verificar `limite_caballos` / `limite_establecimientos` ANTES de crear, con `verificarLimite`.
- **Roles:** `DUENO` (implícito: `establecimientos.user_id`), `VETERINARIO` y `CUIDADOR` (en `campo_miembros`). `useEstablecimientos` ya calcula `rolesPorCampo` y `rolActual` — están disponibles pero **todavía no se usan para gatear nada en la UI** (matriz de permisos pendiente de definir).

## Patrones de código

- Mantine v7 siempre antes que HTML nativo (`Button`, `TextInput`, `Select`, `Table`, …).
- Modales con `useDisclosure()` de `@mantine/hooks`.
- Feedback con `notifications` de `@mantine/notifications`, nunca `alert()`.
- Fechas locales: NUNCA `new Date().toISOString()` para inputs de fecha (corre el día por timezone). Usar `dayjs().format('YYYY-MM-DD')`.
- Tipos siempre importados de `src/types.ts`.

## NO tocar

- `src/supabase.ts` (cliente único; usa `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` del `.env`).
- Función SQL `aceptar_invitacion` (flujo completo de invitaciones depende de ella).
- Función SQL `tiene_acceso_a_campo` (impacta TODAS las políticas RLS).

## Comandos

- `npm run dev` — servidor local
- `npx tsc -p tsconfig.app.json --noEmit` — chequeo de tipos rápido. **No usar `npx tsc --noEmit` a secas**: el `tsconfig.json` raíz es solo un archivo de `references` con `"files": []`, compila cero archivos y sale con código 0 sin chequear nada.
- `npm run build` — build de producción (usa `tsc -b`, que sí sigue las `references` correctamente — este comando no tiene el problema de arriba)
- `npm run lint` — ESLint
