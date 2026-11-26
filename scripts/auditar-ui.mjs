#!/usr/bin/env node
/* Localizador de candidatos mecanicos (M1-M13) de UI. Copiado del auditor de
 * RodeoControl (`/home/gg/ggc/.claude/skills/auditoria-ui/consultas/mecanicos.mjs`)
 * y ajustado a CabalData: la escala tipografica, los tamaños por defecto del theme
 * (`src/main.tsx`), el piso de toque de 44px (aca no hay un piso CSS que rescate
 * nada en el celular, como en RC) y los nombres de las paletas propias.
 *
 * NO dicta veredictos: marca donde un chequeo PUEDE estar cayendo. Cada linea se
 * confirma leyendo el codigo alrededor; un comentario que explique el POR QUE
 * cancela el hallazgo. La columna `com` dice si hay un comentario en las ~25
 * lineas de arriba.
 *
 * Los chequeos:
 *   M1  icono de accion sin texto          M7  placeholder como unico label
 *   M2  algo clickeable sin alto conocido  M7b campo numerico que abre el teclado de letras
 *   M2b alto forzado por debajo de 44px    M8  gesto oculto (doble click, swipe)
 *   M3  dos tocables a menos de 8px        M9  modal que se cierra tocando afuera
 *   M3b casilla sin label propio           M11 error crudo de la base en pantalla
 *   M4  texto por debajo de 14px           M12 espera sin texto
 *   M4b versalitas + gris + xs             M13 boton que no dice que hace
 *   M5  color como unico portador
 *
 * Uso:
 *   node scripts/auditar-ui.mjs                          # toda la app, resumen por archivo
 *   node scripts/auditar-ui.mjs src/views/HaciendaView.tsx
 *   node scripts/auditar-ui.mjs src/views/InicioView.tsx --inventario
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const file = process.argv.slice(2).find((a) => !a.startsWith('--'));
const INV = process.argv.includes('--inventario');

/* Sin archivo: recorre toda la UI y resume. Cada archivo corre aparte, en su propio
 * proceso, para que el analisis de uno no herede el estado del anterior. */
if (!file) {
  const todos = [];
  const recorrer = (dir) => {
    for (const n of readdirSync(dir)) {
      const p = join(dir, n);
      if (statSync(p).isDirectory()) recorrer(p);
      else if (p.endsWith('.tsx')) todos.push(p);
    }
  };
  recorrer('src');
  const total = {};
  for (const f of todos.sort()) {
    const out = execFileSync(process.execPath, [process.argv[1], f, '--resumen']).toString().trim();
    if (!out) continue;
    console.log(`${f.padEnd(48)} ${out}`);
    for (const par of out.split(' ')) { const [id, n] = par.split('='); total[id] = (total[id] || 0) + Number(n); }
  }
  console.log('\nTotal:', Object.entries(total).map(([k, v]) => `${k}=${v}`).join(' ') || 'sin candidatos');
  console.log('Detalle de un archivo: node scripts/auditar-ui.mjs <archivo.tsx>\n');
  process.exit(0);
}
const RESUMEN = process.argv.includes('--resumen');
const src = readFileSync(file, 'utf8');
const lineaDe = (i) => src.slice(0, i).split('\n').length;

/* ---- tokenizado crudo de tags JSX (soporta multilinea, comillas y {} anidadas) ---- */
const tags = [];
for (let i = 0; i < src.length; i++) {
  if (src[i] !== '<') continue;
  const m = /^<([A-Z][A-Za-z0-9_.]*)/.exec(src.slice(i, i + 60));
  if (!m) continue;
  let j = i + m[0].length, depth = 0, q = null;
  for (; j < src.length; j++) {
    const c = src[j];
    if (q) { if (c === q && src[j - 1] !== '\\') q = null; continue; }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if (c === '{') depth++;
    else if (c === '}') depth--;
    else if (c === '>' && depth === 0) break;
  }
  if (j >= src.length) continue;
  const attrs = src.slice(i + m[0].length, j);
  const self = src[j - 1] === '/';
  let inner = null;
  if (!self) {
    const close = src.indexOf(`</${m[1]}>`, j);
    if (close !== -1 && close - j < 4000) inner = src.slice(j + 1, close);
  }
  tags.push({ name: m[1], attrs, self, inner, i, linea: lineaDe(i) });
  i = j;
}

