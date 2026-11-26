# Repaso de UI: celular, diseño y Agenda — plan

**Fecha:** 26/11/2026 · **Pedido de:** Gero · **Estado:** fase 1 hecha y verificada en pantalla, resto pendiente

Pedido original: arreglar la ficha del caballo y Eventos Masivos en el celular, buscar
errores parecidos y de diseño en el resto de la app, y rediseñar algunas pantallas —la
Agenda primero— tomando como base RodeoControl (`/home/gg/ggc`).

---

## 1 · Lo que ya se hizo (26/11)

### 1.1 Eventos Masivos en el celular
**Causa:** la barra de selección ponía "Marcar los N de la lista" + "Ver sólo los
marcados" + "Limpiar" en un `Group wrap="nowrap"`. En 360–425px no entran, y un grupo
que no se parte **empuja la página entera más allá de la pantalla**. Por eso en la
captura el header aparecía cortado del lado derecho: no era el header, era todo el
documento, que había quedado más ancho que el celular.

**Arreglo** (`views/MasivosView.tsx`): en el celular la barra va en dos pisos. Arriba el
conteo y "Limpiar"; abajo "Marcar los N" y "Sólo marcados", a medias. En escritorio el
grupo pasó a `wrap`. Además se sacó el badge "N marcados" del encabezado en el celular:
el número ya aparecía en la pestaña "Animales (N)" y en la barra, así que era la tercera
vez.

### 1.2 Ficha del caballo en el celular
**Causa principal:** el mismo patrón. Nombre + badges + los tres menús de corrección
(Condición · Estado reproductivo · Categoría) iban en un `Group wrap="nowrap"`, y la
ficha entera quedaba más ancha que la pantalla.

**Arreglos** (`views/FichaCaballoView.tsx`):
- **Encabezado apilado hasta 62em, en tres pisos** (no hasta 48em: entre 48 y 62em el
  sidebar se lleva 300px y la columna de la ficha queda en ~400px, donde los tres menús
  terminaban uno debajo del otro): el nombre solo (1.6rem, se parte si es
  largo), los badges abajo y las acciones en una grilla de 2 columnas con botones de
  44px. Antes los menús eran `compact-sm`, de 26px, y el piso de la app es 44px. En
  escritorio queda igual que antes, pero el grupo se parte en vez de desbordar.
- **Padding doble:** `AppShell.Main` ya pone 16px y la ficha le sumaba otros 16. En
  360px quedaban ~296px útiles. Ahora en el celular la ficha no lleva padding propio.
- **Resumen:** en el celular las tres tarjetas se apilan, una por renglón (ícono · rótulo ·
  cifra). En tres columnas cada una quedaba en ~95px y la fecha de la próxima tarea se
  salía de la caja.
- **Historial:** se sacó la flecha `›` del final de cada evento. La fila no abre nada, y
  en el resto de la app una flecha significa "esto lleva a otro lado".
- **"Volver a…":** antes decía siempre "Volver a Hacienda Activa", aunque la ficha se
  hubiera abierto desde Bajas, Agenda o Actividad. Ahora dice adónde vuelve de verdad
  (prop `textoVolver`, que sale de `VISTAS[origenFicha].label` en `App.tsx`).

**Verificado en el navegador** (26/11, con sesión de Gero): ficha a 434, 774 y 1094px y a
360px simulados; Masivos a 434 y 360. Ninguna de las dos desborda, los menús de
corrección se abren dentro de la pantalla y "Volver a Registro de Actividad" aparece al
entrar desde Actividad. En Masivos, a 360px, "Sólo marcados" quedaba cortado adentro de
su botón: se le achicó el margen interno (`px="xs"`).

---

## 2 · Fase 2 — Barrido en el navegador (antes de tocar nada más)

El bug de 1.1 y 1.2 es **un solo patrón**: algo que no se parte y ensancha el documento.
No se ve al leer el código y sí se mide en un segundo. Con la sesión abierta, recorrer
**cada vista** a 360, 400, 768 y 1024px y correr esto en la consola:

