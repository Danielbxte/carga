import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// La app se publica en https://<usuario>.github.io/carga/, de ahí la base.
export default defineConfig({
  base: '/carga/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['apple-touch-icon.png'],
      manifest: {
        name: 'Carga',
        short_name: 'Carga',
        description: 'Registro de entrenos',
        lang: 'es',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#000000',
        theme_color: '#0a0a0b',
        start_url: '/carga/',
        scope: '/carga/',
        icons: [
          { src: 'icono-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icono-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icono-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Todo lo de la app funciona sin conexión; las peticiones a Supabase no se guardan en caché.
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
        globIgnores: ['**/arranque-*.png'],
        navigateFallback: '/carga/index.html',
        // Avisos al acabar el descanso (notificaciones push)
        importScripts: ['aviso-push.js'],
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
