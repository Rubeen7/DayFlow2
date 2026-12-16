import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  // Las pruebas sólo reciben el entorno explícito del proceso, nunca archivos .env.
  envDir: process.env.DAYFLOW_TEST === '1' ? false : undefined,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'DayFlow — Tu tiempo, tu vida',
        short_name: 'DayFlow',
        description: 'Disciplina para ser libre, no para estar siempre ocupado.',
        lang: 'es',
        start_url: '/',
        display: 'standalone',
        background_color: '#f7f8fa',
        theme_color: '#795dc4',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,woff2,svg,png}'], cleanupOutdatedCaches: true },
    }),
  ],
  server: { host: '0.0.0.0', port: 5173, strictPort: true },
  preview: { host: '0.0.0.0', port: 4173, strictPort: true },
})
