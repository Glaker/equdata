---
name: equdata-diseno-y-estructura
description: >
  Reglas de diseño visual y principios estructurales de EquData (adaptados de
  RodeoControl). Consultar SIEMPRE que Claude Code vaya a crear o modificar un
  componente, vista, modal, hook o tabla de EquData; al decidir cómo mostrar
  feedback o errores al usuario; al decidir si ocultar o deshabilitar algo en
  la UI; al evaluar si extraer un hook o duplicar código; o ante pedidos como
  "crear formulario", "agregar botón", "nueva vista", "refactorizar",
  "agregar validación", "mostrar mensaje de error". No es solo para tareas de
  diseño explícitas — aplica a cualquier cambio de código que toque UI o
  arquitectura.
---

# Diseño y Estructura — EquData

> **Estado**: la matriz de permisos por rol (DUENO / VETERINARIO / CUIDADOR) todavía no
> está definida. Las reglas que dependen de ella quedan marcadas **PENDIENTE** más abajo,
> con el criterio a aplicar el día que se cierre.

---

## 1. Reglas de diseño (visual e interacción)

### 1.1 Iconografía
Usar únicamente `@tabler/icons-react`, variante *outline*. Nunca `-filled`.
Ningún ícono de navegación o de acción va solo: siempre acompañado de texto (label). Esto
ya se respeta en el `VISTAS` de `App.tsx` (`{ label, icono }`) — mantenerlo como regla no
negociable, no solo como estilo actual.

### 1.2 Feedback al usuario
- `notifications` de `@mantine/notifications` para todo feedback no bloqueante. Nunca
  `alert()`.
- Para confirmaciones destructivas (ej. dar de baja un establecimiento, eliminar un
  caballo definitivamente si alguna vez existiera esa acción): usar un `Modal` de Mantine
  con dos botones explícitos ("Sí, borrar" / "Cancelar") y texto claro de qué se pierde.
  **No usar `prompt()` nativo del navegador ni siquiera como excepción** — en EquData no
  dejamos ninguna superficie de UI fuera de nuestro control visual, porque el perfil de
  usuario (baja alfabetización tecnológica) es más sensible a un diálogo nativo del
  navegador que no reconoce.

### 1.3 Visibilidad condicional por rol — PENDIENTE (bloqueado por matriz de permisos)
Principio a aplicar en cuanto exista la matriz: **ocultar, no deshabilitar**. Un botón
gris "disabled" genera la pregunta "¿por qué no anda esto?" en un usuario que no va a
googlear la respuesta — te llama. La condición usa un helper central
(`esAdminDelCampo(rol)` o el que se defina), nunca comparaciones sueltas
`rol === 'DUENO'` repetidas por archivo.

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
necesita, no reimplementarla). El dorado (`#D4AF37`) es decorativo y nunca fondo de
botón, por contraste.

### 1.6 Layout responsive compartido — extraer solo ante la segunda repetición real
Criterio general para filtros y controles repetidos entre vistas: apilado en mobile, en
fila en desktop. **No extraer el componente compartido de forma anticipada** — esperar a
que una segunda vista realmente necesite el mismo bloque antes de generalizar.

### 1.7 PWA / instalación en mobile
Prioridad media-alta: un banner de sugerencia de instalación como PWA (ícono en el
celular en vez de depender del navegador) baja fricción real de uso en el campo con mala
señal. No es cosmético para este perfil de usuario.

### 1.8 Ayuda contextual
Un ícono de ayuda ("?") fijo por vista que abre un panel lateral con 2-3 líneas de texto
explicando esa pantalla, alimentado por un diccionario central de textos. Dado que
EquData hoy tiene pocas vistas, **no hace falta un onboarding tour tipo wizard todavía**
— sería sobre-ingeniería para el tamaño actual. Si el número de vistas crece
significativamente, revisar esta decisión.

---

## 2. Principios estructurales (arquitectura)

### 2.1 Hooks extraídos desde el principio, no God Component
EquData ya extrajo `useAuth`, `useEstablecimientos`, `useSuscripcion`, `useCaballos`,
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
Con VETERINARIO y CUIDADOR accediendo bajo la suscripción del DUEÑO, conviene un trigger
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

- **Matriz de permisos por rol (DUENO / VETERINARIO / CUIDADOR)**: cuando se defina, volver
  al punto 1.3 (visibilidad condicional) y agregar un punto nuevo de **RLS separado por
  comando** para `caja` (SELECT restringido a roles con acceso financiero, INSERT abierto
  a cualquier miembro para permitir que un CUIDADOR registre un evento con costo).