```js
// ¿La página es más ancha que la pantalla? ¿Qué elementos la empujan?
const w = document.documentElement.clientWidth;
[...document.querySelectorAll('body *')]
  .filter((el) => el.getBoundingClientRect().right > w + 1)
  .map((el) => `${el.tagName}.${[...el.classList].join('.')} → ${Math.round(el.getBoundingClientRect().right)}px`)
  .slice(0, 20);
```

Vistas a recorrer: Inicio · Hacienda (normal, con filtros abiertos y en modo selección) ·
Bajas · Ficha (macho, hembra, dado de baja, editando) · Alta · Lotes (lista y ficha,
también en "sacar del lote") · Masivos (las dos pestañas y el modal de revisión) ·
Agenda (con el modal) · Potreros (lista, ficha en sus tres pestañas, mapa) · Caja ·
Actividad · Mis Establecimientos · Mi Plan · Mi Cuenta. Y los modales: registrar evento,
dibujar croquis, nuevo movimiento, nueva tarea.

### Primer barrido (26/11): lo que ya se confirmó

Se midió cada vista del navbar a 360px (simulados limitando el ancho del contenido:
Chrome no achica la ventana por debajo de 434) y Hacienda a 774px (escritorio angosto,
justo arriba del corte de 48em).

| Dónde | Qué | Estado |
|---|---|---|
| `components/Lotes/VistaFichaLote.tsx:134` | "Llevar a Masivos" + "Agregar animales" en `nowrap` | **ARREGLADO**: en el celular van apiladas y a lo ancho; en escritorio se parten |
| `views/HaciendaView.tsx` (encabezado) | Seleccionar · Nuevo animal · Generar Excel | **ARREGLADO**: hasta 62em usa el encabezado compacto (menú "⋯" + alta a lo ancho) |
| `views/HaciendaView.tsx:499` | barra de selección de **escritorio**: 4 botones en `nowrap` | **ARREGLADO**: hasta 62em, menú "Acciones"; arriba de eso, el grupo se parte |
| `components/ListadoCaballos.tsx` (filas) | renglón de 7 columnas en 430–660px | **ARREGLADO**: hasta 62em la lista va en tarjetas, y la línea del buscador en su forma compacta. Prop nueva `enTarjetas`, que Masivos pasa siempre: ahí la lista mide 7/12 de la pantalla y en escritorio el renglón quedaba ilegible ("LAC eva…", el chip partido, los badges reducidos a puntos) |
| `components/ListadoCaballos.tsx` (filas, >62em) | a 1120px de ventana (~790px de lista) los badges se cortan en "ENF…" | **PENDIENTE, ya pasaba antes**: el renglón necesita más de ~900px. Decidir si el corte a tarjetas sube a 75em o si se le saca una columna al renglón |
| `views/AgendaView.tsx` (tira de días) | 7 días + 2 flechas de 44px | **CONFIRMADO a 360**: la flecha "Semana siguiente" queda afuera de la tira. Y la tarjeta de la tarea queda apretada entre la casilla y los dos íconos ("Vencida hace 88 días" en dos renglones). Lo resuelve el rediseño (sección 4) |
| `components/Lotes/VistaFichaLote.tsx:169` | "Sacar del lote" + "Cancelar" en `nowrap` | pasó a `wrap` por las dudas; sin probar (hace falta un lote con animales) |
| `components/CroquisCaballo.tsx:462` | Deshacer + Borrar todo con `ml="auto"` en `nowrap` | sin probar |
| Caja (gráfico) | un texto del eje sale 6px | menor: la tarjeta lo recorta |
| Mi Plan | círculo decorativo con `right: -80px` | falso positivo: la tarjeta lo recorta |
| Inicio · Hacienda · Bajas · Lotes · Potreros · Actividad · Mis Establecimientos | — | sin desborde a 360 |

