## Hecho — rediseño de Agenda: tira de días + línea de tiempo (22/08/2026) — Pilar

Primera dirección visual de tres que se armaron con la skill de diseño, elegida
por Pilar. Extiende el patrón que ya tenía Agenda (fila + selector de
período), no lo reemplaza.

- **Tira de días** arriba del buscador: 7 días con flechas para moverse de
  semana en semana, tocar un día filtra la agenda a ese día. Dice el mes/año
  de la semana visible (decidido por el jueves, mismo criterio que ISO 8601
  para semanas a caballo entre meses). `MESES` salió de `periodo.ts` a
  exportado para no duplicar la tabla de nombres en español otra vez.
- **Línea de tiempo real**: un punto de color a la izquierda de cada tarea
  (color de urgencia — vencida/próxima/programada, gris si está completada),
  unido por una línea vertical a la siguiente tarea del MISMO día — no cruza
  al día siguiente, para no sugerir que el hilo sigue.
- **Tarjetas con fondo teñido** rojo/naranja cuando la tarea está vencida o
  próxima a vencer, mismo criterio de "fondo teñido = significado" que ya usa
  el resto de la app.
- **Encabezados por día** ("Hoy", "Martes 18/08/2026"), reusando
  `etiquetaDeDia()` de `actividad.ts` — no se duplicó la lógica de agrupar.
- **Sacada una redundancia real**: al tocar un día en la tira, el filtro de
  abajo pasaba a "Día" y abría un SEGUNDO campo de fecha diciendo lo mismo.
  Se sacó `'dia'` de las opciones que Agenda le pasa a `SelectorPeriodo`, y de
  paso se corrigió el componente compartido para que ese campo sólo aparezca
  si la granularidad está reelmente ofrecida (antes dependía sólo de
  `valor.tipo`, así que el estado podía llegar en "día" desde afuera —como
  hace la tira— y abrir el campo aunque no estuviera en las opciones).
- **Checkbox de completar con hover verde** (antes no tenía ninguna señal de
  que se podía tocar) + `Tooltip` que dice "Marcar como completada/pendiente".
- **Notificación al completar una tarea**, con botón "Deshacer" adentro:
  antes no avisaba nada (inconsistente con crear/borrar, que sí avisan), y si
  tenías activo "Mostrar solo pendientes" la tarea desaparecía de la lista sin
  ningún rastro de a dónde fue ni cómo deshacerlo. Fondo verde oscuro a
  propósito, para que se note entre las notificaciones comunes.
- **"Mostrar solo tareas pendientes" pasó a cajita dorada** (checkbox +
  texto, toda la caja clickeable): el dorado la distingue de todo el marino
  que ya domina el resto de la pantalla, mismo criterio de color que "Sólo
  favoritos" en Hacienda.
- **Contador** ("N tareas" / "N de M tareas" con filtro puesto), mismo
  criterio que "Mostrando N de M" en Hacienda.
- **El nombre del caballo, clickeable → lleva a su ficha** (`onVerFicha`,
  mismo gesto que ya tiene el Registro de actividad, con
  `abrirFicha(id, 'agenda')` en `App.tsx` para que "Volver" te devuelva a
  Agenda y no a Hacienda). Ahorra la búsqueda manual en Hacienda antes de
  atender a un animal.
- **Sanidad vencida integrada en la pantalla**, no sólo en la campana y el
  dashboard: bloque propio arriba de las tareas, con el mismo `sanidad.ts`
  que ya usan Inicio y la campana (nada nuevo del lado de datos). **Arranca
  PLEGADO** — el primer intento lo mostraba siempre expandido y arriba de
  todo, y quedó claro en el camino que eso rompe el mismo criterio que ya
  usa la campana ("un aviso agregado, no uno por animal, para no tapar las
  tareas del día") y los paneles de Inicio (arrancan plegados). Corregido:
  un resumen ("N prácticas vencidas" + "Ver detalle") que se despliega al
  tocarlo, con las tarjetas individuales adentro, cada una con el mismo link
  a la ficha del punto anterior. Respeta el buscador, no el período (no
  tiene una fecha programada real). Los caballos inactivos (vendido/muerto/
  eliminado) quedan afuera solos, por el mismo filtro `esCaballoActivo()`
  que se usa en toda la app — no hizo falta ningún caso especial.
- **`flexShrink: 0`** agregado a las flechas de la tira, el checkbox y el
  tacho de cada tarea — sin esto, en una pantalla angosta con contenido
  largo el flexbox por defecto los podía comprimir por debajo de los 44px
  de área de toque. Mismo resguardo que ya usa `ItemLista` en sus slots
  `izquierda`/`derecha`, que este layout a mano no heredaba solo.

**Para discutir con el equipo:** la línea de tiempo es un layout hecho a
mano en `AgendaView.tsx`, no con `ItemLista` — no encaja en el patrón de
filas porque la línea que conecta los puntos tiene que cruzar el espacio
entre tarjetas. Hoy la única excepción documentada a "`ItemLista` es la
única forma de listar" es el Registro de actividad (y Potreros, con
`Table`). Si esto se queda así, es una tercera excepción y CLAUDE.md dice
que hay que discutirla de nuevo, no darla por sentada.

**Probado por Pilar en varios anchos de celular (modelos predefinidos del
inspector) y anduvo bien**, con los `flexShrink` de arriba agregados
después de una revisión de código puntual. Sigue faltando que lo pruebe
otra persona y un celular real.

## Hecho — editar tarea en Agenda (21/08/2026) — Pilar

- **Se puede editar una tarea de la agenda.** Antes solo existían alta, tildar
  completado y borrar — si te equivocabas la fecha o el título, la única
  salida era borrar y volver a cargarla de cero.
- **Se reusa el mismo modal de "Nueva tarea"**, con un estado `editandoId`
  (`null` = alta): al tocar el lápiz de una fila se precarga el formulario con
  los datos de esa tarea y el título del modal pasa a "Editar tarea"; al
  guardar, `handleGuardarTarea` llama `updateTarea` en vez de `addTarea`.
  "Nueva tarea" resetea `editandoId` a `null` antes de abrir, así no arrastra
  datos de una edición cancelada.
- **`updateTarea` en `useAgenda.ts`**, mismo patrón que `addTarea` /
  `toggleCompletado`: un `UPDATE` acotado por `.eq('id', id)`.
- Ícono de lápiz nuevo al lado del tacho ya existente, en `derecha` de
  `ItemLista`.
- No tocó `types.ts` ni migraciones — autocontenido en el hook y la vista.
  `tsc`, `lint` (2 errores preexistentes, sin nuevos) y `build` sin cambios.
- Probado a mano en el navegador: alta, edición con y sin animal asignado,
  cancelar sin dejar cambios a medias, tarea completada editable, y la
  trazabilidad con Inicio, la campana de notificaciones y la ficha del
  caballo (la campana filtra las tareas `futura` — al empujar la fecha de una
  tarea `próxima` lejos, el aviso desaparece solo, sin quedar duplicado).
- **Quedó afuera a propósito, sin justificación de uso real:** duplicar
  tarea. Se pensó como parche para la falta de recurrencia, pero el caso de
  "recordar la próxima vacunación" ya lo resuelve solo `sanidad.ts` a partir
  del historial de eventos, y el caso de "misma tarea para varios animales"
  no es cómo se usa el campo `caballo_id` (opcional) en la práctica. No se
  construyó nada especulativo.
- **Hueco encontrado y no resuelto (para el backlog):** el Resumen de la
  ficha del caballo muestra "próxima tarea" como texto plano
  (`ficha.ts:126`), sin link a Agenda. Sería un PR aparte.
## Hecho — fecha local en vez de `toISOString()` en Caja y notificaciones (22/08/2026) — Pilar

- **Bug:** `new Date().toISOString()` devuelve la fecha en UTC, no en horario de
  Argentina (UTC-3). Entre las 21:00 y las 23:59 locales, el ISO ya está en el
  día siguiente, así que el default de fecha quedaba adelantado un día.
  Confirmado a mano: con el reloj en 22:38, el campo mostraba el día siguiente
  antes del fix y el correcto después.
- **`CajaView.tsx:92,153`** (default de fecha del modal de "Nuevo movimiento",
  ya estaba anotado en TAREAS.md): reemplazado por `dayjs().format('YYYY-MM-DD')`,
  mismo criterio que ya usan `FichaCaballoView` y `MiPlanView`.
- **`useNotificaciones.ts:126,168`** (no estaba en TAREAS.md, mismo bug de raíz
  encontrado al revisar): la fecha del aviso de sanidad vencida y del aviso de
  límite de plan tenían el mismo problema. La segunda reusa la variable local
  `hoy` que el archivo ya calculaba bien un poco más abajo, en vez de duplicar
  el cálculo.
- No tocó `types.ts` ni migraciones. `tsc`, `lint` (2 errores preexistentes,
  sin nuevos) y `build` sin cambios.

## Hecho — los filtros de Hacienda vuelven detrás de un botón (20/08/2026) — Gero

Una sola línea de controles, igual en escritorio y en celular: **buscador ·
Filtros · orden**. Revierte la decisión anterior de tenerlos siempre a la vista.

- **Los filtros van en un `Collapse` que arranca cerrado**, gobernado por el
  botón "Filtros". En escritorio se comportan ahora como ya se comportaban en
  el celular.
- **El orden subió a la línea de arriba y NO vive adentro del panel.** Escondido
  con los filtros, ordenar por edad obligaba a desplegar un panel que no tiene
  nada que ver. En escritorio el botón dice el criterio activo con todas las
  letras ("Nombre (A-Z)").
- **Se avisó del riesgo antes de hacerlo:** un filtro puesto que no se ve en
  ningún lado es cómo se termina mirando una lista recortada creyendo que es
  toda la hacienda — que es exactamente por lo que se los había sacado de atrás
  del botón. Se mantiene con tres señales, que quedan documentadas como parte
  del trato: el contador en el botón, el botón marcado en color, y
  "N de M coinciden" + "Limpiar todo" debajo.
- En el celular el botón queda sólo con ícono y contador (no entra el label sin
  comerse el ancho del buscador); el `aria-label` dice cuántos filtros hay.
- **Los cinco filtros entran en una línea, con anchos distintos**
  (`ANCHO_FILTRO`), en el orden categoría · condición · potrero · sexo ·
  generación. Con `SimpleGrid` las columnas eran iguales y el ancho lo fijaba el
  filtro más largo, así que Sexo y Generación se llevaban lo mismo sin
  necesitarlo. Pasó a `Grid` con spans; los pesos finos arrancan en `md`.
