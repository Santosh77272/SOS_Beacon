import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import basicSsl from '@vitejs/plugin-basic-ssl'

// The Geolocation API only works in a "secure context" (HTTPS or localhost).
// When the app is opened on a phone over the LAN (https://<lan-ip>:5173) we
// serve Vite over HTTPS. The /api proxy keeps requests on the same HTTPS
// origin, avoiding mixed-content blocking of the HTTP backend.
const proxy = {
  '/api': {
    target: 'http://localhost:5000',
    changeOrigin: true,
  },
  // Socket.IO endpoint (WebSocket or polling). Vite proxies WS upgrades too.
  '/socket.io': {
    target: 'http://localhost:5000',
    changeOrigin: true,
    ws: true,
  },
}

export default defineConfig({
  plugins: [react(), tailwindcss(), basicSsl()],
  server: {
    port: 5173,
    host: true,
    proxy,
  },
  preview: {
    proxy,
  },
})