Falta: los modales (registrar evento, nuevo movimiento, nueva tarea, dibujar croquis), la
ficha de un potrero en sus tres pestañas, el mapa, Mi Cuenta, y todo a 774px salvo
Hacienda y la ficha.

**Regla para que no vuelva a pasar** (para sumar a CLAUDE.md cuando se cierre esta
fase): *un `Group wrap="nowrap"` con dos o más botones necesita una de dos cosas: un
corte por ancho (`useMediaQuery`) o el motivo escrito de por qué siempre entra.* Es el
mismo patrón tres veces en tres pantallas.

---

## 3 · Errores de diseño y consistencia

Salen de leer el código y de correr el localizador mecánico de RodeoControl
(`/home/gg/ggc/.claude/skills/auditoria-ui/consultas/mecanicos.mjs`, que funciona tal
cual sobre los `.tsx` de acá). Son **candidatos**: cada uno se confirma leyendo el código
de alrededor, porque varios tienen un comentario que justifica la excepción.

### 3.1 Alta prioridad (rompen una regla escrita del proyecto)

1. **Borrar una tarea no pide confirmación** (`AgendaView.tsx:280,702`). La regla 1.2 de
   la skill de diseño exige un `Modal` con dos botones explícitos para lo destructivo. Es
   además un tacho de 44px pegado al lápiz de editar, con 4px de separación (M3).
2. **El error crudo de la base llega a la pantalla (M11), en 7 lugares**:
   `FichaCaballoView.tsx` (guardar edición, el caso del "violates check constraint" que
   CLAUDE.md ya documenta), `MiCuentaView.tsx:145,174,192`, `LoginView.tsx:51,83` y
   `NuevaPasswordView.tsx:48`. Hace falta un `mensajeDeError(error)` en `formato.ts` que
   traduzca los casos conocidos y caiga en "No se pudo guardar. Probá de nuevo" con el
   detalle en la consola.
3. **Íconos de acción solos (M1)** — la regla 1.1 dice que ninguno va solo:
   Agenda (lápiz y tacho de cada tarea, flechas de la tira de días), Hacienda
   (`:336` y `:490`). La campana y el selector de color del croquis son excepciones
   razonables: documentarlas.
4. **El nombre del tipo de evento crudo en Agenda e Inicio**: ya está anotado en
   CLAUDE.md como pendiente ("Falta pasar por ahí Agenda e Inicio"). En la Agenda es
   peor: `agenda.tipo` es **texto libre**, así que no hay etiqueta que poner. Se resuelve
   con el rediseño (sección 4).

### 3.2 Media

5. **Modales con datos que se cierran tocando afuera (M9), 16 candidatos.** Los que
   importan: registrar evento (ficha), nueva tarea, nuevo movimiento, revisión de
   Masivos. Tocar el fondo por error con medio formulario escrito lo pierde entero.
   RodeoControl usa `closeOnClickOutside={!hayAlgoEscrito}`.
6. **Formularios en modal que no van a pantalla completa en el celular.** RodeoControl
   pone `fullScreen={isMobile}` en todos los formularios. Acá lo tiene sólo el croquis.
   Registrar evento y nueva tarea en 360px quedan como una caja chica con el teclado
   tapando la mitad.
7. **Botones genéricos (M13), 12 candidatos:** "Guardar", "Borrar", "Eliminar", "Listo"
   sin decir qué guardan ni qué borran (Agenda, Caja, Mi Cuenta, Mis Establecimientos,
   Potreros). "Guardar tarea", "Borrar labor", "Eliminar *Haras 1*".
8. **Esperas sin texto (M12), 8 `<Loader>` sueltos.** Un spinner solo, con mala señal en
   el campo, no distingue "está cargando" de "se colgó". Hace falta un
   `<Cargando que="los animales" />` chico en `components/`.
9. **Menús de corrección de la ficha en escritorio: 26px de alto** (`compact-sm`). En el
   celular ya se arregló; en escritorio con mouse es tolerable, pero rompe el piso de
   44px escrito en la skill. Hay que decidir si va `size="sm"` en escritorio o se deja
   escrita la excepción.

