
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
- **Se tocó CLAUDE.md**: cinco reglas nuevas (perfil en `user_metadata`,
  `nombreParaMostrar`, contraseña por mail, la config de Redirect URLs y el
  aviso del cambio de email) y la línea de `useAuth` en la estructura.
