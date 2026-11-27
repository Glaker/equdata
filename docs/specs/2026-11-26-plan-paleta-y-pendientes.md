# Plan: paleta petróleo + pendientes del repaso de UI

**Fecha:** 26/11/2026 · **Pedido de:** Gero · **Estado:** fases 1 a 5 ejecutadas y recorridas en el navegador el 27/11/2026; fase 6: hechos 6.1, 6.3, 6.4, 6.5 y 6.8 (27/11/2026); faltan 6.2, 6.6 y 6.7, que dependen de Gero

Gero eligió la **propuesta B** de la paleta: "me parece mejor color que el azul
apagado". El diagnóstico y la comparación están en
`docs/specs/2026-11-26-repaso-ui-mobile.md` §7, y la muestra visual en
https://claude.ai/artifact/YN2eg72Hha4DBRP2AQtFDs.

Este plan está escrito para ejecutarse **sin volver a investigar**. Los valores ya
están medidos y las decisiones ya están tomadas. Si algo del código no coincide con
lo que dice acá, gana el código, y la diferencia se anota al final de este archivo.

**Reglas para quien lo ejecute:**
- Cada fase cierra con `npx tsc -p tsconfig.app.json --noEmit`, `npm run lint` (sólo
  los 2 errores de siempre), `npm run build` y `node scripts/auditar-ui.mjs` (M11 y
  M12 en cero).
- Commit por fase, **sin `Co-Authored-By`**. Push sólo si Gero lo pide.
- No se toca la base de datos en ninguna fase salvo la 6, que es opcional y pide permiso.

---

## Fase 1 · El theme a su propio archivo (sin cambiar ningún color)

1. Crear `src/theme.ts` y mover ahí todo lo que hoy está en `src/main.tsx` entre
   `type ExtendedCustomColors` y el `createTheme(...)` incluido: las escalas, el
   `declare module` y el `theme`. Exportar `theme`.
2. `main.tsx` importa `{ theme }` de `./theme`.
3. Verificar que la app se ve **igual**. Esta fase no cambia nada visible: sirve para
   que el diff de la fase 2 sea sólo de colores.

## Fase 2 · Las escalas nuevas

En `src/theme.ts`. Todas tienen el tono que se usa en el **índice 6** (`primaryShade`
queda en 6) y fueron medidas contra blanco.

```ts
// Marca. El 7 es el color del logo (#22515a).
const PETROLEO: MantineColorsTuple = [
  '#eef5f6', '#d5e6e9', '#abcdd3', '#7fb1b9', '#56939d',
  '#357782', '#255f69', '#22515a', '#1a3f46', '#112b30',
]; // 6: 7,2:1 con texto blanco · 6 sobre su .0: 6,5:1

// Acento: el filo, las separadoras y el hover de las planillas. Reemplaza al
// dorado en ese papel.
const SUELA: MantineColorsTuple = [
  '#fbf5ee', '#f3e4d2', '#e6c9a5', '#d8ab78', '#c08a4a',
  '#a8733a', '#8c5d2e', '#714a25', '#57391c', '#3d2814',
]; // 4 = el filo (decorativo: 3,8:1 sobre petroleo.8, piso de gráficos 3:1)
   // 6: 5,6:1, el tono para TEXTO color suela

// Verde de campo, SÓLO semántico: al día, activo, ingreso, potrero, "hecha".
const VERDE: MantineColorsTuple = [
  '#edf7f0', '#d4ecda', '#a9d8b5', '#7cc28f', '#52a96a',
  '#3a8f53', '#2b7a43', '#226338', '#1a4d2b', '#12361e',
]; // 6: 5,3:1

// Dorado: se queda SÓLO para la estrella de favoritos, el cultivo del potrero y
// las familias de eventos que ya lo usan. Escala corregida: los oscuros van al
// ámbar y no al oliva.
const DORADO: MantineColorsTuple = [
  '#fdf8e8', '#f8ecc2', '#f0db8e', '#e5c75c', '#D4AF37',
  '#b8922a', '#94701a', '#75561a', '#5a4116', '#3f2e10',
];

// Estado. Copiadas de RodeoControl (/home/gg/ggc/src/theme.ts), ya medidas allá.
const ROJO: MantineColorsTuple = ['#f9f2f2','#f1e0e0','#e3c0c0','#d7a3a3','#cb8989','#b75b5b','#a32d2d','#8c2727','#752020','#5f1a1a']; // 7,1:1
const NARANJA: MantineColorsTuple = ['#fbf3f0','#f5e2da','#eac5b6','#e0a994','#d89276','#c86741','#b93c0b','#9f3409','#852b08','#6b2306']; // 5,7:1
const AZUL: MantineColorsTuple = ['#f1f6fa','#dce8f2','#bad1e6','#99bbda','#7ea8d0','#4b86bd','#1864ab','#155693','#11487b','#0e3a63']; // 6,1:1
const AMBAR: MantineColorsTuple = ['#fbf5e6','#f5e6c4','#ecd193','#e2bb62','#d9a83a','#b07b0a','#8a5a00','#744b00','#5e3d00','#4a3000']; // 5,9:1
// Propia: lote y reproducción.
const UVA: MantineColorsTuple = ['#f7f1f9','#ecdcf1','#d8b8e2','#c293d2','#ab70c0','#9150a8','#7a3a91','#66307a','#522763','#3e1d4b']; // 7,4:1
```