### 3.3 Baja / consistencia

10. **Los títulos de las vistas no tienen el mismo tamaño**: `order={3}` en Lotes y
    Masivos, `order={4}` en Agenda, Caja, Potreros y Mis Establecimientos. Una sola
    regla, y mejor un `<EncabezadoVista titulo subtitulo acciones>` que además resuelva
    el celular de una vez. Hacienda y Potreros ya lo resuelven cada una a su manera:
    **ésa es la segunda repetición real** que pide la regla 2.6 para extraer.
11. **Placeholder como único label (M7), 24 candidatos.** La mayoría son buscadores y
    filtros con `aria-label` y el motivo escrito (CLAUDE.md lo decide así para Hacienda).
    Revisar sólo los que **no** son buscadores ni filtros.
12. **Rótulos de columna en versalitas `xs` (M4b)** en `ListadoCaballos.tsx:365,371`.
    Van en blanco sobre marino, así que el contraste está bien; dejar escrita la
    excepción o subirlos a `sm`.
13. **Abrir una ficha desde Masivos o desde un Lote vuelve a Hacienda.** `abrirFicha(id)`
    usa `'hacienda'` como origen por defecto, y Masivos se remonta al volver. Hay que
    **verificar si la selección armada se pierde**: si se pierde, mirar un animal en
    medio de la carga obliga a rearmar el grupo.

### 3.4 Adoptar el auditor de RodeoControl

`auditoria-ui` de RodeoControl tiene 13 chequeos mecánicos calibrados para el mismo
perfil de usuario (gente mayor, celular, a campo) y corre sin cambios sobre este código.
Propuesta: copiarlo a `scripts/auditar-ui.mjs`, ajustar los comentarios que nombran
archivos de RC y correrlo como los `verificar-*.ts`. Cuesta poco y es lo que encontró la
mitad de esta sección.

---

## 4 · Rediseño de la Agenda (con RodeoControl como base)

### 4.1 Qué tiene hoy CabalData
Tira de 7 días con flechas · buscador · selector de período (todas / hoy / semana) ·
casilla "sólo pendientes" · panel plegable de sanidad vencida · lista **plana** ordenada
por fecha, con encabezado por día y línea de tiempo · cada tarea con casilla, título,
badge de urgencia, `tipo` en texto libre, cuenta regresiva, animal, lápiz y tacho ·
modal de alta y edición (título, fecha, tipo libre, animal, "aviso previo (días)",
descripción).

**Problemas:**
- Para contestar lo que se viene a preguntar ("¿qué tengo atrasado y qué hay hoy?") hay
  que leer las fechas una por una: lo atrasado no se separa de lo que viene.
- Cuatro controles de filtro arriba (tira, buscador, período, casilla) **antes de la
  primera tarea**. En 360px la primera tarea arranca a media pantalla.
- La tira de días en el celular: 7 celdas de ~30px más dos flechas. Queda por debajo del
  piso de toque y repite lo que hace el selector de período.
- Las tareas hechas se mezclan con las pendientes cuando se destilda la casilla.
- Borrar no pide confirmación (3.1.1). Los íconos van solos (3.1.3).
- El `tipo` es texto libre: "Vacunación", "vacuna" y "Vac." son tres tipos distintos, y
  en pantalla se muestra crudo.
- El modal pide la fecha con un `type="date"`. La mayoría de las tareas son "hoy",
  "mañana" o "en una semana", y elegir eso en un almanaque son tres toques.
- "Aviso previo (días)" es un número que nadie sabe qué poner.

### 4.2 Qué toma de RodeoControl (`/home/gg/ggc/src/views/Agenda.tsx`, rediseño del 20/11/2026)

1. **Resumen de una línea debajo del título:** "2 atrasadas · 3 para hoy". Es
   el estado del día sin leer ninguna tarea, y no depende del buscador.
