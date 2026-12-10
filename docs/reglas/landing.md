# Landing pública (`public/inicio/`)

> Reglas vigentes, con la misma fuerza que CLAUDE.md. Antes de tocar `public/inicio/index.html`,
> el `<script>` de salto de `index.html` o la marca `cd_cerro_sesion` de `useAuth`.

- **Es HTML estático aparte de `src/`** (patrón de RodeoControl, `ggc/public/inicio/`): no entra
  al bundle, carga al instante con mala señal y la indexa Google. No usa React ni Mantine; los
  colores son los de `theme.ts` copiados como variables CSS.
- **El salto vive en `index.html`**: quien entra a la raíz SIN sesión guardada va a `/inicio/`.
  La URL es `/inicio/` también en localhost, nunca `/inicio/index.html`: el plugin
  `landingSinIndex` de `vite.config.ts` le enseña esa ruta al dev server de Vite.
  Ninguna condición es opcional — sin la del hash, el link de confirmar cuenta o de recuperar
  contraseña cae en la landing y el usuario queda a pie; sin la de `?ingresar`/`?registro`, los
  botones de la landing rebotan para siempre; sin la de `standalone`, la app instalada abre
  propaganda.
- **`/inicio` es SÓLO de la landing**: por eso el Inicio de la app vive en `/panel` (`src/rutas.ts`)
  y el rewrite de `vercel.json` (todo a `index.html` para que el F5 en `/hacienda` ande) la deja
  afuera.
- **"Ingresar" es `/?ingresar` y "Probar gratis" es `/?registro`**, parámetros y no rutas: así
  no dependen de rewrites del servidor. `LoginView` arranca en el registro con `?registro`.
- **El panel del login usa la MISMA foto y la misma frase que la portada** ("Cada caballo, con
  toda su historia.", la segunda mitad en suela), con un velo petróleo parejo —no lateral: ahí el
  texto va centrado—. Si se cambia la foto o la frase de la portada, se cambian también en
  `LoginView` (`FOTO`). El login ya no repite qué hace la app: eso es de la landing.
- **Del login se vuelve a la landing** con el link "Volver a la página de CabalData" del panel
  (`URL_LANDING` en `LoginView`): en la app instalada no hay botón de atrás del navegador.
- **Quien cerró sesión vuelve al login, no a la landing**: `signOut` escribe `cd_cerro_sesion`
  en `localStorage` y `signIn` la borra.
- **SIN PRECIOS en la landing.** `planes.precio_mensual` es la única fuente
  ([suscripcion.md](suscripcion.md)) y la página no puede leer la base (`anon` no tiene nada en
  `public`): un monto copiado acá queda viejo el día que cambie la tabla. Dice que se ven en
  Mi Plan o por WhatsApp.
- **Ninguna promesa que la app no cumpla.** CabalData NO anda sin señal, no importa planillas y
  no tiene login con Google: eso es de RodeoControl y no se copia con el resto. Una función nueva
  se suma a la landing recién cuando está hecha.
- **La portada lleva UNA foto de fondo** (caballo en el campo, de Lucas Vidart, licencia
  Unsplash: uso comercial libre). Autor, enlace y licencia están anotados en el comentario
  del `<head>`; el crédito NO se muestra en la página (la licencia no lo exige y Gero
  lo sacó). Toda foto nueva entra igual: con
  su licencia anotada, o no entra.
- **El texto de la portada se tiene que leer sobre la foto**: por eso lleva un degradé
  petróleo encima, casi opaco a la izquierda (donde va el texto) y transparente a la derecha
  (donde está el caballo). En el celular el texto ocupa todo el ancho y el degradé pasa a ser
  parejo. Si se cambia la foto, se revisa que el cielo claro no quede detrás del texto.
- **Las maquetas de la app (hacienda en la compu y ficha en el celular) van en "Así se ve"**,
  la sección que sigue a la portada. Son HTML con datos de ejemplo, no capturas. Salieron de la
  portada porque iban a tapar al caballo.
- **WhatsApp, mail e Instagram son los de `src/pago.ts`**, repetidos a mano (la landing no importa módulos):
  si cambian allá, se cambian acá.
- **En la computadora, una sección = una pantalla** (desde 980px): `min-height: calc(100svh - 75px)`
  —el alto de la ventana menos el encabezado— con el contenido centrado y `scroll-snap` en
  `proximity`. Es `min-height` y no `height`: en una pantalla muy baja la sección crece antes que
  cortar contenido. Por debajo de 880px de alto el aire se achica para que sigan entrando. En el
  celular no se fuerza: las secciones son más largas que la pantalla y quedarían huecos. Una
  sección nueva va con la clase `seccion` y entra sola en la regla.
- **Títulos en Archivo ancha (115%) y pesada; el cuerpo en Public Sans**, la misma de la app. Se
  descartó una serif en cursiva (Fraunces): es la cara de landing genérica que no dice nada del
  campo.