- **"Condición" y "Motivo de baja" ahora comparten lugar en la fila**: las dos
  dicen en qué estado está el animal y ninguna vista muestra las dos, así que
  las dos secciones tienen la misma grilla y los filtros no se corren al
  cambiar de sección.

## Hecho — un animal puede tener VARIAS condiciones (20/08/2026) — Gero

Corrección del modelo de la 013, no un agregado. Guardaba UNA sola condición, y
eso estaba mal contra la realidad del campo: **marcarle una enfermedad a una
yegua preñada le borraba la preñez**.

- **`caballos.condiciones` pasó a ser un `TEXT[]`** (migración 014, ya aplicada).
  Vacío = sin novedad. La `condicion` única se migró y se borró: dejar las dos
  columnas era garantizar que en algún momento dijeran cosas distintas.
- **Array y no dos columnas** (sanitaria + reproductiva), que era el plan
  anotado en la 013: dos columnas resuelven "preñada + enferma" pero no
  "enferma + lesionada", que también pasa. Tampoco valores combinados tipo
  `PREÑADA_ENFERMA`: con eso, cada condición nueva multiplica la lista.
- **Cada evento SUMA o RESTA del conjunto, nunca lo reemplaza.** El alta médica
  saca lo sanitario y deja la preñez; el parto saca la preñez y deja la
  enfermedad. Los dos casos están en `verificar-condicion.ts`.
- **`efectoEnCondicion` devuelve `cambia: false` si el conjunto no cambió.** Sin
  eso, registrar dos enfermedades seguidas avisaba "ahora figura como enfermo"
  de algo que ya era así, y escribía en la base al pedo.
- **Orden por urgencia** (`ORDEN_CONDICIONES`), no por orden de carga: si
  dependiera de eso, el mismo animal se leería distinto según en qué orden se
  enfermó. Lo que requiere acción va primero, así cortar por el final en una
  lista angosta nunca esconde lo que hay que atender.
- **En el renglón de la hacienda entran dos badges y el resto va como "+N"**;
  en la tarjeta del celular y en la ficha van todos.
- **El menú manual pasó a ser de casillas**, con "Quitar todas" aparte: tildar
  una no puede destildar las otras, que es justo el bug que se corrige.
- **El filtro filtra por pertenencia, no por igualdad**: pedir "las preñadas"
  trae también a la que además está enferma. Con igualdad, el animal que más
  importa vigilar era el único que no salía en ninguna lista.
- **El CHECK prohíbe repetidos con una suma de `CASE`**: Postgres no admite
  subconsultas en un CHECK (error 0A000), así que el `SELECT DISTINCT` obvio ni
  se puede crear. Si se agrega una condición, hay que sumarla en los dos lados.
- Se verificó contra la base que acepta las combinaciones y rechaza valores
  inventados, repetidos y NULL — todo en transacciones con ROLLBACK, sin dejar
  datos de prueba. La yegua que ya estaba marcada preñada se migró bien.

## Hecho — el croquis se guarda solo (20/08/2026) — Gero

- **Subir la foto la guarda en el acto.** El único guardado vivía dentro del
  modal de dibujo, pero "Subir foto" está en la tarjeta de la ficha: se subía
  la foto, aparecía "acordate de guardar el croquis" y no había dónde hacerlo
  sin abrir el modal. Una foto además no es un borrador —no hay nada que
  ajustar antes de confirmarla, como sí pasa con los trazos—, así que el paso
  extra no decidía nada.
- **Quitar la foto también se guarda solo, y primero va la base.** Si se borra
  el archivo y después falla el guardado, la columna queda apuntando a una foto
  que no existe y la ficha muestra un fondo roto. En el otro sentido (subida OK,
  guardado falla) se avisa con un error explícito en vez de dejarlo pasar.
- **Salir del modal guarda los trazos pendientes** — por "Listo", por la X o por
  Escape. Antes "Cerrar" no descartaba ni confirmaba: los trazos quedaban en el
  estado del componente, se seguían viendo en la tarjeta —así que parecían
  guardados— y se perdían al salir de la ficha.
- **Se eliminó el botón "Guardar croquis".** Quedó haciendo exactamente lo mismo
  que salir, y tener los dos era justamente lo que hacía dudar de si cerrar
  perdía el dibujo. Queda un solo botón, "Listo".
- `persistir()` recibe foto y trazos **por parámetro**: la llaman handlers que
  acaban de hacer `setRutaFoto(...)` y el estado de React todavía no se
  actualizó — leyéndolo de afuera se guardaba la ruta anterior.

## Hecho — microchip abreviado + condición del animal (20/08/2026) — Gero

### El microchip en las listas va abreviado
- **Sólo los últimos cuatro dígitos, con "…" adelante** (`microchipCorto()` en
  `formato.ts`). Quince dígitos ocupaban la columna más ancha de la hacienda
  para aportar, en la práctica, el final — es el mismo motivo por el que el
  buscador es la única excepción a "buscar por el comienzo".
- **El "…" no es decoración**: sin él, cuatro dígitos sueltos se leen como el
  chip entero y quien compara contra un papel piensa que está mal cargado.
- Normaliza con `soloDigitos()` antes de cortar (los chips viejos pueden traer
  puntos), y un chip más corto que el recorte va entero y sin "…".
- El completo queda en el `title` de la celda y en la ficha.
- **La columna bajó de 1.6 a 1 y el nombre subió a 2**: son cinco caracteres,
  no quince, y dejarle el ancho de antes era reservar la columna más grande
  para el dato más corto.

### Condición del animal: enfermo, lesionado, preñada
- **Columna propia `caballos.condicion`, NO un valor más de `estado`.** `estado`
  es el ciclo de vida y de él dependen el soft-delete, el Historial de Bajas y
  `esCaballoActivo()`: con ENFERMO ahí adentro, un animal enfermo dejaba de
  contar como hacienda activa.
- **Un solo badge en pantalla, y la condición le gana al estado**
  (`badgeDeEstado()`): "Activo" se ve sólo cuando no hay otra cosa que decir.
  El ciclo de vida es la excepción — un vendido dice "Vendido".
- **Eventos nuevos: ENFERMEDAD, LESION y ALTA_MEDICA.** La regla completa vive
  en `efectoEnCondicion()` de `types.ts`, con sus dos bordes finos verificados:
  el alta médica cura lo sanitario pero **no** le saca la preñez a una yegua, y
  el parto saca la preñez pero **no** cura una enfermedad.
- **TRATAMIENTO no cura a propósito**: lleva el historial de lo que se le está
  haciendo y el animal sigue enfermo hasta que haya un alta.
- **El resultado de un TACTO o una PREÑEZ pasó a ser un desplegable
  (Preñada / Vacía).** De ese valor depende que el animal quede marcado, y a
  mano "preñada"/"positivo" son respuestas distintas para la base. Sin
  resultado cargado no cambia nada. Sólo se pregunta para hembras.
- **Es UNA sola condición por animal y se avisa cuando se pisa**: enfermar a
  una yegua preñada le borra la preñez, y la ficha lo dice al guardar en vez de
  perderla en silencio.
- **Menú "Condición" en la ficha** para corregir a mano, que aclara que no deja
  rastro en el historial.
- `scripts/verificar-condicion.ts` cubre 33 casos, incluidos "un macho nunca
  queda preñado" y "un tacto sin resultado no afirma nada".
- **Filtro de Condición en Hacienda**, con "Sin novedad" como última opción:
  sin ella se podía pedir "los enfermos" pero no "los que están bien". No se
  ofrece en el Historial de Bajas —ahí la condición es de cuando el animal
  todavía estaba— y se declara en el encabezado del informe como cualquier
  otro filtro. `SIN_NOVEDAD` agarra tanto `null` como el `undefined` de las
  filas cargadas antes de la migración.
### Base: se aplicaron las cuatro migraciones pendientes (20/08/2026)
- ✅ **010, 011, 012 y 013 aplicadas y verificadas** vía Management API. La base
  quedó al día con el front; no queda ninguna pendiente.
- 🐛 **Bug encontrado y corregido en la 011 antes de aplicarla:** el relleno de
  `potrero_desde` estaba después de crear el trigger. El trigger es BEFORE
  UPDATE y, cuando el potrero no cambió, pisa `NEW.potrero_desde` con
  `OLD.potrero_desde` — que ahí es NULL. El UPDATE corría, no fallaba y no
  avisaba, pero dejaba la columna en NULL para toda la hacienda: la ficha iba a
  mostrar un guión en "Días en potrero actual" para todos, que es exactamente
  lo que la migración venía a resolver. Se movió el relleno antes del trigger.
  Un BEFORE trigger que modifica NEW le gana siempre al SET de la sentencia.
- El trigger se probó funcionando (conserva la fecha al tocar otro campo, la
  pone en NULL al sacar el potrero) dentro de transacciones con ROLLBACK, así
  que no quedó ningún dato de prueba escrito.

## Hecho — el selector de campo baja al pie del sidebar (20/08/2026) — Gero

Portado de RodeoControl, que lo tiene abajo a la izquierda desde siempre.

- **En desktop el selector salió del header y bajó al pie del sidebar.** Son dos
  cosas distintas y ahora están en dos lugares: el header dice *en qué* campo
  estás (se lee todo el tiempo) y el pie sirve para *cambiarlo* (se usa una vez
  por sesión). Con el selector arriba, el dato más consultado de la pantalla
  vivía adentro de un control desplegable.
- **El pie sólo se monta si hay más de un establecimiento.** Con uno solo es un
  desplegable que no despliega nada, y el nombre ya está en el header.
- **No va dentro de `SidebarNav`.** Ese componente lo reusa tal cual el panel
  "Más" del bottom nav de mobile, donde el selector ya vive en el header:
  metido ahí adentro quedaría duplicado en la misma pantalla.
- **El navbar pasó a columna flex con la lista en un `ScrollArea`.** Sin eso el
  pie flota pegado al último ítem, con el hueco vacío debajo, y se lee como un
  ítem más de la lista en vez de como el pie.
- **En mobile no cambia nada**: el selector sigue en el header, ocupando el
  lugar del título de la vista (la vista actual ya se ve marcada en el bottom
  nav).

## Hecho — rama `mejoras-hacienda` (20/08/2026) — Augusto