2. **Secciones por cercanía, no por fecha:** **Atrasadas** (rojo) · **Hoy** (naranja) ·
   **Mañana** · **Esta semana** · **Más adelante**, cada una con su conteo. La lógica va
   pura en `src/agenda.ts` (`agruparTareas(tareas, hoy)`), con su
   `scripts/verificar-agenda.ts`. Casos borde: la semana arranca el lunes
   (`lunesDeLaSemana()`), y el domingo es el borde que ya rompía.
3. **Tarjeta de tarea:** casilla grande · título · **fecha en palabras** ("Hoy", "Ayer",
   "Jue 27/11", con ícono y color según el tono) · descripción · abajo el **vínculo como
   botón** que lleva a la ficha ("Trueno ›") y un menú **"Opciones"** con texto: *Pasar a
   mañana* (o *un día más tarde* si todavía no venció) · *Cambiar fecha o editar* ·
   *Borrar*, con confirmación. Se acaban el lápiz y el tacho sueltos.
4. **"Hechas (N)" plegado al final**, de a 20, con tachado y fondo gris (nunca
   opacidad). Reemplaza a la casilla "sólo pendientes": lo hecho siempre está a un toque
   y nunca se mezcla con lo pendiente.
5. **Vacío que dice algo:** "Estás al día. No tenés tareas pendientes…".
6. **Buscador sólo cuando hace falta** (más de 8 tareas, o si ya hay algo escrito).
7. **Modal a pantalla completa en el celular**, con la fecha en **cuatro botones**: Hoy ·
   Mañana · En una semana · Otra fecha. El almanaque aparece sólo con "Otra fecha".
   `closeOnClickOutside` sólo si no hay nada escrito.
8. **"¿Es sobre algo en particular?"**: Nada · Un animal · Un potrero · Un lote.
   ⚠️ Necesita migración (`agenda.potrero_id`, `agenda.lote_id`, las dos `ON DELETE SET
   NULL`, con su RLS y sus grants explícitos según la regla de la 008). Si no se quiere
   migrar ahora, se arranca con "Nada / Un animal" y se deja el lugar.
9. **Aviso de "Tarea hecha" con Deshacer**: ya existe acá, se conserva.

### 4.3 Qué NO se copia, y por qué
- **Partos esperados agrupados**: en RC salen de un tacto masivo que mete una tarea por
  vaca. Acá un tacto no agenda nada todavía. Si algún día lo hace, ésa es la sección.
- **Pestaña Notas**: CabalData no tiene la tabla. Es una feature, no parte del rediseño.
- **El modo sin conexión** (`useLecturaConEspejo`, `NecesitaSenal`): esta app no lo
  tiene en ninguna pantalla.

### 4.4 Qué se conserva de CabalData
- **El panel de sanidad vencida**, plegado, arriba de las secciones. RC no lo tiene, y
  es lo que la agenda no sabe por sí misma ("lo que nadie se acordó de cargar").
- `urgenciaTarea()` / `colorUrgencia` / `labelUrgencia` siguen siendo la fuente del
  semáforo (CLAUDE.md). Las secciones se pintan con ellos, no con colores nuevos.
- El enlace al animal abre su ficha y la ficha vuelve a la Agenda.

### 4.5 Decisiones que son de Gero antes de arrancar
1. **¿Se va la tira de días?** Con las secciones y el selector de período queda repetida.
   Propuesta: sacarla. Lo que hacía, pararse en un día puntual, lo hace "Otra fecha" en
   el selector.
2. **`dias_anticipacion`**: con secciones (Hoy / Mañana / Esta semana) deja de ser lo que
   pinta de naranja. ¿Se saca del formulario y queda en 3 por defecto, o se reemplaza por
   un "Avisarme: el mismo día / un día antes / una semana antes"?
3. **`tipo`**: ¿pasa a un desplegable con los tipos de evento (`LABEL_EVENTO`) más
   "Otro", o se saca del todo? Con texto libre no se puede mostrar con su etiqueta ni
   filtrar.
