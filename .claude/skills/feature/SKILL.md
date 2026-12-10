---
name: feature
description: Implementar una feature o fix en CabalData siguiendo las convenciones del proyecto. Usar para cualquier cambio de código no trivial.
---

Antes de tocar código: leer completo cada archivo mencionado
en el pedido, sin asumir su contenido de memoria.

Seguir las convenciones de CLAUDE.md sin excepción, salvo que
el pedido explícitamente las contradiga. Si el cambio toca un área
con archivo en `docs/reglas/` (ver el índice "Reglas por área" de
CLAUDE.md), leer ese archivo entero antes de empezar: valen igual.

No tocar archivos fuera del scope pedido, salvo que sea
estrictamente necesario para que el cambio funcione (en ese
caso, mencionarlo explícitamente al terminar).

Si algo del pedido no encaja con el código real que encontrás,
usar criterio propio, resolver de la forma más simple y segura,
y documentar brevemente la decisión.

## Caballos activos vs inactivos

Nunca filtrar manualmente con arrays de estados repetidos.
Usar siempre el helper centralizado:

  import { esCaballoActivo } from '../types';
  caballos.filter(esCaballoActivo)

Excepción (aplica solo si ya existe una vista de Archivo/Bajas —
al momento de escribir esto NO existe en el código; si el pedido
la menciona y no la encontrás, confirmar antes de asumir que hay
que crearla): esa vista puede filtrar explícitamente
VENDIDO || MUERTO (sin ELIMINADO) — caso intencional, no usar
esCaballoActivo ahí.

## Cascada al dar de baja un caballo

Cualquier flujo que cambie el estado de un caballo a VENDIDO,
MUERTO o ELIMINADO debe limpiar también sus tareas pendientes
vinculadas en la tabla `agenda`. Esto ya está implementado en
`useEventos.ts` → `updateEstadoCaballo`:

  await supabase.from('agenda').delete()
    .eq('caballo_id', caballoId).eq('completado', false);

Es best-effort a propósito (el UPDATE del caballo ya ocurrió,
no bloquear por esto — el error se loguea con console.warn, no
se muestra al usuario). Si se agrega un flujo nuevo que también
cambie el estado del caballo, reusar `updateEstadoCaballo` en vez
de reimplementar la cascada. Si se agrega una tabla nueva que
referencia caballo_id con tareas pendientes propias, evaluar si
necesita la misma limpieza. Recordar: en `caballos` NUNCA DELETE
— la baja es siempre soft-delete por estado.

## Patrón de migraciones en Supabase

Toda migración NUEVA va acompañada de su política RLS
correspondiente en el mismo cambio, nunca por separado. (Las
migraciones fundacionales 001/002/003 están separadas por
schema/RLS/RPCs porque fue la carga inicial del proyecto — esa
excepción no es un patrón a repetir, es historia. De acá en
adelante: tabla nueva con RLS propia → RLS en el mismo archivo).

Usar tiene_acceso_a_campo() como base para nuevas políticas que
dependan de establecimiento_id, salvo casos ya documentados como
excepción en CLAUDE.md (suscripciones, por ejemplo).

Antes de aplicar una migración con cambios de RLS, verificar el
estado actual de las políticas existentes con una query a
pg_policies antes de modificar nada. Toda migración nueva se
guarda versionada en supabase/migrations/ con el próximo número
secuencial (la última es 003_rpcs.sql, la siguiente es 004_...),
además de aplicarse.

## Al terminar

Confirmar que el comportamiento existente no cambió salvo lo
explícitamente pedido, y correr:

  npx tsc -p tsconfig.app.json --noEmit

**No usar `npx tsc --noEmit` a secas** — el `tsconfig.json` raíz
de este proyecto es solo un archivo de `references` con
`"files": []`, así que compila cero archivos y sale con código 0
pase lo que pase, sin chequear nada realmente. Este proyecto no
tiene hook automático de tsc, así que este paso es la única red
de seguridad de tipos antes de dar por terminado el cambio.
