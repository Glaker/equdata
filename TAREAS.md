# Backlog — EquData

> Se actualiza seguido. A diferencia de CLAUDE.md (reglas estables), este
> archivo cambia todo el tiempo.

## despues, ahora es inutil
- el fecha_vencimiento cuando hagamos la parte de planes
- los roles

## Hecho (rama archivo-env)

- **Pantalla de Inicio/dashboard.** `InicioView` es la vista por defecto. Seis bloques:
  saludo, tareas que necesitan atención, sanidad vencida, accesos rápidos
  (nuevo animal / nueva tarea), hacienda activa y última actividad.
- **Campana de notificaciones** en el header, a la izquierda del perfil.
  Avisos derivados (agenda, sanidad, límite del plan) — sin tabla en la base.
- **Sanidad vencida** derivada del historial de eventos (`src/sanidad.ts`).
- De paso: `navegacion.ts` ganó el destino `inicio` y la sección `GENERAL`;
  `actividad` bajó a `primario: false` para que la barra de mobile no quede con
  6 ítems. Se centralizó el semáforo de la agenda en `types.ts` y `formatoARS`
  en `formato.ts` (estaban duplicados en 3 vistas).

## Hecho — rama `Generacion-pdf`

- **Informes en PDF** descargables en Caja y en Registro de actividad, con un
  botón "Generar informe". Exportan exactamente lo que se está viendo, con los
  mismos filtros aplicados.
- A4 vertical, blanco y negro. Logo y "EquData" arriba a la izquierda, el campo
  a la derecha. Los filtros se declaran **sólo si hay alguno**.
- Caja: ingresos, egresos y balance en tres casillas antes de la tabla, y el
  total al pie de la columna Monto.
- Actividad: si el informe es de un animal, el nombre va **destacado en grande**
  (ej. "Animal: TRUENO"), no escondido entre los filtros.
- Lógica pura en `src/informes.ts` (43 chequeos en
  `scripts/verificar-informes.ts`); el dibujo, aislado en `src/pdf.ts`.
- `jspdf` se carga con `import()` dinámico: no le suma peso al bundle de quien
  nunca exporta.
- Arreglo de paso en `useActividad` (**hook compartido, avisar al equipo**): los
  eventos ahora traen `tipoCaja`. Sin eso quedaba en `undefined` y la vista
  pintaba de **verde** el costo de una vacunación, como si fuera plata que entra.

## Hecho — rama `rediseño-login`

- **Login en pantalla partida.** Panel marino al 50% con el logo y la marca
  centrados y grandes, la frase debajo y la línea explicativa más abajo. A la
  derecha, lienzo gris con la tarjeta blanca del formulario.
- En mobile el panel se apila arriba, compacto: logo más chico y la línea larga
  oculta, para no empujar el formulario fuera de pantalla.
- El formulario ganó su propio título ("Iniciar sesión" / "Crear una cuenta"),
  que antes no hacía falta porque la marca estaba justo encima.
- Arreglo de paso: cambiar de modo ahora limpia los errores. Antes el mensaje de
  contraseña corta quedaba puesto al pasar a Registrarse y parecía trabado.
- Se eligió esta variante entre seis maquetadas. Las otras cinco (banda de marca,
  marino completo, sin tarjeta, un campo por vez) quedan como referencia si
  alguna vez se quiere volver atrás.

## Hecho — rama `buscador-hacienda`

- **Buscador en Hacienda** por nombre y microchip. El nombre se busca **por el
  comienzo** (con "t" aparece Trueno, con "u" no), ignorando tildes y
  mayúsculas, y palabra por palabra para que "Don Trueno" se encuentre con
  cualquiera de las dos. El microchip se compara por dígitos y por cualquier
  parte, porque son 15 números y uno se acuerda de los últimos.
- **Filtros** por categoría, sexo, potrero y generación, en un panel que se
  despliega. El botón muestra cuántos hay puestos — sin eso el usuario se queda
  con un filtro activo y cree que perdió animales.
- **Filtro de motivo de baja** (Vendido / Muerto / Eliminado), sólo visible en el
  listado de bajas: en la hacienda activa todos están ACTIVO y no separaría nada.
- Cambiar de listado limpia los filtros y conserva el texto buscado, porque las
  opciones dependen del listado y si no quedaban filtros invisibles.
- Los enums se muestran con etiqueta legible ("Yegua receptora", "Vendido"), no
  con el valor crudo. **Pendiente menor:** `PotrerosView` todavía muestra el
  estado en crudo en su modal — mismo `LABEL_ESTADO`, una línea.
- Las tarjetas de conteo NO cambian con el filtro, y aparece un
  "Mostrando 3 de 42" cuando hay algo aplicado.
- El vacío distingue "ningún animal coincide" de "no hay animales registrados",
  con un botón para limpiar.
- Lógica pura en `src/busqueda.ts`, verificada por `scripts/verificar-busqueda.ts`
  (35 chequeos).
- De paso: `normalizarTexto` y `soloDigitos` salieron de `validaciones.ts` a
  `formato.ts` (los usan duplicados y buscador), y las etiquetas de categoría
  dejaron de estar duplicadas entre `CaballoForm` y Hacienda.

## Hecho — rama `correccion-venta`

- **La venta de un caballo se registraba como EGRESO.** `addEvento` insertaba el
  movimiento con `'EGRESO'` fijo sin mirar el tipo de evento, así que vender en
  $2.000.000 dejaba el balance mal por $4.000.000. Ahora el lado lo decide
  `tipoMovimientoDeEvento()` en `types.ts`.
