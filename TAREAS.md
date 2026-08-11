# Backlog — EquData

> Se actualiza seguido. A diferencia de CLAUDE.md (reglas estables), este
> archivo cambia todo el tiempo.

## despues, ahora es inutil
- el fecha_vencimiento cuando hagamos la parte de planes (gg)
- los roles ( gg )
- Mapa de potreros (usar `imagen_mapa_url`, hoy PotrerosView es solo cards) (se encarga gg)
- establecimientos separados ( gg )

## Tareas listas para arrancar

- LOGO Y NOMBRE de la marca/pagina ( urgente )
- mejoras funcionales/ esteticas: 
  (si no saben como mejorar una vista de un apartado le sacan captura 
  y le consultan a la ia, por fuera de la ia de la terminal por buenas practicas de disenio, etc.)
  - EN HACIENDA 
  - el apartado de historial de bajas como apartado aparte en la navbar, por ende sacar ambos botones de filtro
  - dejar todos los filtros fuera del boton, entran todos.
  - descargar un excel de la hacienda. 
  - sacar o mejorar el recuento de animales de arriba, mejorar el boton de nuevo animal 
  - mejorar las cards de los caballos, simualar que es una tabla, que tenga mas info y mas legible
  - AGENDA Y CAJA
  - filtros, por busqueda, fecha especifica, hoy, esta semana.

- Próximos partos en el dashboard (ver "a confirmar" arriba — necesita la fecha de servicio)
- Pasada de estética general (seguir skill equdata-diseno-y-estructura)
    mejorar (sigan el estilo de la pagina) los disenios por seccion para no hacer un pr grande 
- Limpiar los 2 errores de `no-explicit-any` que tienen roto `npm run lint`
- `CajaView` (líneas ~60 y ~103) todavía usa
  `new Date().toISOString()` para el default de fecha, que después de las 21hs
  precarga el día siguiente. Ya se arregló en el modal de eventos de
  `FichaCaballoView`; falta este.

## Reglas para tomar una tarea

1. Avisar en el grupo qué se agarra
2. Rama: tu-nombre/lo-que-vas-a-hacer
3. Leer CLAUDE.md y la skill de diseño antes de tocar código
4. PRs chicos y seguidos
5. Avisar antes de tocar types.ts, hooks compartidos o supabase/migrations
6. una vez hecha la tarea ahcer un resumen chico en HECHO.md con la fecha de realizacion