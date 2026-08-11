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

## despues, ahora es inutil
- el fecha_vencimiento cuando hagamos la parte de planes (gg)
- los roles ( gg )
- Mapa de potreros (usar `imagen_mapa_url`, hoy PotrerosView es solo cards) (se encarga gg)
- establecimientos separados ( gg )

## TAREAS PARA ARRANCAR 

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

- Búsqueda global: un buscador en el header/Inicio que busque por
  nombre o microchip entre todos los caballos y lleve directo a la
  Ficha. Reusa useCaballos, no necesita nada nuevo.

- Gráfico simple en Caja o Actividad: recharts ya está en el stack
  y no se usó todavía en ningún lado. Un gráfico de barras de
  ingresos/egresos por mes, calculado sobre los datos que useCaja
  ya trae.

- Filtro por tipo de evento en el historial de la Ficha: cuando un
  animal tiene muchos eventos cargados, poder filtrar por tipo
  (VACUNACION, TRATAMIENTO, etc.) usando el mismo enum TipoEvento
  que ya existe.

- Ficha individual en PDF: informes.ts/pdf.ts ya tiene el patrón
  armado para los informes generales — extenderlo a un PDF de un
  solo animal (útil para llevar a una feria o mostrarle a un
  comprador).

- Editar nombre para mostrar / cambiar contraseña: pantalla simple
  de "Mi cuenta" usando supabase.auth.updateUser(), sin tocar nada
  del lado de Supabase.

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