4. **Vínculo a potrero y lote**: ¿se hace la migración ahora o en una segunda vuelta?

### 4.6 Otras pantallas para pasar por el mismo filtro después
En orden de cuánto se usan en el campo: **Inicio** (RC: `views/Inicio.tsx`, el resumen
del día) · **Caja** (RC: `views/Economia.tsx`) · **Mis Establecimientos** (RC:
`views/MisCampos.tsx`). Potreros ya se copió de RC el 20/08. Masivos y Lotes son
deliberadamente más simples que en RC (CLAUDE.md lo explica) y no hay que igualarlos.

---

## 5 · Orden de trabajo propuesto

| # | Qué | Tamaño |
|---|---|---|
| 1 | Barrido en el navegador (sección 2) y arreglo de lo que desborde | chico |
| 2 | 3.1: confirmación al borrar tareas, `mensajeDeError()`, íconos solos | chico |
| 3 | Rediseño de la Agenda (sección 4), después de que Gero cierre 4.5 | grande |
| 4 | 3.2: modales a pantalla completa y `closeOnClickOutside`, botones que dicen qué hacen, `<Cargando>` | mediano |
| 5 | `EncabezadoVista` + títulos parejos (3.3.10) | mediano |
| 6 | Copiar el auditor de RC a `scripts/` (3.4) | chico |
| 7 | Inicio, Caja y Mis Establecimientos contra RC (4.6) | a definir |

Cada paso cierra con `npx tsc -p tsconfig.app.json --noEmit`, `npm run lint` (sin errores
nuevos además de los dos de siempre) y una vuelta en el celular.

---

## 6 · Segunda tanda (26/11): Hacienda, Lotes y Agenda con el formato de RodeoControl

Pedido de Gero: "copiá el formato de RodeoControl" para Hacienda (con el Historial de
Bajas adentro, como Archivados), Lotes y Tareas, con libertad para diseñar.

**Hecho:**
- **Hacienda** — encabezado de RC (título + cantidad grande, Archivados · Excel ·
  Seleccionar · Nuevo animal), filtros a la vista con rótulo en escritorio y en una
  ventana en el celular, **tabla** (`Planilla` sin banda) desde 75em y tarjetas abajo,
  vacíos de RC. El Historial de Bajas dejó de ser destino del navbar: es
  **Archivados**, la misma vista con otro recorte, y su Excel se declara siempre como
  archivo. Se fueron las cuatro tarjetas de conteo de Bajas.
- **Lotes** — tarjetas con ubicación, cantidad y último evento (naranja si pasaron 30
  días o nunca hubo), buscador y orden por actividad, tarjeta punteada de "Nuevo lote".
  En la ficha: encabezado de RC, "Registrar evento al lote", editar y borrar en
  "Opciones", y el modo "Quitar" en rojo claro con instrucciones.
- **Agenda** — la sección 4 de este plan, con estas decisiones de la 4.5:
  1. **La tira de días se fue**, y también el selector de período y la casilla de
     pendientes: las secciones y "Hechas" plegadas los reemplazan.
  2. **"Aviso previo" se sacó del formulario**: las nuevas van con 3 días (el valor que
     ya tenían por defecto) y las viejas conservan el suyo al editarlas.
  3. **"Tipo" se sacó del formulario**: las tareas viejas que lo tienen lo siguen
     mostrando como etiqueta y lo conservan al editarlas.
  4. **Vínculo a potrero o lote: NO** — necesita migración; queda "¿Es sobre un animal?".

**Quedó pendiente de esta tanda:**
- Si se quiere el vínculo de tareas a potrero/lote (4.5.4), es una migración
  (`agenda.potrero_id`, `agenda.lote_id`, `ON DELETE SET NULL`, RLS y grants).
- `DIAS_SIN_EVENTOS_LOTE` (30) es un supuesto, como los plazos de sanidad.
- No se probó un lote CON animales en el navegador: el campo de prueba no tiene ninguno
  asignado y no se tocaron datos para probarlo.
