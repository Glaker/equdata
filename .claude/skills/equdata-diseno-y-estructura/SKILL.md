---
name: equdata-diseno-y-estructura
description: >
  Reglas de diseño visual y principios estructurales de CabalData (adaptados de
  RodeoControl). Consultar SIEMPRE que Claude Code vaya a crear o modificar un
  componente, vista, modal, hook o tabla de CabalData; al decidir cómo mostrar
  feedback o errores al usuario; al decidir si ocultar o deshabilitar algo en
  la UI; al evaluar si extraer un hook o duplicar código; o ante pedidos como
  "crear formulario", "agregar botón", "nueva vista", "refactorizar",
  "agregar validación", "mostrar mensaje de error". No es solo para tareas de
  diseño explícitas — aplica a cualquier cambio de código que toque UI o
  arquitectura.
---

# Diseño y Estructura — CabalData

> **Estado**: la matriz de permisos por rol (DUENO / ADMINISTRADOR / VETERINARIO / PEON)
> quedó definida en la migración 023 (05/12/2026). La tabla completa está en CLAUDE.md,
> sección "Equipo y roles".

---

## 1. Reglas de diseño (visual e interacción)

### 1.1 Iconografía
Usar únicamente `@tabler/icons-react`, variante *outline*. Nunca `-filled`.
Ningún ícono de navegación o de acción va solo: siempre acompañado de texto (label). Esto
ya se respeta en el `VISTAS` de `src/navegacion.ts` (`{ label, labelCorto, icono }`) —
mantenerlo como regla no negociable, no solo como estilo actual.

### 1.2 Feedback al usuario
- `notifications` de `@mantine/notifications` para todo feedback no bloqueante. Nunca
  `alert()`.
- Para confirmaciones destructivas (ej. dar de baja un establecimiento, eliminar un
  caballo definitivamente si alguna vez existiera esa acción): usar un `Modal` de Mantine
  con dos botones explícitos ("Sí, borrar" / "Cancelar") y texto claro de qué se pierde.
  **No usar `prompt()` nativo del navegador ni siquiera como excepción** — en CabalData no
  dejamos ninguna superficie de UI fuera de nuestro control visual, porque el perfil de
  usuario (baja alfabetización tecnológica) es más sensible a un diálogo nativo del
  navegador que no reconoce.

### 1.3 Visibilidad condicional por rol
Principio: **ocultar, no deshabilitar** (aplicado en la 023: `ocultas` en la navegación,
VENTA fuera del desplegable, Editar/Borrar de labores según el rol). Un botón
gris "disabled" genera la pregunta "¿por qué no anda esto?" en un usuario que no va a
googlear la respuesta — te llama. La condición usa un helper central
(`esAdminDelCampo(rol)` de `types.ts`, y `puedeEditarLabor()` para las labores), nunca
comparaciones sueltas `rol === 'DUENO'` repetidas por archivo. La única excepción es lo
estructural del establecimiento (editarlo, borrarlo), que es del dueño solo.

### 1.4 Comunicación honesta de estados degradados o vacíos
Nunca mostrar un genérico "Sin datos" cuando en realidad hay datos pero mal cargados o
incompletos. Ejemplo de criterio: si algo se descarta por no ser parseable, decirlo
explícitamente ("Hay N registros sin un valor numérico: no se grafican"), no ocultarlo
detrás de un mensaje que sugiere ausencia total de información. Esto reduce llamadas de
soporte porque el usuario entiende qué pasó en vez de asumir que la app está rota.