- El campo del importe pasa a llamarse **"Precio de venta"** cuando el evento es
  una venta, y aclara a dónde va la plata. Con la etiqueta "Costo" fija el
  usuario cargaba el precio ahí igual: era el único campo numérico del modal.
- En el historial de la ficha, una venta se muestra en **verde con "+"**, no en
  rojo como un gasto más.
- Migración `005_corregir_ventas_en_caja.sql` para las ventas ya cargadas mal.
  **Hay que correrla a mano en Supabase** — trae arriba la consulta para ver el
  impacto antes de aplicar.
- Script nuevo `scripts/verificar-caja.ts` (18 chequeos, recorre los 14 tipos
  de evento).

## A confirmar / decidir

- **Plazos de sanidad** (`PLAZOS_SANIDAD` en `src/sanidad.ts`): hoy vacunación 365
  días y desparasitación 120, puestos por Claude como supuesto. Confirmar con
  quien sepa, o volverlos configurables por establecimiento.
- **Estado de leído de las notificaciones**: hoy en `localStorage`, o sea por
  dispositivo. Si molesta, hace falta tabla `notificaciones` (coordinar con Gero).
- **Fecha de servicio para "próximos partos"**: no está modelada. `datos_extra`
  (JSONB) existe desde la migración 001 pero **nadie lo escribe ni lo lee**.
  Decidir si la fecha de servicio va ahí o en columnas propias antes de arrancar
  el bloque — proyectar desde `fecha_evento` de un `PREÑEZ` da la fecha del
  diagnóstico, no la de la monta, y se corre.
- La campana va sin texto al lado, siguiendo el precedente del ícono de cuenta.
  La skill de diseño (regla 1.1) pide ícono + label: revisar si se respeta.
- **RENSPA**: quedó como texto libre. El placeholder del formulario sugiere
  `11.222.3.33333/44`. Falta confirmar si TODOS los campos lo tienen así antes
  de validar el formato — si hay una variante, se traba el alta.
- **Ventana de 20 años del nacimiento** (`ANIOS_HACIA_ATRAS` en
  `validaciones.ts`): una yegua madre de más de 20 años no va a poder cargar su
  fecha real. Si aparece el caso, es subir una constante.
- **NO se implementaron a pedido**: edad mínima para ser padre/madre, y tope
  máximo de monto en caja.
- `scripts/` es carpeta nueva. Ya quedó documentada en CLAUDE.md.
- **Logo real de EquData**: hoy `components/LogoEquData.tsx` es un placeholder
  (`IconHorse` de tabler, en dorado). Cuando esté el logo de verdad se
  reemplaza ese archivo y listo — nadie más importa el ícono de marca.
- **Pendiente del mismo tipo**: `CajaView` (líneas ~60 y ~103) todavía usa
  `new Date().toISOString()` para el default de fecha, que después de las 21hs
  precarga el día siguiente. Ya se arregló en el modal de eventos de
  `FichaCaballoView`; falta este.

## Hecho — rama `validaciones`

- **Validación con Zod en los 6 formularios**: alta/edición de caballo, evento,
  tarea de agenda, movimiento de caja, crear establecimiento y login.
  Esquemas en `src/validaciones.ts`, verificados por
  `scripts/verificar-validaciones.ts` (78 chequeos, corre sin levantar la UI).
- Los errores ahora salen **todos juntos y marcados en cada campo**, no de a uno
  en un toast. Login y Crear establecimiento antes fallaban en silencio
  (`if (...) return;` sin decir nada).
- Reglas nuevas confirmadas por Tomás: coherencia categoría/sexo, nombre y
  microchip sin duplicar dentro del campo, y fecha de nacimiento acotada a los
  últimos 20 años sin futuras.
- Zod suma ~14 KB gzip al bundle (210 → 224 KB).

## Tareas listas para arrancar

- **Rediseñar el estilo de los PDF, tipo comprobante de MercadoPago.** Hoy son
  sobrios en blanco y negro a propósito, para que se fotocopien bien. La idea es
  llevarlos a algo más de producto: **logo como marca de agua** de fondo,
  márgenes más generosos, jerarquía tipográfica más marcada. **Bloqueado hasta
  tener el logo real** — con el placeholder de tabler una marca de agua no tiene
  sentido. Cuando se haga, se toca SÓLO `src/pdf.ts`: los números y los textos
  viven en `informes.ts` y no hay que rehacerlos.

- Próximos partos en el dashboard (ver "a confirmar" arriba — necesita la fecha de servicio)
- Mapa de potreros (usar `imagen_mapa_url`, hoy PotrerosView es solo cards)
- Pasada de estética general (seguir skill equdata-diseno-y-estructura)
    mejorar (sigan el estilo de la pagina) los disenios por seccion para no hacer un pr grande 
- Banner de instalación PWA en pc y movil
- Trigger creado_por server-side en eventos (coordinar migración con Gero)
- Limpiar los 2 errores de `no-explicit-any` que tienen roto `npm run lint`

## Reglas para tomar una tarea

1. Avisar en el grupo qué se agarra
2. Rama: tu-nombre/lo-que-vas-a-hacer
3. Leer CLAUDE.md y la skill de diseño antes de tocar código
4. PRs chicos y seguidos
5. Avisar antes de tocar types.ts, hooks compartidos o supabase/migrations