import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The API accepts only localhost origins. Opened from a phone at http://<computer>:5173, the page
// still talks only to this server, so an Origin naming this same host is same-origin: drop it and
// the API treats the request as it would one from localhost. Any other Origin is passed on and refused.
function dropSameOrigin(proxy) {
  proxy.on('proxyReq', (proxyReq, req) => {
    if (req.headers.origin === `http://${req.headers.host}`) proxyReq.removeHeader('origin')
  })
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': { target: 'http://localhost:3000', configure: dropSameOrigin },
      '/uploads': 'http://localhost:3000',
    },
  },
})