### 1.5 Color con significado semántico, centralizado
Cualquier color que comunique estado (activo / vendido / muerto / eliminado, ganancia /
pérdida, etc.) sale de una única función central (ej. `colorEstado()`, ya existe en
`FichaCaballoView.tsx` — reusarla o moverla a un lugar compartido si otra vista la
necesita, no reimplementarla). La suela (`#c08a4a`, `suela.4`) es el acento decorativo y
nunca fondo de botón, por contraste. Roles de cada color: ver CLAUDE.md ("Cada color
tiene UN papel").

### 1.6 Layout responsive compartido — extraer solo ante la segunda repetición real
Criterio general para filtros y controles repetidos entre vistas: apilado en mobile, en
fila en desktop. **No extraer el componente compartido de forma anticipada** — esperar a
que una segunda vista realmente necesite el mismo bloque antes de generalizar.

### 1.7 Sistema de diseño accesible (piso no negociable)
El perfil de usuario es gente mayor, con baja alfabetización tecnológica, usando el
celular a pleno campo. Estas reglas responden a eso, no a gusto estético.

**Tipografía.** Familia única: **Public Sans** (`@fontsource/public-sans`, pesos
400/500/600/700), títulos y cuerpo — la jerarquía se hace con peso y tamaño, nunca
mezclando una segunda familia. La escala del theme (`src/main.tsx`) está corrida hacia
arriba y **14px es el piso absoluto** para cualquier texto que comunique información:

| Token | Tamaño | Uso |
|---|---|---|
| `xs` | 14px | piso — solo labels de nav, texto accesorio |
| `sm` | 15px | texto secundario, labels de campo |
| `md` | 16px | **default** de cuerpo y de identidad en listas |
| `lg` | 18px | títulos de card / bloque |
| `xl` | 20px | destacados |

Los `Badge` de Mantine arrancan en ~10px: el theme los fuerza a 14px vía
`--badge-fz` (ojo, `fz`, no `fs`) y 28px de alto. **No pasar `size="xs"`/`size="sm"` a
un Badge**, ya no hace falta. Los `Title` van por `headings.sizes` del theme.

**Contraste.** Mínimo 4.5:1 siempre. Sobre el fondo petróleo del navbar el texto inactivo
va a `rgba(255,255,255,0.82)` como mínimo. **Prohibido diferenciar estados por opacidad
reducida** (activo/inactivo, pendiente/completado): baja el contraste justo donde hay que
subirlo. Para un ítem "completado" usar color `dimmed` + tachado, no `opacity`.

**Área de toque.** Mínimo **44px** en cualquier control clickeable. El theme ya pone
`ActionIcon` en `size="xl"` (44px) y `Button`/`Checkbox` en `md` por default — no bajarlos
a `xs`/`sm`. Si hace falta un checkbox con target real de 44px, pasarle
`size="2.75rem"` (el padding alrededor del input no es target, agrandar el input sí).

### 1.8 Arquitectura de navegación
Fuente única de verdad: **`src/navegacion.ts`** (`VISTAS`, `DESTINOS`, `SECCIONES` y las
constantes de color de nav). La consumen los dos componentes de navegación — nunca
duplicar la lista de destinos.

- **Desktop**: `src/components/SidebarNav.tsx` en `AppShell.Navbar`. Siempre visible,
  **nunca colapsable, sin Burger**, 300px de ancho.
- **Mobile**: `src/components/BottomNav.tsx` en `AppShell.Footer` (`hiddenFrom="sm"`,
  altura 76px, ≥56px de toque por ítem, ícono arriba + label abajo). Nada de drawer
  escondido detrás de un ícono: la tasa de descubrimiento del burger en este perfil es
  mala.
- Estado activo, igual en los dos: fondo pill `rgba(255,255,255,0.16)`, barra de acento
  suela `#c08a4a` (`NAV_ACENTO`) de 3px (izquierda en sidebar, arriba en bottom nav) y peso bold.
- Header de mobile: nombre del campo (sólo texto, + badge del rol en un campo ajeno) +
  campana + ícono de cuenta. Si hay más de un establecimiento, el selector de campo va
  fijo en el pie del panel "Secciones" (botón "Más"), igual que en el sidebar
  de escritorio. La vista actual ya se ve marcada en el bottom nav.

### 1.9 Componente de lista compartido
**`src/components/ItemLista.tsx`** exporta `ItemLista` (fila) y `Lista` (contenedor con
10px de separación). Es la única forma de listar en CabalData: reemplazó a las `Table`
densas y a los `Paper` ad-hoc.

Forma: texto primario en negrita (identidad) + hasta 2 líneas secundarias tenues +
`badges` opcionales + `valor` final con color semántico + slots `izquierda` (checkbox,
ícono) y `derecha` (acciones, no disparan el `onClick` de la fila). Alto mínimo 56px,
fila entera clickeable cuando corresponde navegar a un detalle.

Lo consumen: `HaciendaView`, `CajaView`, `AgendaView`, `ActividadView`, el historial de
eventos de `FichaCaballoView` y el modal de animales de `PotrerosView`. **No crear otra
implementación de fila de lista** — si falta algo, se le agrega un prop a `ItemLista`.
La grilla de cards de `PotrerosView` queda como está: es otro patrón (entidad con conteo,
no lista de eventos).

### 1.10 PWA / instalación en mobile
Prioridad media-alta: un banner de sugerencia de instalación como PWA (ícono en el
celular en vez de depender del navegador) baja fricción real de uso en el campo con mala
señal. No es cosmético para este perfil de usuario.

### 1.11 Ayuda contextual
Un ícono de ayuda ("?") fijo por vista que abre un panel lateral con 2-3 líneas de texto
explicando esa pantalla, alimentado por un diccionario central de textos. Dado que
CabalData hoy tiene pocas vistas, **no hace falta un onboarding tour tipo wizard todavía**
— sería sobre-ingeniería para el tamaño actual. Si el número de vistas crece
significativamente, revisar esta decisión.

---

## 2. Principios estructurales (arquitectura)

### 2.1 Hooks extraídos desde el principio, no God Component
CabalData ya extrajo `useAuth`, `useEstablecimientos`, `useSuscripcion`, `useCaballos`,
`useEventos` y `useAgenda` — buen punto de partida. **Mantener el criterio**: en cuanto un
pedazo de estado se use en 3+ lugares o gane un efecto propio, extraerlo a un hook
dedicado antes de que `App.tsx` crezca. La ventana para hacerlo barato es ahora, con
pocas vistas — no cuando haya el doble.

### 2.2 Snapshot fields para datos que pueden mutar
Ya se usa `caballo_nombre_en_momento` en `caja`. Extender el mismo criterio a cualquier
dato futuro que se muestre en un reporte histórico y pueda cambiar de nombre o borrarse
(ej. si algún día se reporta por potrero, congelar `potrero_nombre_en_momento` en vez de
depender de un JOIN en vivo).

### 2.3 Autoría resuelta server-side, nunca confiar en el cliente
Con ADMINISTRADOR, VETERINARIO y PEON accediendo bajo la suscripción del DUEÑO, conviene un trigger
`BEFORE INSERT` en `eventos` (y cualquier tabla nueva con escritura multi-usuario) que
setee `creado_por := auth.uid()` del lado del servidor, ignorando lo que mande el cliente.
Recomendado implementarlo **antes** de que el equipo de un establecimiento crezca.

### 2.4 Two-query pattern en vez de embedded join
Evitar `campo_miembros.select('*, establecimientos(*))` o equivalentes: la interacción
RLS + PostgREST puede fallar en silencio sobre joins anidados. Preferir dos queries en
paralelo (`Promise.all`) y cruzar en el cliente.

### 2.5 Funciones puras + scripts de verificación
Cualquier lógica de agregación o parseo (ej. un futuro reporte de peso o de movimientos)
se escribe como función pura exportada, ejercitada por un script standalone sobre datos
ficticios que cubran los casos límite. Esto separa la lógica de negocio del render y
permite testear sin levantar la UI.

### 2.6 No duplicar código compartido antes de la segunda repetición real
Mismo criterio que 1.6 pero a nivel de lógica (no solo layout): no crear un hook o util
"por las dudas" para algo que hoy tiene un solo consumidor.

---

## 3. Lo que NO tocar sin análisis previo

**Ver la tabla completa en `CLAUDE.md`, sección "Reglas críticas de negocio" / "NO tocar"
— no se duplica acá a propósito, para no tener dos fuentes de verdad que puedan
desincronizarse.** Cualquier fila nueva que se agregue a esa tabla debe explicar el
**motivo**, no solo el "qué".

---

## 4. Pendiente explícito

- **Autoría server-side en `eventos`** (punto 2.3): las labores ya validan
  `creado_por = auth.uid()` en la RLS de INSERT (migración 023); los eventos todavía no
  guardan autor.
- La RLS separada por comando de `caja` que figuraba acá **ya está hecha** (023): SELECT,
  UPDATE y DELETE para admin, INSERT para cualquier miembro.