Siete puntos de una revisión de diseño de Hacienda. **En escritorio, con el modo
selección apagado, la vista se comporta igual que antes**: lo único que cambia
sin pedirlo es el encabezado de columnas y el label del botón de orden.

- **La estrella de favoritos volvió a 44px.** Estaba bajada a `md` (28px) en
  escritorio y `lg` (34px) en celular, contra el piso de área de toque de la
  app — y el comentario decía "más grande en el celular" cuando igual quedaba
  10px por debajo. Es el peor lugar posible para un blanco chico: pegada al
  borde de una fila que entera abre la ficha, así que errarle no es "no pasó
  nada", es "se me abrió otra pantalla". El cuadrado de ordenar tenía el mismo
  problema (`size={36}`) y también se sacó.
- **El renglón de escritorio ganó encabezado de columnas.** La lista ya se
  dibujaba como tabla —pesos fijos que alinean las columnas entre filas— pero
  sin decir qué era cada una. Con un animal sin microchip la fila queda
  `[vacío] · Yegua · Activo · Norte` y hay que contar posiciones contra la fila
  de arriba; peor todavía, generación y potrero se ven igual (una palabra
  corta). Los rótulos salen de los **mismos** `ANCHO_CAMPO`, o apuntarían a la
  columna de al lado. En celular no va: ahí cada animal es una tarjeta.
- **El botón de ordenar dice el orden activo.** En escritorio lleva el label
  ("Nombre (A-Z)"); en celular, donde no hay ancho, se marca cuando el orden no
  es el de fábrica. Es la misma regla que ya tenía "Sólo favoritos" en dorado y
  faltaba aplicarle al orden: no recorta la lista, pero decide qué animales ves
  primero.
- **Los favoritos avisan que son por dispositivo.** Estaba documentado en el
  comentario de `useFavoritos` y en ningún lado de la pantalla. Quien marca
  cinco desde el celular y abre la compu no encuentra ninguno, y eso se lee como
  "se borraron". Se dice en el menú del cuadrado y en el vacío de "todavía no
  marcaste ninguno".
- **Acciones en lote: mover varios animales de potrero.** Modo explícito
  encendido por un botón, no checkboxes permanentes —con la casilla siempre
  puesta, cada toque pasa a ser ambiguo—. Trae "Seleccionar los N" sobre lo
  FILTRADO, que es lo que le da sentido: filtrás "Norte + Potrillo" y marcás los
  ocho de una. Durante la selección **la estrella se esconde** (dos acciones a
  milímetros es cómo se termina marcando favorito a un animal que sólo querías
  mover) y **cambiar el filtro vacía la selección**, para que lo marcado sea
  siempre un subconjunto de lo que se ve. La barra queda pegada arriba con
  `sticky`: en una lista larga hay que bajar para elegir, y una barra que se va
  con el scroll deja la acción fuera de alcance.
- Va por **un solo UPDATE** (`moverAPotrero` en `useCaballos`), no por un `for`:
  con veinte animales son veinte viajes sobre la señal de un campo, y si el
  décimo falla queda la mitad movida sin que nadie sepa cuál. **No escribe
  `potrero_desde`** — la escribe el trigger de la 011, que ya nombraba la carga
  masiva entre sus casos.
- **El encabezado de Hacienda en celular.** Antes eran cuatro piezas en un
  `Group` que se partían en varios renglones con anchos distintos, y "Generar
  Excel" quedaba con el mismo peso visual que el alta. Ahora: título + conteo
  arriba, "Nuevo animal" a ancho completo, y Excel y Seleccionar en un menú de
  "⋯".
- **La lista pinta de a 25 con "Ver más".** El plan de PRUEBA topa en 20
  animales, pero los planes que se vendan van a tener límites más altos y ahí
  son cientos de `Paper` con badges adentro, repintados en cada tecla del
  buscador. Mismo patrón que el Registro de actividad, con paso más alto porque
  la hacienda se recorre buscando un animal. **Lo hereda también el Historial de
  Bajas**, que comparte el componente.
- El "Mostrando N de M" de la tarjeta de filtros pasó a **"N de M coinciden"**:
  desde que hay paginación, cuántos pasan el filtro y cuántos están dibujados
  son dos números distintos, y el segundo vive al pie de la lista.
- **Se tocó `ItemLista`**: el modo tarjeta no dibujaba el slot `izquierda` y
  hacía falta para el checkbox en celular. Se le agregó un prop al componente
  compartido en vez de armar otra fila, como manda la regla.
- **Se tocaron `navegacion.ts` y `App.tsx`** para sacar el `64` del alto del
  header a `ALTO_HEADER`, que ahora necesita la barra `sticky` de selección.

**Queda afuera a propósito:** registrar un EVENTO en lote (una vacunación a diez
animales). Necesita decisiones de producto que no están tomadas —si el costo es
por animal o total, y por lo tanto si genera un movimiento de caja por cabeza o
uno solo— y meterlo mal ensucia la caja de un campo entero. La selección ya
queda armada para cuando se defina.

**No se probó en el navegador**: no tengo credenciales de una cuenta con un
campo y animales cargados, así que lo verificado es tsc, build, lint sin errores
nuevos y los 12 scripts de lógica pura. Falta pasarlo por un celular real.

## Hecho — rediseño de Mi Plan (19/08/2026) — Tomás

Rehecha la pantalla siguiendo el diseño que pasó Tomás. **Nada funcional
cambió**: los conteos siguen saliendo de `verificarLimite`, el color del
vencimiento de `colorUrgenciaSuscripcion`, los datos de cobro de `pago.ts`, y
"Datos para transferir" sigue apareciendo sólo para el titular.

- **Encabezado** con medallón dorado y corona, título y bajada. Va contenido a
  propósito: es el rótulo de la sección, no el dato, y con un título grande el
  plan y el cupo arrancaban abajo del borde de la pantalla.
- **Tarjeta principal** con fondo marino teñido, círculos decorativos al fondo,
  el nombre del plan en grande y la pastilla del vencimiento arriba a la
  derecha, con el punto del color de la urgencia.
- **Tres columnas parejas**: uso del cupo con barras redondeadas, contacto con
  ilustración y los dos botones, y datos de cobro con CBU y alias.
- Los avisos de "plan vencido" salieron de la tarjeta principal y quedaron
  arriba de las columnas: adentro competían con el nombre del plan, que es lo
  primero que hay que leer.
- **Entra sin scrollear.** La vista toma el alto disponible y las tarjetas se
  estiran hasta el pie. No se corta el desborde a la fuerza: en una pantalla
  chica o con zoom es preferible scrollear a que el CBU quede recortado fuera
  de la caja sin que nadie lo note.
- Se usó el **marino de la app y no el azul del diseño**: un cuarto color haría
  que Mi Plan se vea de otra app que el resto de las pantallas. El ámbar del
  mockup mapeó directo al dorado.

**El botón de "Generar informe" del Registro de Actividad dejó de ser rojo** y
pasó a `variant="default"`, el mismo de Caja y Hacienda. Es la misma acción en
las tres pantallas, y en esta app el rojo significa "esto requiere atención":
un botón de descarga en rojo compite con el plan vencido y la sanidad vencida.

## Hecho — POTRILLA pasa a POTRANCA (17/08/2026) — Tomás

Migración `012_potranca.sql`, **PENDIENTE DE APLICAR**. Corrección de
terminología: la categoría de la hembra joven se dice POTRANCA, y "potrilla"
venía mal desde el schema inicial.

- Renombrado en el enum, la etiqueta de pantalla, la tabla de categorías por
  sexo, el mensaje de validación, el color del gráfico y los scripts.
- La migración baja el CHECK, actualiza las filas existentes y lo vuelve a
  poner con el valor nuevo. El UPDATE va en el medio de los dos a propósito:
  con el CHECK viejo puesto, POTRANCA no sería válida; con el nuevo, no se
  podrían tocar las filas que dicen POTRILLA.
- **POTRILLA queda fuera del CHECK**, no como valor tolerado. Aceptando los
  dos, el mismo animal se podría cargar de dos formas y los conteos por
  categoría darían distinto según quién lo cargó.
- El color del gráfico no cambió, sólo la clave, así que los seis siguen
  siendo los que pasaron el validador de daltonismo.

## Hecho — rama `responsive`: Hacienda en celular (17/08/2026) — Tomás

Primera sección de la pasada de responsive. **Nada cambia en la vista de
escritorio**: todo lo de abajo aparece sólo por debajo de `48em`, que es el
mismo corte donde el AppShell ya pasa a barra inferior.

- **Buscador, "Filtros" y el cuadrado de ordenar en UNA línea.** Los cuatro
  selects pasaron a un desplegable detrás del botón "Filtros", porque en 360px
  se comían la pantalla entera antes de que apareciera el primer animal.
- **El botón "Filtros" lleva el contador de filtros puestos.** Es lo que hace
  tolerable esconderlos: un filtro activo que no se ve en ningún lado es cómo
  se termina mirando una lista recortada creyendo que es toda la hacienda. En
  escritorio los filtros siguen siempre a la vista, sin botón ni contador.
- **El botón de ordenar se extrajo a `BotonOrden`**: vive en dos lugares según
  el ancho —junto al buscador en celular, al final de los filtros en
  escritorio— y duplicar el markup los habría ido separando.
- **Cada animal pasó de renglón a TARJETA** (`enTarjeta` de `ItemLista`):
  nombre arriba a la izquierda, tipo y estrella arriba a la derecha, estado en
  el medio, microchip abajo a la izquierda y potrero abajo a la derecha. En un
  renglón de cinco columnas cada una quedaba en ~60px y el microchip se cortaba.
- La tarjeta usa los MISMOS slots que el modo fila, no unos propios: si fueran
  distintos, cada vista tendría que armar dos veces los mismos datos.
- La estrella va más grande en celular: es el único blanco chico de la tarjeta
- **La ficha del caballo, en celular:** cada evento del historial se apila —
  fecha y tipo arriba, descripción, resultado e importe debajo—. En una línea
  eran seis columnas en 360px y el monto se montaba encima de la descripción.
  Va con más aire entre eventos, y la línea de tiempo se estira para
  acompañar.
  y tiene que aceptar un dedo, no un puntero.

## Hecho — rama `correccion-hacienda` (16/08/2026) — Tomás