En el `createTheme`:
- `primaryColor: 'petroleo'`, `primaryShade: { light: 6, dark: 7 }` (como hoy).
- `colors: { petroleo: PETROLEO, suela: SUELA, verde: VERDE, dorado: DORADO, ambar: AMBAR,
  red: ROJO, orange: NARANJA, blue: AZUL, grape: UVA }`. **Se reemplazan por nombre**
  `red`, `orange`, `blue` y `grape`, como hace RC: así el próximo `color="red"` que
  alguien escriba sale legible sin que nada lo avise.
- `ExtendedCustomColors` pasa a `'petroleo' | 'suela' | 'verde' | 'dorado' | 'ambar'`.
  `marino` **desaparece**: si queda un uso suelto, tsc no lo ve (son strings), por eso
  la fase 3 lo busca con grep.

**`dimmed` y variantes** (copiar el patrón de RC, `resolverVariables` +
`TONOS_VARIANTE` en `/home/gg/ggc/src/theme.ts`, y pasarlo como
`cssVariablesResolver` al `MantineProvider` de `main.tsx`):
- `--mantine-color-dimmed: #5c636a` (6,1:1 sobre blanco, 5,5 sobre `petroleo.0`).
- `TONOS_VARIANTE`: `gray` → todo al 7 (hover 8); `yellow` → `ambar.6`; `dorado` →
  `light`/`text` al 7; `teal`, `cyan`, `lime`, `violet`, `pink`, `indigo` → los de RC
  tal cual.

**Lienzo:** exportar `LIENZO = '#f2f5f5'` desde `theme.ts` y usarlo en el
`AppShell.Main` (`App.tsx`), que hoy va en `gray.0`. No se pisa `gray.0`: se usa en
13 lugares como tinte, no como lienzo.

## Fase 3 · `marino` → `petroleo`, `dorado` de acento → `suela`

Hay **78 usos** de `marino` en `src/`. La regla general es `marino.N` → `petroleo.N`
y `marino-N` → `petroleo-N`. **Pero la escala nueva es más clara en el 6** (luz 28%
contra 24%), así que lo que es **cromo oscuro** baja dos tonos. Estos van a mano,
**antes** del reemplazo general:

| Dónde | Hoy | Pasa a |
|---|---|---|
| `App.tsx:277` header | `marino.6` | `petroleo.8` |
| `App.tsx:408` navbar | `marino.7` | `petroleo.9` |
| `App.tsx:455` footer del celular | `marino.7` | `petroleo.9` |
| `BottomNav.tsx:118-119` panel "Más" | `marino-7` | `petroleo-9` |
| `LoginView.tsx:106` panel de la marca | `marino.6` | `petroleo.8` |
| `Planilla.tsx:75` banda del título | `marino.7` | `petroleo.8` |
| `Planilla.module.css:21` rótulos de columna | `marino-6` | `petroleo-7` |
| `AvatarUsuario.tsx:31` | `marino-6` | `petroleo-7` |