/* ---- comentarios: para la regla de excepciones documentadas ---- */
const lineasComentadas = new Set();
src.split('\n').forEach((l, n) => { if (/(\/\/|\/\*|\*)\s*\S/.test(l.trim())) lineasComentadas.add(n + 1); });
const tieneComentarioCerca = (ln) => {
  for (let k = ln; k > ln - 25 && k > 0; k--) if (lineasComentadas.has(k)) return true;
  return false;
};

const hall = [];
const push = (id, t, detalle) => hall.push({ id, linea: t.linea, tag: t.name, detalle, com: tieneComentarioCerca(t.linea) });
/* Los atributos se leen SIN el JSX anidado: `leftSection={<IconPlus size={18}/>}` tiene su
 * propio `size` y sin limpiarlo el alto del boton se leia como 18px. */
const limpio = (a) => a.replace(/<[A-Z][^>]*\/?>/g, '<_/>');
const attr = (t, n) => { const r = new RegExp(`(^|\\s)${n}\\s*=\\s*(\\{[^}]*\\}|"[^"]*"|'[^']*')`).exec(limpio(t.attrs)); return r ? r[2] : null; };
const tiene = (t, n) => new RegExp(`(^|\\s)${n}(\\s|=|$)`).test(limpio(t.attrs));
const num = (v) => { if (!v) return null; const m = /-?\d+(\.\d+)?/.exec(v); return m ? Number(m[0]) : null; };

/* Los controles de Mantine con alto propio (por tamaño); el resto se mide aparte. */
const RESCATADOS = /^(Button|ActionIcon|TextInput|Select|NumberInput|Textarea|MultiSelect|DateInput|PasswordInput|Autocomplete|Input)$/;
const CAMPOS = /^(TextInput|Select|NumberInput|Textarea|MultiSelect|DateInput|PasswordInput|Autocomplete)$/;
const ALTOS = { Button: { xs: 30, sm: 36, md: 42, lg: 50, xl: 60 }, ActionIcon: { xs: 18, sm: 22, md: 28, lg: 34, xl: 44 }, campo: { xs: 30, sm: 36, md: 42, lg: 50, xl: 60 } };
const DEF = { Button: 'md', ActionIcon: 'xl', campo: 'sm' }; // defaults del theme (src/main.tsx)
const FZ = { xs: 14, sm: 15, md: 16, lg: 18, xl: 20 };       // escala del theme (src/main.tsx)
const GAP = { xs: 10, sm: 12, md: 16, lg: 20, xl: 32 };      // escala de Mantine
/* M7b: etiquetas cuyo contenido es un numero o un contacto, y por lo tanto piden su teclado. */
const NUMERICO = /caravana|renspa|peso|kilo|precio|monto|total|cantidad|tel[eé]fono|celular|e-?mail|correo|latitud|longitud|hect[aá]rea|mil[ií]metro|dni|cuit|edad|d[ií]as/i;
/* M13: etiquetas de accion que no nombran ni el objeto ni la consecuencia. */
const VAGO = /^(Confirmar|Aceptar|Continuar|Listo|OK|S[ií]|No|Enviar|Guardar|Borrar|Eliminar|Siguiente|Submit)$/i;