- **Arreglado el desborde de los indicadores de Inicio en el celular.** La fecha
  de "Próxima tarea" se salía de la tarjeta: en dos columnas quedaban ~57px de
  ancho útil y la fecha mide el triple. Ahora van en una sola columna hasta
  `xs`, la cifra achica su cuerpo según cuánto mida, y lleva `truncate` como
  último recurso para que nunca se pase del borde.
- **Entró la plantilla de reseña real** (`public/plantilla-croquis.png`): un
  contorno de caballo de perfil, en reemplazo de la silueta de tabler que
  estaba como respaldo. No hizo falta tocar código — el componente ya la
  buscaba ahí.
- **La plantilla se dibuja aclarada** (45%). Su contorno es negro y grueso y el
  color de dibujo por defecto es el marino de la app: sin aclararla, una marca
  no se distinguía del dibujo del propio caballo. Una foto subida por el
  veterinario NO se aclara: ahí el fondo es el dato, no la guía.
- **La pestaña del navegador ahora dice `CabalData | <campo activo>`** y cambia
  sola al cambiar de campo con el selector. Con varias pestañas abiertas —el
  caso normal cuando se miran dos campos— antes decían todas lo mismo y había
  que abrirlas de a una para saber cuál era cuál. La marca va primero porque
  la pestaña se recorta por la derecha.
- **Los filtros de Hacienda y Bajas perdieron la etiqueta de arriba**: el nombre
  va adentro como placeholder. La fila baja de dos alturas a una y queda
  alineada con el buscador. Cada `Select` conserva su `aria-label`, porque el
  placeholder desaparece al elegir un valor y sin eso un lector de pantalla
  anuncia "Yegua" sin decir de qué filtro se trata.
- **Cada fila del listado pasó a UN renglón**: nombre en negrita, microchip,
  tipo, estado y potrero repartidos como columnas a lo ancho. El potrero
  queda al final, pegado a la estrella, y las columnas se alinean entre filas:
  la lista se lee como una tabla y no como cuatro textos sueltos por animal.
  El nombre entra en el mismo reparto que el resto — alineado con otra regla,
  la lectura de tabla se pierde.
- Va por el prop **`enLinea` de `ItemLista`**, no por otra implementación de
  fila. Sin ese prop el detalle sigue yendo debajo del nombre, que es lo que
  corresponde cuando es texto corrido: Agenda, Caja, Actividad y el dashboard
  no cambiaron.
- Un campo sin valor deja su columna vacía en vez de caerse, o esa fila
  arrancaría corrida respecto de las de arriba. Los pesos (`ANCHO_CAMPO`) se
  van a ir regulando mirando datos reales.