Después, el reemplazo general (`marino` → `petroleo` en `.ts`, `.tsx` y `.css` de
`src/`), y revisar con `grep -rn marino src` que no quede ninguno. Los comentarios que
digan "marino" se actualizan.

**El dorado como ACENTO pasa a suela.** Estos van a `suela`, con el mismo número:
- `Planilla.module.css:31` (filo, `dorado-4`) y `:48` (hover, `dorado-0`).
- `HaciendaView.tsx:60` `BORDE_DORADO` → renombrar a `BORDE_SUELA`.
- `navegacion.ts:204` `NAV_ACENTO = '#D4AF37'` → `'#c08a4a'`. Lo usan el sidebar, la
  barra de mobile, el header y `LogoCabalData`.
- `MapaPotreros.tsx:215-217`, el trazo de dibujo `#D4AF37` → `#c08a4a`.
- `CroquisCaballo.tsx:440`, el anillo del color elegido (`dorado-5`) → `suela-5`.
- `MiPlanView.tsx:424, 450, 453` (`Aviso` y la tarjeta del plan) → `suela`.

**Se quedan en `dorado`:** la estrella de favoritos (`ListadoCaballos.tsx` 299, 307,
340, 636, 875), el badge del cultivo (`VistaPotreros.tsx:252`, `VistaFichaPotrero.tsx`
317, 449, 805), `ActividadView.tsx:68` (`CAJA`) y `FichaCaballoView.tsx` 152 y 186.

**Hex sueltos que NO se tocan:** `COLORES_CROQUIS` en `croquis.ts` (`#2C3E50`,
`#0F766E`, …). Son colores de dibujo que quedan guardados en el jsonb de cada croquis,
y cambiarlos haría que una marca vieja no coincida con ninguna opción del selector.
Sí se actualiza el comentario de `LogoCabalData.tsx:34` y el `'#2C3E50'` de la línea
71, que pasa a `'#22515a'`: es el color del logo sobre fondo claro, y ahora coincide
con la marca.

## Fase 4 · El verde deja de ser marca