for (const t of tags) {
  const sz = attr(t, 'size'), h = attr(t, 'h') ?? attr(t, 'mih'), style = attr(t, 'style');

  // M1 - icono sin texto
  if (t.name === 'ActionIcon') {
    const soloIcono = t.self || (t.inner !== null && !/[A-Za-zÀ-ÿ0-9]/.test(t.inner.replace(/<[^>]*>/g, '')));
    if (soloIcono) push('M1', t, `ActionIcon sin texto visible${tiene(t, 'aria-label') || tiene(t, 'title') ? ' (tiene aria-label/title: NO cuenta como texto)' : ''}`);
  }
  if (t.name === 'Button' && (tiene(t, 'leftSection') || tiene(t, 'rightSection')) && t.inner !== null
      && !/[A-Za-zÀ-ÿ0-9]/.test(t.inner.replace(/<[^>]*>/g, ''))) push('M1', t, 'Button con section y sin texto');

  // M2 - alto tactil
  const esInteractivo = tiene(t, 'onClick') || RESCATADOS.test(t.name);
  if (esInteractivo && !RESCATADOS.test(t.name)) {
    const alto = num(h) ?? num(/(?:min-)?[Hh]eight:\s*(\d+)/.exec(style || '')?.[0]);
    if (alto === null) push('M2', t, `<${t.name}> con onClick y sin alto explicito: verificar que mida 44px`);
    else if (alto < 44) push('M2', t, `<${t.name}> con onClick, alto ${alto}px < 44`);
  }
  // M2b - override EXPLICITO por debajo de 48 sobre un elemento que el piso CSS rescata.
  // Los defaults del theme (Button md=42, ActionIcon lg=34, campos md=42) NO son hallazgo:
  // son una excepcion documentada en theme.ts:114-119. Solo interesa lo que alguien
  // escribio a mano y no explico.
  if (RESCATADOS.test(t.name)) {
    const clave = t.name === 'Button' || t.name === 'ActionIcon' ? t.name : 'campo';
    const tok = sz ? sz.replace(/["'{}]/g, '') : null;
    const szNum = tok && /^\d+$/.test(tok) ? Number(tok) : null;   // size={44} numerico
    const override = num(h) ?? (style ? num(/height:\s*\d+/.exec(style)?.[0]) : null) ?? szNum;
    const porToken = tok && ALTOS[clave][tok] !== undefined ? ALTOS[clave][tok] : null;
    const alto = override ?? porToken;
    // El `md` del theme (42px) es el tamaño normal de la app: no es hallazgo.
    if (alto !== null && alto < 42 && !/^compact-/.test(tok ?? ''))
      push('M2b', t, `${t.name} de ${alto}px (size=${tok ?? '?'}), por debajo del tamaño normal (md, 42px)`);
    if (/^compact-/.test(tok ?? '')) push('M2b', t, `${t.name} size=${tok}: compacto, ~26-30px de alto`);
  }

  // M3 - separacion entre tocables.
  // Cuenta SOLO si el contenedor tiene 2 o mas hijos realmente interactivos: un gap chico
  // entre dos <Text> de una card clickeable no es un hallazgo — hay un solo blanco tactil.
  if (/^(Group|Stack|SimpleGrid|Flex|Grid)$/.test(t.name) && t.inner) {
    // No sumar las dos cuentas: un <Anchor onClick={...}> es UN tocable, no dos. Los
    // onClick que sobran por encima de la cantidad de tags tocables son los que estan
    // sobre otra cosa (una Card, un Box).
    const tags_ = (t.inner.match(/<(Button|ActionIcon|UnstyledButton|Anchor|Checkbox|Switch|Radio|CloseButton|NavLink|Chip)\b/g) || []).length;
    const clicks = (t.inner.match(/\bonClick\s*=/g) || []).length;
    const tocables = tags_ + Math.max(0, clicks - tags_);
    if (tocables >= 2) for (const p of ['gap', 'spacing', 'verticalSpacing', 'gutter']) {
      const v = attr(t, p); if (!v) continue;
      const lit = v.replace(/["'{}]/g, '');
      const px = GAP[lit] ?? (/^\d+$/.test(lit) ? Number(lit) : null);
      if (px !== null && px < 8) push('M3', t, `<${t.name} ${p}=${v}> = ${px}px entre ${tocables} tocables`);
    }
  }

  // M4 - tipografia por debajo del piso del theme (14px)
  const fz = attr(t, 'fz') ?? attr(t, 'fontSize');
  const fzn = fz && !/[a-z]/i.test(fz.replace(/["'{}px]/g, '')) ? num(fz) : (FZ[(fz || '').replace(/["'{}]/g, '')] ?? null);
  if (fzn !== null && fzn < 14) push('M4', t, `<${t.name} fz=${fz}> = ${fzn}px, por debajo del piso xs=14 del theme`);

  // M5 - color como unico portador
  if (t.name === 'Badge' && (t.self || (t.inner !== null && !/[A-Za-zÀ-ÿ0-9]/.test(t.inner.replace(/<[^>]*>/g, ''))))) {
    // Un punto de color con un <Text> al lado NO es color como unico portador: es el
    // patron correcto (los RUBROS de la carga masiva son exactamente eso). Se mira si hay
    // un Text hermano en las 3 lineas de alrededor antes de reportar.
    const cerca = src.split('\n').slice(Math.max(0, t.linea - 3), t.linea + 3).join('\n');
    if (!/<Text\b|<Title\b/.test(cerca)) push('M5', t, 'Badge sin texto y sin Text hermano: el color queda como unico portador');
  }

  // M7 - placeholder como unico label
  if (CAMPOS.test(t.name) && tiene(t, 'placeholder') && !tiene(t, 'label'))
    push('M7', t, `${t.name} con placeholder ${attr(t, 'placeholder')} y sin label visible`);

  // M9 - modal que se cierra al tocar afuera
  if (t.name === 'Modal' && !/closeOnClickOutside\s*=\s*\{false\}/.test(t.attrs))
    push('M9', t, 'Modal sin closeOnClickOutside={false} — hallazgo solo si adentro hay una accion importante sin guardar');

  // M3b - la etiqueta y su control comparten un solo blanco tactil
  if (/^(Checkbox|Radio|Switch)$/.test(t.name) && !tiene(t, 'label') && !/\.Group$/.test(t.name))
    push('M3b', t, `${t.name} sin label=: si el texto va al lado como <Text>, el blanco tactil es solo el cuadrito. NO es hallazgo si la fila entera es el boton y este va readOnly/tabIndex={-1}`);

  // M4b - mayusculas + gris + xs: la etiqueta de dashboard prestado
  if (/^(Text|Title)$/.test(t.name) && /tt\s*=\s*["'{]*uppercase/.test(limpio(t.attrs))) {
    const marcas = [/size\s*=\s*["'{]*xs/.test(limpio(t.attrs)) && 'size=xs', /c\s*=\s*["'{]*dimmed/.test(limpio(t.attrs)) && 'c=dimmed'].filter(Boolean);
    if (marcas.length) push('M4b', t, `tt=uppercase + ${marcas.join(' + ')} — el patron que accesibilidad-campo nombra y rechaza`);
  }

  // M7b - campo que no abre el teclado que corresponde
  if (t.name === 'TextInput' && !tiene(t, 'inputMode') && !tiene(t, 'type')) {
    /* El placeholder es un EJEMPLO: "Ej: Caravanas nuevas de agosto" no hace numerico a un
     * campo de nombre. Manda el label, y solo si no hay se mira el placeholder. */
    const etq = attr(t, 'label') ?? attr(t, 'placeholder') ?? '';
    if (NUMERICO.test(etq) && !/buscar|filtrar|search/i.test(etq)) push('M7b', t, `${t.name} ${attr(t, 'label') ?? ''} sin inputMode ni type: el telefono abre el teclado de letras`);
  }

  // M12 - espera sin decir que se esta esperando
  if (/^(Loader|Skeleton)$/.test(t.name)) {
    const cerca = src.split('\n').slice(Math.max(0, t.linea - 4), t.linea + 3).join('\n');
    if (!/<Text\b|<Title\b/.test(cerca)) push('M12', t, `<${t.name}> sin ningun texto cerca: la pantalla no dice que se esta esperando`);
  }

  // M13 - boton de confirmacion que no dice que confirma
  if (t.name === 'Button' && t.inner !== null) {
    const txt = t.inner.replace(/<[^>]*>/g, '').replace(/\{[^}]*\}/g, '').trim();
    if (VAGO.test(txt)) push('M13', t, `Boton "${txt}" — la etiqueta no nombra el objeto ni la consecuencia`);
  }
}

// M8 - gestos ocultos (no es por tag)
for (const [re, txt] of [[/onDoubleClick/g, 'onDoubleClick'], [/onTouchMove/g, 'onTouchMove'], [/overflowX:\s*['"]auto/g, "overflowX:'auto'"], [/onLongPress/g, 'onLongPress']])
  for (const m of src.matchAll(re)) hall.push({ id: 'M8', linea: lineaDe(m.index), tag: '-', detalle: `gesto oculto: ${txt}`, com: tieneComentarioCerca(lineaDe(m.index)) });

// M11 - error crudo de la base mostrado al usuario (no es por tag)
for (const re of [/message:\s*([A-Za-z_$][\w$]*)\.message/g, /\{\s*([A-Za-z_$][\w$]*)\.message\s*\}/g, /setAuthError\(\s*([A-Za-z_$][\w$]*)\.message/g])
  for (const m of src.matchAll(re))
    hall.push({ id: 'M11', linea: lineaDe(m.index), tag: '-', detalle: `${m[1]}.message va directo a la pantalla`, com: tieneComentarioCerca(lineaDe(m.index)) });

/* ---------------------------- salida ---------------------------- */
if (INV) {
  const cont = tags.filter(t => tiene(t, 'onClick') || RESCATADOS.test(t.name));
  console.log(`\n== INVENTARIO de ${file} ==\n`);
  console.log(`-- Elementos interactivos (${cont.length}) --`);
  for (const t of cont) {
    const clave = t.name === 'Button' || t.name === 'ActionIcon' ? t.name : CAMPOS.test(t.name) ? 'campo' : null;
    const token = attr(t, 'size')?.replace(/["'{}]/g, '') ?? (clave ? DEF[clave] : null);
    const base = clave ? (ALTOS[clave][token] ?? Number(token)) : null;
    const ov = num(attr(t, 'h') ?? attr(t, 'mih'));
    const desk = ov ?? base;
    const mob = RESCATADOS.test(t.name) ? 48 : (desk ?? '?');
    console.log(`  L${String(t.linea).padEnd(5)} ${t.name.padEnd(14)} desktop=${desk ?? '?'}px  mobile=${mob}px`);
  }
  const col = new Map();
  for (const t of tags) for (const p of ['color', 'c', 'bg']) { const v = attr(t, p); if (v) { const k = v.replace(/["'{}]/g, ''); col.set(k, (col.get(k) || 0) + 1); } }
  console.log(`\n-- Colores usados (valor -> veces, y de donde sale) --`);
  for (const [k, n] of [...col].sort((a, b) => b[1] - a[1])) {
    const orig = /^#/.test(k) ? 'HEX SUELTO' : /^(marino|verde|dorado)/.test(k) ? 'token del theme' : /^var\(/.test(k) ? 'CSS var' : /\./.test(k) ? 'paleta Mantine (tono explicito)' : 'paleta Mantine (tono 6)';
    console.log(`  ${k.padEnd(28)} x${String(n).padEnd(4)} ${orig}`);
  }
  const fzs = new Map();
  for (const t of tags) for (const p of ['fz', 'size', 'fontSize']) { const v = attr(t, p); if (v && /^(Text|Title|Badge|Anchor)$/.test(t.name)) { const k = v.replace(/["'{}]/g, ''); fzs.set(k, (fzs.get(k) || 0) + 1); } }
  console.log(`\n-- Tokens tipograficos en Text/Title/Badge (token -> px) --`);
  for (const [k, n] of [...fzs].sort((a, b) => b[1] - a[1])) console.log(`  ${k.padEnd(10)} x${String(n).padEnd(4)} ${FZ[k] ?? (/^\d+$/.test(k) ? k + 'px (crudo)' : '?')}`);
  const tr = [...src.matchAll(/\btruncate\b|lineClamp|whiteSpace:\s*['"]nowrap/g)];
  console.log(`\n-- Truncado (${tr.length}) --`);
  for (const m of tr) console.log(`  L${lineaDe(m.index)}  ${m[0]}`);
  const bloques = tags.filter(t => /^(Group|Stack|SimpleGrid|Paper|Card)$/.test(t.name) && t.inner)
    .map(t => ({ l: t.linea, n: (t.inner.match(/<(TextInput|Select|NumberInput|MultiSelect|DateInput|SegmentedControl|Checkbox|Switch|Radio|Textarea)\b/g) || []).length }))
    .filter(b => b.n >= 3).sort((a, b) => b.n - a.n);
  console.log(`\n-- Controles simultaneos por bloque (umbral D1: >5 revisar, >=7 ya rechazado) --`);
  bloques.length ? bloques.forEach(b => console.log(`  L${String(b.l).padEnd(5)} ${b.n} controles`)) : console.log('  ningun bloque con 3 o mas');
  console.log();
} else if (RESUMEN) {
  const c = {};
  for (const x of hall) c[x.id] = (c[x.id] || 0) + 1;
  console.log(Object.entries(c).map(([k, v]) => `${k}=${v}`).join(' '));
} else {
  console.log(`\n== CANDIDATOS MECANICOS en ${file} ==`);
  console.log(`(com=si -> hay un comentario en las 25 lineas de arriba: revisar si JUSTIFICA la desviacion)\n`);
  if (!hall.length) { console.log('  sin candidatos.\n'); process.exit(0); }
  const orden = ['M11', 'M1', 'M2', 'M3', 'M3b', 'M4', 'M4b', 'M5', 'M7', 'M7b', 'M8', 'M9', 'M12', 'M13', 'M2b'];
  for (const id of orden) {
    const g = hall.filter(x => x.id === id); if (!g.length) continue;
    console.log(`-- ${id} (${g.length}) --`);
    for (const x of g.sort((a, b) => a.linea - b.linea)) console.log(`  L${String(x.linea).padEnd(5)} com=${x.com ? 'si ' : 'NO '} ${x.detalle}`);
    console.log();
  }
}
