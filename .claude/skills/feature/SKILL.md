---
name: feature
description: Implementar una feature o fix en EquData siguiendo las convenciones del proyecto. Usar para cualquier cambio de código no trivial.
---

Antes de tocar código: leer completo cada archivo mencionado
en el pedido, sin asumir su contenido de memoria.

Seguir las convenciones de CLAUDE.md sin excepción, salvo que
el pedido explícitamente las contradiga.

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

Excepción: una vista de Archivo/Bajas puede filtrar explícitamente
VENDIDO || MUERTO (sin ELIMINADO) — ese caso es intencional,
no usar esCaballoActivo ahí.

## Cascada al dar de baja un caballo

Cualquier flujo que cambie el estado de un caballo a VENDIDO,
MUERTO o ELIMINADO debe limpiar también sus tareas pendientes
vinculadas en la tabla `agenda`:

  await supabase.from('agenda').delete()
    .eq('caballo_id', caballoId).eq('completado', false);

Si se agrega una tabla nueva que referencia caballo_id, evaluar
si necesita la misma limpieza. Recordar: en `caballos` NUNCA
DELETE — la baja es siempre soft-delete por estado.

## Patrón de migraciones en Supabase

Toda migración va acompañada de su política RLS correspondiente
en el mismo cambio, nunca por separado. Usar tiene_acceso_a_campo()
como base para nuevas políticas que dependan de establecimiento_id,
salvo casos ya documentados como excepción en CLAUDE.md
(suscripciones, por ejemplo).

Antes de aplicar una migración con cambios de RLS, verificar el
estado actual de las políticas existentes con una query a
pg_policies antes de modificar nada. Toda migración nueva se
guarda versionada en supabase/migrations/ además de aplicarse.

## Al terminar

Confirmar que el comportamiento existente no cambió salvo lo
explícitamente pedido, y correr `npx tsc --noEmit` (este proyecto
no tiene hook automático de tsc).

$ARGUMENTS