Con la escala nueva, `verde` ya es un verde de campo. Casi todos sus usos son
semánticos y quedan como están: notificaciones de éxito, ingresos, potrero, ACTIVO,
"hecha", sanidad al día. Hay que cambiar **sólo los que son decoración**:
- `HaciendaView.tsx` (`TituloVista`, `colorCifra="verde.7"`, el conteo de "Hacienda
  Activa 24 animales") → `petroleo.6`.
- El rol VETERINARIO en `types.ts` (el mapa de colores de roles, cerca de la 802:
  `DUENO: 'marino'`, `VETERINARIO: 'verde'`) → `DUENO: 'petroleo'`,
  `VETERINARIO: 'suela'`.
- `InicioView.tsx:370` `color="blue"` y `:638` `color="teal"`, y
  `FichaCaballoView.tsx:191` `color: 'violet'`: leer qué son y pasarlos a la escala que
  corresponda por significado (azul = manejo e información, uva = reproducción,
  verde = al día). Si no tienen significado, `petroleo`.

## Fase 5 · Verificación de contraste y documentación

1. `scripts/verificar-contraste.ts`: copiar `/home/gg/ggc/scripts/check-contraste-tonos.ts`,
   apuntarlo a `src/theme.ts` y agregar estos pares, que son los que se midieron acá:
   blanco sobre el 6 de `petroleo`, `verde`, `red`, `orange`, `blue`, `grape`; el 6
   sobre su propio 0 (badges `light`); `dimmed` sobre blanco, sobre `LIENZO` y sobre
   `petroleo.0`; `suela.6` sobre blanco. Todos ≥ 4,5. Sumarlo a la lista de Comandos
   de CLAUDE.md.
2. Recorrer en el navegador, a 1440 y a 360: Inicio, Hacienda (tabla, filtros,
   selección, Archivados), ficha de un animal, Lotes, Masivos, Agenda, Potreros (lista,
   ficha y mapa), Caja, Actividad (y su PDF, que es en gris), Mi Plan, Mi cuenta,
   login. Mirar sobre todo: el filo suela contra el header, la estrella de favoritos y
   los badges de estado.
3. **Los tonos escritos a mano quedan más oscuros desde el 7 en las escalas nuevas.**
   Revisar cada uno: `red.7` (×11), `red.8` (×4), `red.9` (×3, incluido el botón de PDF
   de Actividad con su `BORDO`), `orange.8/9` (×4), `grape.7/8` (×3), `blue.7/8`,
   `teal.8`, `verde.7` (×13), `verde.9` (×2). Lo que hoy es `red.9` para que pase, ahora
   es `red.6`. `gray.7` no cambia.
4. CLAUDE.md:
   - Cambiar "marino" por "petróleo" y "dorado" por "suela" donde hablan de la marca.
     Son muchas reglas: el header, la planilla, el logo, el login y "el dorado se usa
     como filo".
   - Reescribir la regla del `dimmed`, que hoy dice "sólo sobre blanco" y ya no aplica.
   - Agregar la regla de roles: **petróleo** = marca, **suela** = filo y acento,
     **verde / rojo / naranja** = estado, **uva** = lote y reproducción, **azul** =
     manejo e información, **dorado** = favoritos y cultivo.
   - En la skill `.claude/skills/equdata-diseno-y-estructura/SKILL.md` (1.5 y 1.8), el
     `#D4AF37` y el marino.
5. Actualizar `MEMORY` si cambió algo que valga recordar entre sesiones.

---

## Fase 6 · Pendientes del repaso (cada uno es independiente)

En el orden en que conviene hacerlos.

### 6.1 Masivos: ¿se pierde la selección al abrir una ficha? (repaso §3.3.13)
Armar un grupo en Masivos, abrir la ficha de un animal (si se puede desde ahí) y
volver. Si la selección se pierde: `abrirFicha(id, 'masivos')` como origen, y la
selección de Masivos tiene que sobrevivir al desmontaje. Hoy vive en `App.tsx` como
"los marcados que llegan desde Hacienda": ver si alcanza con conservarla ahí mismo.

### 6.2 Inicio, Caja y Mis Establecimientos contra RodeoControl (repaso §4.6)
Mismo procedimiento que Hacienda, Lotes y Agenda: leer la vista de RC (`views/Inicio.tsx`,
`views/Economia.tsx`, `views/MisCampos.tsx` en `/home/gg/ggc/src`), anotar qué
conviene copiar y qué no, y con qué motivo. **Pedir el visto bueno de Gero antes de
rediseñar**: Inicio tiene muchas decisiones escritas en CLAUDE.md, como las dos
columnas, el orden en el celular y lo plegable a 62em.

### 6.3 Botones compactos en las tablas de la ficha del potrero
`auditar-ui` marca M2b en `VistaFichaPotrero.tsx` 826, 834, 1005 y 1013: "Editar" y
"Borrar" en `compact-sm` (~26px) dentro de las filas de labores y parcelas. Pasarlos a
`size="sm"`, o a un menú "Opciones" por fila como en la Agenda. También el `Select` en
`xs` de la línea 562.

### 6.4 `colorEvento` duplicado en la ficha
`FichaCaballoView.tsx:150` tiene su propio mapa de tipo de evento → color, aparte de
`COLOR_POR_ETIQUETA` de `types.ts`. CLAUDE.md dice que el color de un evento tiene una
sola fuente. Unificarlo, y si los dos mapas dicen cosas distintas, gana el de `types.ts`.

### 6.5 `COLOR_CATEGORIA` en la familia nueva
Los diez colores del gráfico de categorías son los saturados de Mantine. Después de
la fase 4, llevarlos a tonos de la paleta nueva y **volver a correr
`verificar-colores.ts`**, que valida que se distingan con daltonismo. Si no pasa, se
quedan como están: distinguirse es más importante que combinar.

### 6.6 Probar un lote CON animales
Nunca se probó en el navegador: no había ninguno asignado. Pedirle a Gero que asigne
dos o tres animales a un lote desde la app, o que autorice hacerlo, porque es su base
real. Después probar la tarjeta del lote (ubicación, último evento), la ficha, "Quitar"
y "Registrar evento al lote".

### 6.7 Supuestos a confirmar con Gero
- `DIAS_SIN_EVENTOS_LOTE = 30` (`src/lotes.ts`): a partir de cuántos días sin eventos
  un lote se pinta en naranja.
- ¿Las tareas tienen que poder vincularse a un potrero o a un lote? Es la migración
  `agenda.potrero_id` / `agenda.lote_id`, con `ON DELETE SET NULL`, RLS y grants
  explícitos (regla de la 008), y el "¿Es sobre algo en particular?" de la Agenda pasa
  a Nada / Un animal / Un potrero / Un lote. **Sólo si Gero dice que sí**, y la
  migración se aplica con su permiso.

### 6.8 Restos chicos del auditor
- Documentar como excepciones, en el comentario del lugar, los íconos sin texto que se
  quedan: la campana, la cuenta del header y el cuadrado de ordenar del celular.
- M7 (16): revisar sólo los que **no** son buscadores ni filtros.
- CLAUDE.md todavía dice "Falta pasar por ahí Agenda e Inicio" (`LABEL_EVENTO`).
  Verificar si Inicio sigue mostrando `t.tipo` crudo y corregirlo, o sacar la frase.

---

## Diferencias encontradas al ejecutar

- **Fases 2, 3 y 4 en un solo commit.** Con la 2 sola, `marino` desaparece del theme y la app queda sin color de marca: no hay commit intermedio que se pueda mirar.
- **`teal` no pasaba** con el `{ light: 'teal.7' }` de RC (2,8:1): en RC `teal` es la escala de marca, acá sigue siendo el de Mantine. Se usa sólo en la calificación A; todas sus variantes van a `teal.9` (5,0:1).
- **`grape` no lleva entrada en `TONOS_VARIANTE`**: acá se reemplaza por `UVA`, cuyo 6 ya pasa.
- **`lime` va a `verde.7`** (en RC iba a su `agro.7`). Lo usa la calificación B.
- **Fase 4, por significado:** el pie de los paneles de Inicio (`blue`) y el panel "Última actividad" (`teal`) pasaron a `petroleo`, porque no tenían significado; "Próxima tarea" en el resumen de la ficha (`violet`) pasó a `blue`, que es información; el `vigente` de la suscripción pasó de `teal` a `verde` (al día).
- **Fase 5.3:** todos los `red/orange/grape/blue` de 7 a 9 escritos a mano pasaron al 6, incluido `TONO_NUMERO` de Inicio. Los `verde.7/9` quedan: la escala nueva tiene los oscuros parecidos a la anterior. El `BORDO` de Actividad ya no existía.
- **El lienzo también va en el login y en la contraseña nueva**, que usaban `gray.0` como lienzo.
- **5.2, el recorrido:** se miraron todas las vistas a 1440 y a 500 (Chrome no achica la ventana a menos de 500px). Hubo un solo arreglo: "Nuevo animal" en el banner de Inicio iba en `petroleo.6` sobre un banner `petroleo.8→7` y se fundía con el fondo. En escritorio pasa a `petroleo.5` (5:1 con blanco).
- La variable CSS `--dorado-filo` del login pasó a llamarse `--filo`.
- **6.1:** no hace falta cambiar nada. En Masivos la lista está siempre en modo selección, así que tocar un animal lo marca y nunca abre la ficha: la selección no se puede perder por ese camino.
- **6.3:** los "Editar · Borrar" de las tablas de labores y parcelas y el selector de parcela pasaron de compactos (`compact-sm` y `xs`) a `sm` (36px). Quedan en filas, sin menú: son tablas de escritorio y el contexto lo da la fila.
- **6.4:** se borró `colorEvento` de la ficha y ahora usa `colorActividad()`. Los dos mapas no coincidían: la vacunación iba en verde en la ficha y en azul en el registro, y la preñez en dorado y en uva. Ganó el de `types.ts`.
- **6.5:** sí pasó. Los diez colores salen de las escalas de `theme.ts` y la peor separación es ΔE 14,5 (el mínimo es 8). La combinación salió de una búsqueda exhaustiva con un rango de tonos por categoría.
- **6.8:** se comentaron como excepciones la cuenta del header y el botón de ordenar del celular (la campana ya tenía su comentario). De los M7, el único que no es buscador ni filtro es el Textarea de observaciones del alta, que ya estaba justificado. El tipo de tarea en crudo se arregló con `textoTipoTarea()` en `formato.ts`, que usan Inicio, la Agenda y el buscador de la Agenda.