- **El botón de Hacienda pasó de "Generar PDF" a "Generar Excel"** y ahora
  descarga un `.xlsx` de verdad, con encabezados en negrita y anchos de columna
  fijados a mano (la librería no autoajusta y las fechas salían con ######).
- Comparte `COLUMNAS_HACIENDA` y `filasDeHacienda()` con el PDF, así las dos
  exportaciones no pueden decir cosas distintas.
- **Declara los filtros arriba de la tabla y sólo si hay alguno puesto.** Sin
  filtros la planilla arranca en la fila 1 con los encabezados, lista para
  ordenar y filtrar dentro de Excel.
- Se usó `write-excel-file` y **no `xlsx` de SheetJS**, cuya versión en npm
  quedó con vulnerabilidades conocidas. Va diferida: queda en su propio chunk de
  ~14 KB gzip y sólo la baja quien toca el botón.
- `descargarInformeHacienda()` de `pdf.ts` quedó **sin usar**. Se dejó en su
  lugar a propósito, por si el PDF del listado vuelve a hacer falta: los
  informes de Caja y Actividad siguen usando todo el andamiaje que la rodea.

## Hecho — días en el potrero y ajuste del Resumen (16/08/2026) — Tomás

Migración `011_potrero_desde.sql`, **PENDIENTE DE APLICAR** (ver TAREAS.md).

- **"Días en el sistema" pasó a "Días en potrero actual".** Ese dato NO se
  podía calcular: `caballos.potrero_id` guarda dónde está el animal hoy y nada
  más. Se agregó `caballos.potrero_desde`, que **escribe un trigger** y no el
  cliente — el potrero se puede cambiar desde varios lugares y cada uno tendría
  que acordarse de tocar la fecha; en la base no se puede desincronizar.
- El trigger usa `IS DISTINCT FROM` (con `<>`, pasar de un potrero a NULL daba
  NULL y el cambio se escapaba) y **conserva la fecha cuando el potrero no
  cambió**: sin eso, corregir un microchip reseteaba el contador y el animal
  aparecía recién llegado.
- Los animales ya cargados se rellenaron con `created_at`, que es una cota real
  —no pudo entrar al potrero antes de existir en el sistema— y no un invento.
  Los que no tienen potrero quedan en NULL y muestran un guión: **un "0 días"
  para un animal sin potrero es falso**, y no se distinguiría de uno movido hoy.
- **La fecha de "Próxima tarea" ya no se sale de la tarjeta.** Con tres tiles en
  una columna de ~400px cada uno queda en ~110px, y el padding grande dejaba
  menos de 80px útiles. Se bajó el padding, la cifra y el rótulo, y la fecha va
  con `nowrap`: partida en dos líneas dejaba de leerse como una fecha.

## Hecho — ajustes de la ficha del caballo (16/08/2026) — Tomás

Segunda pasada sobre el rediseño, siguiendo la referencia de Tomás.

- **Salud y manejo dice "Sin registro" en vez de un guión.** El guión se lee
  como "falta cargar este dato"; lo cierto es que la práctica nunca se hizo o
  nunca se anotó. Y no se pinta de rojo: sin registro NO es vencida.
- **Resumen más grande y con color vivo:** tarjetas con borde, ícono en pastilla
  llena y cifra de 2rem. Verde = actividad, dorado = tiempo, violeta = lo que
  viene. El texto va en el tono 8 de cada color porque sobre fondo teñido
  `dimmed` cae por debajo de 4.5:1.
- **Botón "Exportar caballo"** debajo del Resumen: genera el PDF de la ficha
  individual con datos, genealogía e historial completo.
  `datosDeFicha()` / `genealogiaDeFicha()` / `filasDeEventosFicha()` en
  `informes.ts`, dibujo en `descargarFichaCaballo()` de `pdf.ts`. Exporta
  **todos** los eventos y no los filtrados: es el documento del animal, no un
  informe de pantalla.
- **El historial pasó a línea de tiempo de verdad:** los puntos de color ahora
  van unidos por una línea vertical. Sueltos se leían como viñetas. La línea no
  baja del último punto, para no sugerir que hay más eventos abajo.
- **El croquis sin plantilla ni foto ya no es una hoja en blanco:** se dibuja
  sobre una silueta de caballo en gris claro. Es un respaldo — la plantilla de
  reseña real (`public/plantilla-croquis.png`) le gana en cuanto exista.

## Hecho — rediseño de la ficha del caballo (16/08/2026) — Tomás

Rehecha entera siguiendo el mockup de Tomás, sin tocar el navbar.

- **Dos columnas en escritorio.** Izquierda: Datos principales, Genealogía,
  Salud y manejo, Historial de eventos. Derecha: el croquis y el Resumen. En
  mobile se apila y el croquis queda abajo — a campo se buscan los datos
  primero.
- Cada tarjeta lleva **ícono en pastilla + título**, y "Datos principales" pasó
  a una grilla de tres columnas separada por líneas.
- **El croquis se dibuja en un modal grande y centrado** (pantalla completa en
  el celular). En la ficha se ve chico y sólo para mirar: marcar un remolino
  con el dedo dentro de una columna de 300px es imposible. La superficie de
  dibujo es un solo componente usado en los dos lugares, para que el croquis no
  se vea distinto según dónde se lo mire.
- **Historial de eventos con buscador, filtro por tipo y orden.** El buscador
  usa `coincideEnCampos()`, el mismo de Hacienda, Agenda y Caja. Las filas
  pasaron a línea de tiempo: punto de color al margen, fecha, badge del tipo,
  descripción e importe.
- **Se terminaron los enums crudos en la ficha.** Antes se leía
  `YEGUA_RECEPTORA`, `DESPARASITACION` y `NATURAL`; era la única pantalla que
  seguía mostrándolos, contra la regla de CLAUDE.md.
- **Campos nuevos, todos derivados** (`src/ficha.ts`, con
  `scripts/verificar-ficha.ts`): **Edad** (en meses hasta el año), **Alta en el
  sistema**, últimas vacunación y desparasitación con su estado, eventos
  registrados, y el Resumen de tres cifras.
- **Nada se inventa.** Donde falta el dato va un guión, y "sin registro" NO se
  pinta como vencido: un animal recién cargado no tiene historial y decirle que
  está vencido es falso.

**Del mockup quedó afuera lo que no tiene de dónde salir** (ver TAREAS.md):
Estado reproductivo, Estado corporal, "Responsable" de cada evento con su
avatar, y "Días en potrero actual" —que necesita historial de cambios de
potrero, y hoy sólo se guarda el potrero actual—. En su lugar van cifras
reales: Días en el sistema y Próxima tarea.

## Hecho — croquis / reseña gráfica del caballo (16/08/2026) — Tomás

Migración `010_croquis.sql`, **PENDIENTE DE APLICAR** (ver TAREAS.md). Trae dos
cosas: la columna `caballos.croquis` y el **primer bucket de Storage del
proyecto** — hasta hoy la app no subía ningún archivo.

- El veterinario dibuja sobre la **plantilla que trae la app** o sobre una
  **foto del animal** que suba él, con el dedo en el celular o con el mouse en
  la computadora. Cuatro colores, tres grosores, deshacer y borrar todo.
- **Los trazos se guardan como DATOS, no como imagen aplastada.** Mismo
  criterio que `potreros.geometria`: un croquis se corrige, y con las marcas
  quemadas sobre la foto hay que rehacerlo entero. Además pesa unos KB contra
  otra foto, que a campo con mala señal es la diferencia entre que la ficha
  cargue o no.
- **Los puntos van normalizados 0..1**, no en píxeles. Es la trampa del módulo
  y no tira ninguna excepción: en píxeles, un croquis dibujado en un celular
  aparece corrido en una computadora.
- Se dibuja en **SVG y no en canvas**: los trazos se redibujan nítidos en
  cualquier tamaño, mientras que un canvas fija la resolución para siempre.
- **Modo Ver / modo Dibujar, arrancando en Ver.** Dibujar con el dedo exige
  bloquear el scroll táctil; dejarlo bloqueado siempre dejaba el dedo atrapado
  en el croquis y no se podía pasar de largo la ficha en el celular.
- El bucket es **privado**, con URLs firmadas de una hora. La ruta
  (`{campo}/{caballo}.{ext}`) es lo que usan las policies para decidir quién ve
  qué, así que la arma un solo lugar: `rutaFotoCroquis()`.
- Lógica pura en `src/croquis.ts`, cubierta por `scripts/verificar-croquis.ts`.

## Hecho — rama `Rediseño-hacienda` (16/08/2026) — Tomás

**Rediseño de Hacienda Activa.** Se sacaron las tres tarjetas de conteo
(hacienda / machos / hembras) y el número de animales del campo pasó a una
tarjeta chica en marino, al lado del título. Los filtros no se tocaron.

- **Botón de orden** al final de la fila de filtros (cuadrado, `IconArrowsSort`
  + `Menu`): nombre A-Z, más viejos primero, más jóvenes primero. Lógica pura
  en `ordenarCaballos()` de `busqueda.ts`; los caballos sin fecha de nacimiento
  van siempre al final, ordenados por nombre.
- **Favoritos con estrella** por fila (`useFavoritos.ts`, uno por campo en
  `localStorage`). Suben al tope con posición fija —el orden elegido NO los
  mueve— pero **sí respetan los filtros**: si filtrás por Potrillo, una yegua
  favorita no aparece. `conFavoritosArriba()` en `busqueda.ts`.
- **"Sólo favoritos" en el mismo botón cuadrado**, abajo del orden y con su
  propio título: recorta la lista, así que no podía leerse como una cuarta
  forma de ordenar. Es un criterio más (`soloFavoritos`), no un prop suelto,
  así que lo cuenta "Mostrando N de M", lo borra "Limpiar todo" y el PDF lo
  declara en el encabezado. Con el filtro puesto el botón se marca en dorado
  y cambia a estrella. Si nunca marcaste ninguno, el vacío te explica cómo
  se marca en vez de decir "ninguno coincide".
- **Botón "Generar PDF"** a la izquierda de "Nuevo animal", con el listado
  exportado tal cual se ve (filtros declarados en el encabezado, total de
  animales al pie). `filasDeHacienda()` / `descripcionHacienda()` en
  `informes.ts`, dibujo en `pdf.ts`.
- `ListadoCaballos.tsx` pasó a **componente controlado**: Hacienda y Bajas
  manejan sus propios criterios, así que cambiar de sección arranca sin
  filtros puestos sin tener que limpiarlos a mano.

**Todos los campos del alta de un caballo pasaron a obligatorios.** Nombre,
sexo, categoría, tipo de origen, fecha de nacimiento, pelaje, raza,
generación, microchip, potrero y la genealogía del tipo de origen. Las
observaciones quedan como el único campo libre.

- Un primer intento exigía padre y madre **sólo si el campo tenía machos y
  hembras cargados**, para no bloquear el alta del primer animal. Se rechazó:
  con dos yeguas en el campo se podía guardar un caballo sin padre. Ahora se
  exigen siempre, con la consecuencia asumida de que **un establecimiento
  recién creado no puede cargar su primer animal** (la salida futura es una
  opción "Sin registro" en los selects, no aflojar la regla).
- **Cayó la excepción de microchip para Criollo y Mestizo**: ahora son 15
  dígitos siempre. `microchipObligatorioPorRaza()` se eliminó.
- **Pelaje y raza rechazan números** (`textoSinNumeros`). La generación no,
  a propósito: `P-24` es un código.
- Todo en `esquemaCaballo` de `validaciones.ts` —una constante, ya no una
  fábrica con opciones— y cubierto en `scripts/verificar-validaciones.ts`.

**La marca pasó de EquData a CabalData**, con logo propio.

- `components/LogoEquData.tsx` → `components/LogoCabalData.tsx`, que ahora
  muestra `public/logo-cabaldata.png` (cabeza de caballo sobre flecha
  ascendente). Va en `public/` y no en `src/assets/` a propósito: desde ahí no
  pasa por el bundler, así que un archivo faltante no rompe el build. El
  `IconHorse` de tabler quedó SÓLO como respaldo si la imagen no carga.
- **El logo va en blanco sobre el marino** (prop `sobreOscuro`): en su
  turquesa original contra el header `#2C3E50` daba 1.4:1 y el caballo se
  perdía adentro del fondo. En blanco da 10.8:1. Sobre la tarjeta blanca de
  la pantalla de contraseña nueva va en su color, sin filtro.
- **Favicon con imagen propia, distinta a la del header.** La pestaña usa
  `public/favicon-origen.png` —la versión RELLENA del caballo— y no
  `logo-cabaldata.png`, que es de línea: a los 16px de la pestaña, un dibujo
  de líneas finas se convierte en una mancha, mientras que una figura sólida
  se sigue leyendo. De ahí salen `favicon.png` (64px) y
  `apple-touch-icon.png` (180px, para cuando alguien agrega la app a la
  pantalla de inicio del celular). **Si cambia el favicon hay que regenerar
  los dos tamaños** — pisar el archivo grande no hace nada. Se borró el
  `favicon.svg` viejo (el `IconHorse` de tabler en dorado).
- **Se terminó la duplicación del logo.** `pdf.ts` dibujaba el caballo por
  separado como trazos SVG, porque un PDF no puede montar un componente de
  React; ahora carga el mismo PNG y lo pasa a escala de grises por canvas (la
  hoja del informe es en blanco y negro). Cambiar la marca es reemplazar un
  archivo, no dos.
- El texto "EquData" se renombró en toda la app —header, login, PDF, título de
  la pestaña, mensajes de WhatsApp y mail de Mi plan— y en la documentación.
- **NO se tocaron:** las claves de `localStorage` (`equdata:favoritos:`,
  `equdata:avisos-leidos:`), porque renombrarlas le borra a cada usuario sus
  favoritos y sus avisos leídos; el `name` de `package.json`; ni los
  comentarios de las migraciones SQL ya aplicadas, que son registro histórico.



## Hecho — rama `martina/hora-registro-actividad` (15/08/2026) — Martina

- **Hora de registro en el Registro de Actividad**, tanto en pantalla como en
  el PDF descargable. `created_at` ya estaba guardado en las tres tablas
  (altas, eventos, caja); sólo faltaba traerlo en el `select` de
  `useActividad.ts` y exponerlo como `registradoEn` en `ActividadItem`, sin
  tocar `fecha` (la sigue usando el filtro de mes, el orden y el PDF de Caja).
- **`horaArgentina()` en `formato.ts`**, con offset fijo UTC-3 — mismo
  criterio que `ahoraEnArgentina()` de Inicio: la hora de carga no puede
  depender del huso horario del dispositivo que mira la pantalla.
- El PDF de Actividad exporta fecha y hora juntas en una sola columna
  ("Fecha y hora" en vez de "Fecha"), para cumplir la regla de que el informe
  muestra exactamente lo que se ve en pantalla.

## Hecho — rama `martina/filtro-tipo-evento` (15/08/2026) — Martina

- **Filtro por tipo de evento** en el Historial de eventos de la Ficha del
  caballo (`FichaCaballoView`). `Select` clearable arriba de la lista,
  reutilizando el enum `TIPOS_EVENTO` que ya estaba declarado en el mismo
  archivo — no se agregó ningún catálogo nuevo.
- El vacío distingue **"sin eventos registrados"** de **"ningún evento de ese
  tipo"** cuando el filtro no matchea nada.
- Se resetea solo al cambiar de caballo: la ficha se desmonta al volver a
  Hacienda/Bajas antes de entrar a otra, así que no hace falta lógica extra.

## Hecho — mapa de potreros sobre satelital (14/08/2026)

Migración `009_geometria_potreros.sql`, **ya aplicada**. El usuario dibuja sus
potreros sobre la imagen satelital siguiendo el alambrado y la app calcula las
hectáreas del polígono.

- **Se dibuja tocando esquina por esquina, no arrastrando el dedo**, y el mapa
  NO se bloquea mientras tanto. Era la idea original, pero con la vista
  congelada un potrero de 800 m no entra en la pantalla de un celular: habría
  que alejar tanto el zoom que ya no se ve el alambre. Tocando de a un vértice,
  entre toque y toque se puede mover y acercar el mapa, que es lo que hace falta.
  Lo único que se congela es el arrastre al agarrar un vértice para corregirlo,
  y de eso se encarga Geoman solo.
- **Satelital de Esri**, sin API key ni tarjeta, sólo con atribución (que es
  obligatoria: no sacarla). Google daría mejor imagen pero exige facturación
  activa. Es un endpoint que Esri marcó como legacy — si algún día el mapa
  aparece en gris, se cambia esa URL en `MapaPotreros.tsx` y listo.
- **GeoJSON en `jsonb`, no PostGIS.** La extensión está disponible pero sin
  consultas espaciales de por medio sólo agrega peso. Guardarlo en el formato
  estándar deja la puerta abierta: el día que haga falta, un
  `ST_GeomFromGeoJSON` convierte sin perder un dato.
- **La superficie se calcula en `src/geo.ts`** (puro, 26 chequeos en
  `scripts/verificar-geo.ts`) y llena la columna `hectareas`, que hasta ahora se
  tipeaba de memoria. El caso que más importa: el área esférica sale **con
  signo** según el sentido del trazo, así que sin valor absoluto la mitad de los
  potreros del país tendrían hectáreas negativas. Hay un chequeo específico.
- **El orden de las coordenadas está encapsulado en `geo.ts`**: GeoJSON usa
  `[lng, lat]` y Leaflet `[lat, lng]`. Invertirlas no tira ninguna excepción,
  sólo dibuja el potrero en China — la clase de bug que sobrevive meses.
- **Esto NO necesitó Supabase Storage**, contra lo que suponía el backlog:
  dibujar sobre satelital no sube ningún archivo, guarda coordenadas. La columna
  `imagen_mapa_url` quedó sin uso.
- De paso, `PotrerosView` pasó a validar con Zod (`esquemaPotrero`) en vez del
  `if` suelto con toast que tenía.

- **El mapa abre encuadrado sobre los potreros ya dibujados**, no en 25 de Mayo.
  El respaldo (GPS, y si no 25 de Mayo) es sólo para el campo que todavía no
  tiene nada marcado. Tenía un bug: los potreros llegan de Supabase DESPUÉS del
  primer render, así que el encuadre veía la lista vacía, se iba al respaldo y
  se marcaba como hecho — el mapa nunca abría sobre el campo. Ahora son dos
  banderas (una para el GPS, otra para el encuadre) y el mapa no se monta hasta
  que los potreros están, así no se ve el salto de 25 de Mayo al campo.
- **Cambiar de establecimiento** remonta el mapa y cancela cualquier dibujo en
  curso. Sin lo segundo, un trazo empezado en un campo y cerrado después de
  cambiar de campo se guardaba en el potrero del campo ANTERIOR, sin ningún
  error visible.

**Falta probarlo en un celular real** — la extensión de Chrome no estaba
conectada, así que no se verificó en el navegador.

## Hecho — endurecimiento de permisos (14/08/2026) — Gero

Migración `008_endurecer_permisos.sql`, **ya aplicada**. No tapa ningún agujero
explotable hoy: cierra caminos de escalada futuros.

- **TRUNCATE revocado en todas las tablas.** Vacía la tabla entera y **no pasa
  por RLS**: era la única operación contra la que las políticas del proyecto no
  protegían. Estaba concedido a `anon` y `authenticated` en las nueve tablas por
  el default de Supabase.
- **`anon` se quedó sin nada en `public`** — tablas, secuencias, funciones y
  `USAGE` del schema. Antes tenía INSERT/UPDATE/DELETE/SELECT con la RLS como
  única barrera; ahora hacen falta dos errores a la vez, no uno. Verificado que
  no rompe nada: ninguna pantalla consulta tablas antes del login.
- **`EXECUTE` revocado de `PUBLIC`.** El detalle que casi se me pasa: Postgres se
  lo concede a `PUBLIC` en cada función, así que revocarle a `anon` no le sacaba
  nada. Se pudo hacer sin riesgo porque `authenticated` y `service_role` tienen
  grant explícito en las ocho funciones.
- **`search_path` fijo** en las tres funciones que faltaban.
- **Default privileges revocados** para que la próxima tabla no vuelva a
  conceder todo. Contrapartida: **toda tabla o función nueva ahora tiene que
  otorgar permisos explícitamente** (anotado en CLAUDE.md).
- **Auditoría de inyección SQL: no hay superficie.** Las ocho funciones de
  `public` no usan SQL dinámico — cero `EXECUTE`, cero `format()`, cero
  concatenación de strings. Todo viaja como variable ligada.
- Verificado con el rol real: `authenticated` sigue leyendo y escribiendo normal
  y `tiene_acceso_a_campo` sigue resolviendo las policies; `anon` rebota en
  tablas y funciones; el UPDATE a `suscripciones` y el TRUNCATE rebotan. El
  linter de Supabase quedó sin ninguna advertencia de `anon`.
- *Leaked Password Protection* queda **fuera de alcance**: es feature de plan
  Pro y la organización está en free, así que el toggle no existe en el
  dashboard. El mínimo de contraseña se deja en 6 por decisión de Gero. Ver
  TAREAS.md.

## Hecho — planes y vencimiento de suscripción (14/08/2026) — Gero

Base del sistema de cobro (punto 2 del backlog), portada de RodeoControl. **No**
incluye el circuito de pago: sin precios definidos no hay monto que transferir.

- **`suscripciones` pasó a ser de sólo lectura.** Tenía policies de UPDATE y
  DELETE con `user_id = auth.uid()`: cualquiera podía abrir la consola del
  navegador y regalarse `limite_caballos: 99999` y vencimiento a 2099. Con eso,
  cualquier bloqueo por pago era decorativo. Ahora sólo queda SELECT y los GRANT
  de escritura están revocados, TRUNCATE incluido (no pasa por RLS).
- **El plan se vence de verdad.** `estado` se DERIVA de `fecha_vencimiento` con
  un trigger, y la cuenta nueva arranca con 30 días de prueba. Antes la fecha
  quedaba en NULL y la prueba no terminaba nunca.
- **La fila la crea el servidor**, con un trigger sobre `auth.users` al
  registrarse, no el cliente en `crearEstablecimiento`. Eso es lo que permitió
  sacar la policy de INSERT. De paso: `UNIQUE(user_id)`, que faltaba — el COUNT
  antes del INSERT tenía una ventana de carrera y dos filas rompen el
  `.single()` en silencio, mostrando un plan más chico del que se pagó.
- **El bloqueo es por campo, según el DUEÑO.** Un veterinario invitado a un campo
  al día trabaja normal aunque su propio campo esté vencido, y cambiar de campo
  en el selector cambia el estado. Con el plan vencido sobreviven `miPlan`,
  `misEstablecimientos` y `miCuenta`; el resto queda con candado.
- **Vista "Mi Plan"** con el estado del plan, barras de uso del cupo (reusando
  `verificarLimite`, la misma cuenta que decide el alta) y la card grande
  **"Planes a definir"** en lugar de la grilla, más el contacto directo.
- **El día del vencimiento todavía cuenta como vigente**: a quien pagó hasta el
  30 se le corta el 31. Lógica pura en `src/suscripcion.ts`, verificada por
  `scripts/verificar-suscripcion.ts` (44 chequeos, con ese borde y el de
  timezone del formato de fecha).
- De paso, en `useNotificaciones`: aviso de plan por vencer / vencido, y el
  conteo del aviso de límite pasó a excluir `ESTADOS_INACTIVOS` como el resto de
  la app — antes contaba vendidos y muertos y avisaba "llegaste al límite" con
  un número que el alta no usaba.
- Migración `007_planes_y_vencimiento.sql`, **ya aplicada**.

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
- A4 vertical, blanco y negro. Logo y "CabalData" arriba a la izquierda, el campo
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

## Hecho — rama `grafico-caja` (13/08/2026)

- **Gráfico de evolución en Caja**, entre los totales del mes y los filtros.
  Barras de ingresos y egresos por mes, con presets de **3 meses / 6 meses /
  1 año** (arranca en 6) y un segundo modo de **Balance**, donde cada mes es
  una sola barra hacia arriba o hacia abajo según cómo cerró.
- **No responde al filtro de mes de la página**, a propósito: un gráfico de un
  solo mes es una barra sola. Su rango se elige dentro de la tarjeta, y el mes
  que se está mirando arriba se marca con una línea de referencia. Si ese mes
  queda fuera del rango, se avisa con texto en vez de estirar el rango solo.
- Los valores van **arriba de cada barra**, no sólo en el tooltip: el hover no
  existe en un celular.
- Un mes sin movimientos **aparece igual, en cero**. Si se salteara, el gráfico
  mostraría marzo pegado a mayo y la tendencia se leería mal.
- Lógica pura en `src/series.ts`, verificada por `scripts/verificar-series.ts`
  (27 chequeos, incluido el cruce de año hacia atrás).
- **recharts se carga diferido** con `lazy()` + `Suspense`: quedó en su propio
  chunk de 102 KB gzip y el bundle principal **bajó de 232 a 219 KB**. Sin eso,
  todos los usuarios se lo descargaban aunque nunca abrieran Caja.

## Hecho — rama `filtro-agendaYcaja` (13/08/2026)

- **Buscador y filtros de período en Agenda y Caja.** Un control compartido
  (`components/SelectorPeriodo.tsx`) con **Hoy · Semana · Mes · Día**: los dos
  primeros se resuelven de un toque, y "Mes" y "Día" revelan un campito al lado
  sólo cuando se los elige, así no se pierde poder ir a un mes viejo o a una
  fecha puntual.
- **Agenda** arranca en "Todas" y suma esa opción: la agenda sirve para ver lo
  que VIENE, y filtrar al mes por defecto escondería la tarea del mes que viene.
  Busca por título, descripción, tipo y animal.
- **Caja** arranca en "Mes", como venía. No se ofrece "Todas": con años de
  movimientos la lista es inmanejable y el PDF saldría enorme. Busca por
  categoría, detalle y animal.
- **La semana va de lunes a domingo.** No sale gratis: `startOf('week')` de
  dayjs arranca en domingo, así que un domingo caía en la semana siguiente.
  Está calculado a mano y hay un chequeo específico para ese caso.
- Efectos de arrastre en Caja: las tarjetas dicen el período elegido
  ("Ingresos · Hoy") y no "del mes" fijo; el PDF titula con el período real y el
  archivo se llama según él; **la búsqueda entra como filtro declarado** en el
  encabezado del informe; y la línea del gráfico se deduce del período.
- Los vacíos distinguen "ninguno coincide con la búsqueda" de "sin movimientos
  en este período", con botón para limpiar.
- Lógica pura en `src/periodo.ts`, verificada por `scripts/verificar-periodo.ts`
  (35 chequeos: bordes de la semana, febrero bisiesto, nombres de archivo).
- De paso: el matcheo del buscador se unificó en `formato.ts`. **Hacienda,
  Agenda y Caja se comportan igual** — por comienzo de palabra, sin tildes ni
  mayúsculas. Antes esa lógica vivía sólo dentro de `busqueda.ts`.

## Hecho — rama `limite-por-establecimiento` (13/08/2026)

- **El límite es por establecimiento, no la suma entre campos.** Queda
  documentado en `useSuscripcion` para que no se "arregle" al revés más
  adelante: un plan de 3 campos × 50 admite 150 en total, pero 50 en cada uno.
- **Sólo la hacienda activa ocupa cupo.** Antes el count excluía sólo
  `ELIMINADO`, así que vendidos y muertos seguían ocupando lugar y el
  histórico terminaba bloqueando el alta. Ahora el filtro sale de
  `ESTADOS_INACTIVOS` (`types.ts`), no de una lista escrita a mano.
- **El aviso llega antes de cargar, no después.** `AltaCaballoView` verifica
  el cupo al entrar y muestra un bloque naranja explicando el límite en vez
  del formulario. El chequeo al guardar se mantiene por si entró otro animal
  desde otro dispositivo mientras tanto.
- **Default sin fila de suscripción: 20** (el de la migración 001), antes era
  un 10 inventado que no coincidía con nada.

## Hecho — rama `rediseño-notificaciones` (14/08/2026)

- **Los bloques de alerta de Inicio arrancan plegados.** Se ve el medallón, el
  titular con el número y una flecha; se despliegan al tocar. Con ocho tareas y
  diez prácticas vencidas los dos bloques medían ~840px en un celular: más de
  una pantalla entera sólo para las alertas.
- Todo el encabezado es el área de toque, no sólo la flecha.
- **Cuando no hay nada que mostrar, el bloque NO se pliega**: sin tareas
  urgentes o con la sanidad al día adentro hay una sola línea, y ofrecer un
  desplegable que se abre para no mostrar nada es peor que no ofrecerlo.
- El máximo de filas por bloque bajó de 4 a **3**. Las dos listas vienen
  ordenadas por urgencia, así que el corte nunca esconde algo más grave que lo
  mostrado.
- El bloque plegado bajó de 88 a 76px sacando un gap fantasma: el `Stack`
  dejaba 12px de separación entre el encabezado y un `Collapse` cerrado que
  mide cero. El padding y los 44px de la fila no se tocaron.
- **Bug corregido:** el bloque de sanidad tenía tres textos posibles y cuatro
  estados. Sin nada vencido y con todos los animales con algún registro no se
  cumplía ninguna condición y quedaba una tarjeta con título y **nada debajo**.
  Ahora los cuatro estados tienen mensaje.
- **Bug corregido:** el texto decía "Además, N animales…" aunque no hubiera
  ninguna lista arriba a la cual ese "además" se refiriera.

## Hecho — rama `navbar-bajar` (14/08/2026)

- **El Historial de Bajas es una vista propia del navbar**, dentro de EQUINOS y
  justo debajo de Hacienda Activa. Se fue el conmutador de dos botones que vivía
  adentro de Hacienda: eran dos listas que se miran en momentos distintos, y con
  el conmutador el usuario podía quedarse parado en "bajas" sin registrarlo y
  creer que había perdido los animales.
- Entra como destino **secundario** (vive en el panel "Más" de mobile): la barra
  de abajo ya tiene sus 4 primarios y un quinto se come el ancho de los labels.
- **Los filtros ya no se abren con un botón: están siempre a la vista**, todos en
  línea en una sola tarjeta, arriba de la lista. El contador de "Filtros (2)"
  desapareció junto con el botón — existía justamente para avisar de un filtro
  que no se veía, así que mostrándolos el problema se va de raíz. En pantalla
  ancha entran los cuatro (cinco en Bajas) en una línea; abajo se apilan de a dos
  y de a uno.
- **Las dos vistas comparten `components/ListadoCaballos.tsx`** (buscador +
  filtros + lista). Se ven y se buscan igual a propósito: lo único que cambia es
  qué animales entran, las tarjetas de conteo de arriba y el filtro de **Motivo
  de baja**, que sólo existe en Bajas.
- Bajas trae sus propias tarjetas de conteo: **Total de bajas, Vendidos, Muertos
  y Eliminados**, derivadas de `ESTADOS_INACTIVOS` y no de una lista escrita a
  mano. Vender diez animales y perder dos no es lo mismo aunque las dos cosas
  sean una baja.
- Una línea debajo del título aclara que **los animales dados de baja conservan
  todo su historial** y que se puede entrar a su ficha. Sin eso, que la ficha de
  un vendido siga existiendo no es obvio.
- Como los criterios ahora viven dentro del listado y cada vista se monta por
  separado, **cambiar de sección arranca sin filtros puestos** — ya no hace falta
  la regla de "cambiar de listado limpia los filtros y conserva el texto", que se
  sacó de CLAUDE.md.
- Arreglo de paso en `App.tsx`: **el "Volver" de la ficha recuerda de dónde
  viniste**. Antes mandaba siempre a Hacienda; con Bajas como vista aparte, eso
  dejaba al usuario en una lista donde el animal que estaba mirando no está.
- **Se tocó CLAUDE.md** (regla de filtros de Hacienda reescrita, regla del
  conmutador eliminada) y `formato.ts` ganó `LABEL_ESTADO_PLURAL` para los
  títulos de las tarjetas de conteo.
- `busqueda.ts` y su script no se tocaron: los 35 chequeos siguen pasando.

## Hecho — rama `mi-cuenta` (14/08/2026)

- **Pantalla "Mi cuenta"**, a la que se llega **sólo desde el círculo del
  header**, arriba de "Cerrar sesión". No es un destino del navbar a propósito:
  es donde todo el mundo la busca, y ponerla también en el sidebar la duplicaba.
  Por eso vive en `VistaKey` y no en `Vista`, igual que el alta de caballo y la
  ficha. Contenido centrado y angosto (640px): son dos tarjetas de datos cortos
  y pegadas al borde izquierdo de un monitor ancho quedaban flotando.
- Dos tarjetas: identidad (avatar, nombre y teléfono, con un botón que abre el
  modal de edición) y **Acceso y seguridad** (email y contraseña).
- **Nombre, apellido y teléfono viven en `user_metadata`**, no en una tabla:
  `supabase.auth.updateUser({ data })`. Cero migraciones, cero RLS, cero consulta
  extra al entrar. Como `updateUser` dispara `USER_UPDATED` y el
  `onAuthStateChange` de `useAuth` ya lo escucha, el header se actualiza solo.
- **El menú del círculo ahora dice quién sos**: avatar con iniciales, nombre y
  email. Con dos cuentas (la propia y la del campo de un familiar) el email
  suelto no alcanzaba para saber con cuál estabas adentro.
- **El saludo de Inicio pasa a ser "Buen día, Tomás".** Si todavía no cargó el
  nombre queda el saludo pelado: acá NO se cae al email como en el resto de la
  app, porque "Buen día, tomas@ejemplo.com" se lee peor que nada.
- **La contraseña se cambia por mail.** El botón manda el link y avisa qué va a
  pasar antes de tocarlo. Eso obligó a una pantalla nueva,
  `NuevaPasswordView`: el link deja una sesión abierta igual que un login
  normal, así que sin ese aterrizaje el usuario caía en el dashboard y nunca
  elegía la contraseña nueva. Se detecta por el evento `PASSWORD_RECOVERY` **y**
  por `type=recovery` en la URL — el cliente de Supabase procesa la URL al
  construirse, antes de que el hook se suscriba, así que el evento solo se puede
  perder.
- **De regalo: "¿Olvidaste tu contraseña?" en el Login.** Usa el mismo mail y el
  mismo aterrizaje. Hasta ahora, alguien que se olvidaba la contraseña
  simplemente no tenía cómo entrar.
- **Cambiar el email avisa que no es inmediato.** Supabase manda confirmación a
  la casilla nueva y hasta que no se abre se sigue entrando con la vieja: la
  tarjeta lo dice en un bloque naranja, con las dos direcciones a la vista. Sin
  eso, el usuario cierra sesión, prueba con el email nuevo y queda afuera.
- **El teléfono se guarda tal cual se tipeó** (`+54 9 11 5555-5555`), al revés
  del microchip: se valida por cantidad de dígitos (8 a 15) y no por formato,
  porque los espacios y guiones son lo que lo hace legible y acá no hay control
  de duplicados que dependa de que dos números se escriban igual.
- **`components/AvatarUsuario.tsx` es el placeholder de la foto de perfil.** Hoy
  son las iniciales sobre marino; la foto necesita un bucket de Storage (tarea
  de Gero) y cuando exista se agrega **sólo en ese archivo**.
- Esquemas nuevos en `validaciones.ts` (`esquemaPerfil`, `esquemaEmailNuevo`,
  `esquemaPasswordNueva`) + los helpers `nombreParaMostrar` e `inicialesDe` en
  `formato.ts`. `verificar-validaciones.ts` pasó de 78 a **103 chequeos**.
- ⚠️ **Falta una config de Supabase (Gero, una sola vez):** las *Redirect URLs*
  de Auth tienen que incluir `http://localhost:5173` y el dominio de producción.
  Sin eso, el link del mail de recuperación rebota. Es configuración del
  dashboard, no una migración.
- **Se tocó CLAUDE.md**: seis reglas nuevas (perfil en `user_metadata`,
  `nombreParaMostrar`, contraseña por mail, la config de Redirect URLs, el
  aviso del cambio de email y `Vista` vs `VistaKey`) y la línea de `useAuth` en
  la estructura.

## Hecho — rama `reestructuracion-inicio` (14/08/2026)

Reestructuración visual del dashboard siguiendo dos mockups (uno de escritorio
y uno de celular). Los datos y los hooks son los mismos: cambia la forma.

- **Cuatro tarjetas de indicador** arriba: tareas urgentes, animales activos,
  sanidad al día y próxima tarea. Medallón de color, número grande, y una línea
  de apoyo debajo de una raya. Cuatro en fila desde `lg`, de a dos en el celular.
- **Cada indicador tiene su color, y ninguno es decorativo.** Los dos que dicen
  cómo viene algo salen del estado (tareas urgentes: rojo si hay vencidas,
  naranja si sólo hay próximas, verde si no hay ninguna; sanidad: verde /
  naranja / marino cuando no sabemos). Los dos que sólo cuentan algo llevan
  color de identidad: **azul** para animales activos —una cantidad no está
  "bien" ni "mal", pintarla de verde diría algo falso— y **violeta** para la
  próxima tarea, que a propósito NO es naranja: al lado del naranja de "por
  vencer" se leería como una alerta, y lo que viene programado no lo es.
- **Dos paneles debajo**: "Tareas que necesitan atención" y "Última actividad",
  en dos columnas desde `md` y apilados abajo. **Los títulos van pintados**: el
  de tareas toma el color del estado (rojo con vencidas, verde si no hay nada) y
  el de actividad va en verde azulado, que no es ninguno de los colores de
  estado justamente para que no se lea como una alerta.
- **Las etiquetas de la actividad (ALTA, VENTA, PARTO…) llevan un círculo de
  color**, con el mapa nuevo `colorActividad()` en `types.ts`. Agrupa por lo que
  significa el hecho y no por su nombre: entra un animal (verde), sale del campo
  (naranja), sanidad (azul), reproducción (violeta) y manejo (gris). Así los
  catorce tipos de evento se leen con cinco colores y el ojo aprende
  "violeta = reproducción" sin leer la palabra — un color por tipo sería un
  arcoíris sin información.
- **La tarjeta de próxima tarea mira sólo de hoy en adelante.** Antes tomaba la
  pendiente más vieja y terminaba mostrando una vencida, que es justo de lo que
  se ocupan la tarjeta de urgentes y el panel de atención. Sin nada por venir
  dice "No hay tareas programadas".
- **Los links van en azul** ("y N más", "Ver toda la actividad", "Ver todas las
  tareas"): son lo único de cada panel que lleva a otra pantalla, y el azul es
  lo que todo el mundo ya sabe leer como "esto se toca". Van **sólo en el pie**
  de la tarjeta: el encabezado tenía otro link al mismo destino, y el mismo
  camino repetido dos veces en 200px de alto hace dudar de si son dos cosas
  distintas.
- **Los títulos de los indicadores van casi negros** (`gray.8`) y no en gris
  tenue: son la etiqueta que dice QUÉ se está contando, y en gris claro
  competían de igual a igual con la línea de apoyo, que es un detalle.
- **El banner va limpio: sin marca de agua y sin emoji.** Se probó con el
  caballo de la marca de fondo (a 230px en marino 5) y con un 👋 al final del
  saludo, y las dos cosas se sacaron: el banner es marino, el saludo en blanco
  grande y la fecha debajo, y nada más. El caballo sigue donde importa —header,
  login y PDF.
- **El saludo se calcula en hora de Argentina**, no con el reloj del
  dispositivo (`ahoraEnArgentina()`, UTC-3 fijo porque acá no hay horario de
  verano). De ahí sale también la fecha larga del banner: a las 23 de un
  viernes visto desde Europa, el saludo y la fecha tienen que ser los del campo.
  Los cortes son 06 a 12:59 "Buen día", 13 a 19:59 "Buenas tardes" y 20 a 05:59
  "Buenas noches" — la noche **cruza la medianoche**, que es lo que un
  `hora < 13` no podía expresar: a las 5 de la mañana decía "Buen día".
- **Los tonos del texto de color no se derivan con un `.7` para todos**: el
  contraste sobre blanco no es parejo entre paletas (`red.7` y `blue.7` se
  quedan cortos del piso de 4.5:1, `verde.7` es tan oscuro que el verde se lee
  negro). El mapa `TONO_NUMERO` fija el escalón de cada color.
- **Las dos columnas terminan a la misma altura.** La última tarjeta de cada una
  (tareas y distribución) crece hasta el alto de su columna, así que gane la que
  gane quedan parejas — sin tener que adivinar cuál va a ser más larga, que
  depende de cuántas tareas y cuántas categorías haya ese día. Sólo en
  escritorio: en mobile no hay con qué emparejar.
- **El alto sobrante se reparte, no se junta abajo.** En la tarjeta estirada el
  pie queda pegado al borde inferior y las filas se llevan el resto en partes
  iguales (`reparteAlto` de `Lista`). Antes todo el sobrante quedaba en un hueco
  entre el último ítem y el link: el agujero más visible de la pantalla.
- De paso, el `Collapse` del panel ahora sólo se monta cuando el panel es
  plegable: es un contenedor que anima el alto, y con la tarjeta estirándose por
  flex los dos se peleaban por gobernar la misma medida.
- **Tareas muestra 4 filas y actividad 3.** Distintos a propósito: las dos
  columnas tienen que terminar a la misma altura y la izquierda lleva además el
  gráfico. Con cuatro actividades el gráfico se iba abajo del pliegue y había
  que scrollear un dashboard que existe para verse de un vistazo.
- **El panel de tareas se pliega SÓLO en el celular.** En la computadora las
  tres filas entran sin scrollear y esconderlas sería un click de más. Se decide
  con `useMediaQuery` y no con `visibleFrom`, porque cambia qué se renderiza.
- **Los botones cambian de lugar según el ancho**: adentro del banner marino en
  escritorio, sueltos y a lo ancho debajo de los indicadores en el celular.
  El banner completo no va en mobile: se come media pantalla antes de mostrar un
  dato. Ahí el saludo va sobre el lienzo con el filo dorado.
- **`ItemLista` ganó dos props en vez de una fila nueva** (`plano` y `fin`), y
  `Lista` ganó `plana`: las filas del dashboard viven dentro de una tarjeta, así
  que van sin borde propio y separadas por una línea — con el borde quedaban
  cajas adentro de cajas. `fin` es para badges y flechas que acompañan el click
  de la fila, a diferencia de `derecha`, que lo intercepta porque es para
  acciones.
- **`useActividad` ahora devuelve `etiqueta`** (hook compartido, avisar al
  equipo): el tipo crudo del evento —ALTA, VENTA, PARTO— que hasta ahora quedaba
  enterrado dentro de `titulo` y no se podía leer por separado.

### Segunda vuelta (mismo día)

- **Al entrar se selecciona solo el primer establecimiento.** `loadEstablecimientos`
  sólo autoseleccionaba cuando había UN campo; con dos o más abría en
  "Seleccioná un campo" — una pantalla vacía como primera impresión, cuando la
  respuesta obvia era mostrar el primero.
- **Dos columnas nuevas:** a la izquierda lo que ya pasó (actividad + cómo está
  compuesta la hacienda), a la derecha lo que viene (los dos indicadores y las
  tareas). Separa "mirar" de "hacer". En el celular se apila y cambia el orden:
  primero los números y lo que hay que atender, que es lo que se mira parado en
  el campo.
- **Se fueron los indicadores de "Tareas urgentes" y "Animales activos"**: el
  primero repetía el contador del panel de tareas y el segundo, el total del
  gráfico nuevo. Quedan Sanidad al día y Próxima tarea.
- **Gráfico de dona con la distribución por categoría**, con el total en el
  centro. Un color FIJO por categoría (atado a la categoría, no a la posición:
  si un campo no tiene capados, el violeta de los potrillos sigue siendo el
  violeta de los potrillos) y los seis pasaron el validador de daltonismo
  (ΔE ≥ 8 en protan, deuteran y tritan). La referencia lleva el número al lado
  del color, porque el color solo no alcanza. Diferido con `lazy()`: quedó en su
  propio chunk de 8 KB y comparte el de recharts con el gráfico de Caja, así que
  el bundle principal no se movió.
- **El gráfico no lleva globo al pasar el mouse.** Sobre el anillo el puntero
  está a centímetros del centro, así que el globo tapaba el total; moverlo a una
  franja fija abajo se probó y tampoco quedó bien. No se pierde nada: la
  referencia de al lado ya muestra todas las categorías con su número, siempre a
  la vista. En el celular tampoco existía, porque no hay mouse.
- **Los paneles usan los íconos del navbar**: `IconReportAnalytics` para Última
  actividad (igual que "Registro de Actividad") y `IconCalendarEvent` para
  Tareas (igual que "Agenda / Tareas"). Si es lo mismo, se ve igual.
- **El panel de tareas pasa a naranja fijo, no rojo por estado.** Está siempre,
  también los días en que no hay nada grave: un rojo permanente se deja de mirar
  y el día que algo sea urgente de verdad ya no alarma a nadie.
- **"Próxima tarea" cambió el calendario por un reloj**, para no repetir el ícono
  del panel de tareas en la misma pantalla.
- **Los botones del banner van uno encima del otro** (nuevo animal arriba):
  apilados quedan del mismo ancho y se leen como un par de opciones, no como un
  botón y su apéndice.
- **Límite de error en toda la app** (`components/LimiteDeError.tsx`). Hasta
  ahora, cualquier error de render dejaba la pantalla **completamente en
  blanco**: React desmontaba todo y no quedaba ni un texto, así que el usuario no
  podía distinguir "se rompió" de "no hay internet" ni contar qué pasó. Ahora el
  peor caso deja una pantalla que lo dice, ofrece recargar y **muestra el mensaje
  del error**.
- ⚠️ **Bug reportado en Mi cuenta (pantalla en blanco al cargar el nombre): NO
  reproducido.** Se descartó por inspección y por prueba: la vista se renderizó
  fuera del navegador con perfil vacío, con nombre, con nombre y apellido y
  completo, y no tira en ningún caso; el modal no tiene nada que pueda romper y
  se verificó en el código de Mantine que `color="white"` del avatar no explota.
  Con el límite de error puesto, la próxima vez que pase va a decir cuál es el
  error en vez de quedar en blanco.

### Lo que se apartó del mockup, y por qué

- **No hay horas.** El mockup muestra "Hoy 15:00" y "09:32"; en la base
  `agenda.fecha_programada`, `eventos.fecha_evento` y `caja.fecha` son fechas sin
  hora. Se muestra "Hoy", "Mañana" o la fecha. Poner horas necesita una columna
  nueva (migración = Gero).
- **Las píldoras de tipo de tarea van todas del mismo color.** En el mockup son
  amarilla/verde/violeta como si fueran categorías fijas, pero `agenda.tipo` es
  **texto libre** que tipea el usuario. Pintar cada texto de un color distinto
  sería color sin significado, que es justo lo que la regla de color prohíbe.
- **En "Última actividad" va el importe donde el mockup pone "Completado".** Un
  badge que dice lo mismo en todas las filas de un registro histórico no informa
  nada, y sacar el importe —que ya estaba— sería perder el dato de que una venta
  fue de $2.000.000.
- **Se fue el bloque de sanidad vencida con el detalle por animal.** Ahora ese
  estado se resume en la tarjeta de indicador (porcentaje + cuántos animales
  tienen prácticas vencidas), pero **cuáles** ya no se ven desde Inicio. El
  mockup tiene dos paneles y no tres.
- **El porcentaje de sanidad se calcula sobre los animales CON historial**, no
  sobre el total: si nadie cargó nada, la tarjeta dice "Sin datos" en marino y
  no "100%" en verde. Un campo que recién arranca no está al día, es que no
  sabemos.
- **El nombre del campo salió del saludo** (en el mockup sólo va la fecha). Sigue
  visible en el header: en escritorio siempre, y en el celular cuando hay más de
  un establecimiento.

### Fix: Mi cuenta se caía al escribir el nombre (14/08/2026)

- Editar el perfil dejaba **la pantalla en blanco** apenas se tipeaba la primera
  letra. Los tres inputs leían `e.currentTarget.value` **adentro** del updater de
  `setForm`, y esa función no corre en el handler sino después, en el render:
  para entonces React ya limpió el evento y `null.value` reventaba **en fase de
  render**, que es lo que se lleva puesta la vista entera. Ahora el valor se lee
  antes (`editar(campo)` en `MiCuentaView`). Se barrió el resto del repo: las
  otras 34 lecturas de `currentTarget` están fuera de updaters.
- Nada que ver con la base: el perfil no necesita tabla, va en `user_metadata`.
- De paso, `<Notifications />` pasó a estar **adentro** de `LimiteDeError`. Un
  límite de error sólo atrapa lo que cuelga de él, y un toast que reviente no
  tiene por qué poder desmontar la app entera.
