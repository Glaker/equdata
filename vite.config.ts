import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'

/**
 * La landing (public/inicio/) se abre en /inicio/, sin "index.html" a la vista.
 * En producción el hosting ya sirve el index.html de una carpeta; el dev server de
 * Vite no lo hace para public/ y devolvería la app. Esto le enseña sólo ese caso,
 * así local y producción usan la misma URL.
 */
function landingSinIndex(): Plugin {
  return {
    name: 'landing-sin-index',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const [ruta, consulta] = (req.url ?? '').split('?');
        if (ruta === '/inicio' || ruta === '/inicio/') {
          req.url = '/inicio/index.html' + (consulta ? '?' + consulta : '');
        }
        next();
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), landingSinIndex()],
})
