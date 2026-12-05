/**
 * Banderas de los países (SVG de `country-flag-icons`), para el campo de
 * teléfono. Portado de RodeoControl.
 *
 * No son emoji a propósito: en Windows la bandera emoji no se dibuja y aparece
 * "AR" en letras. Cada SVG sale como archivo aparte (`no-inline`: si no, Vite
 * metería los de menos de 4 KB adentro del JS y el chunk cargaría las ~250
 * banderas). Acá sólo viaja la tabla de URLs; el navegador baja cada bandera
 * recién cuando se muestra. Sin señal, la bandera no se ve y el prefijo sigue
 * ahí.
 *
 * Va aparte de `telefono.ts` porque `import.meta.glob` es de Vite: adentro del
 * módulo puro, los scripts de `scripts/` (esbuild) no podrían importarlo.
 */
const urls = import.meta.glob<string>('/node_modules/country-flag-icons/3x2/*.svg', {
  query: '?url&no-inline',
  import: 'default',
  eager: true,
});

const porPais = new Map(
  Object.entries(urls).map(([ruta, url]) => [ruta.slice(ruta.lastIndexOf('/') + 1, -4), url]),
);

/** URL del SVG de la bandera (código ISO de dos letras), o `undefined` si no hay. */
export const urlBandera = (pais: string): string | undefined => porPais.get(pais);
