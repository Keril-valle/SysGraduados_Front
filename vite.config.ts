import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import tls from 'node:tls'
import { defineConfig } from 'vite'

const certificados = tls.getCACertificates?.('system').concat(tls.getCACertificates('default')).join('\n')
const origenPublico = process.env.GRADUADOS_API_ORIGIN || 'http://localhost:5158'
const origenAdmin = process.env.GRADUADOS_ADMIN_API_ORIGIN ||
  (origenPublico.startsWith('https://') ? origenPublico : 'https://localhost:7103')

// https://vite.dev/config/
export default defineConfig({
  devtools: { enabled: false },
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '^/api/(?:(?:auth|admin|importaciones)(?:/|$)|graduados/?(?:\\?|$))': {
        target: origenAdmin,
        changeOrigin: true,
        ca: certificados,
      },
      '^/api/(estadisticas|graduados)(/|$)': {
        target: origenPublico,
        changeOrigin: true,
        followRedirects: true,
        // El perfil HTTPS de ASP.NET usa un certificado de desarrollo de confianza local.
        ca: certificados,
      },
    },
  },
})
