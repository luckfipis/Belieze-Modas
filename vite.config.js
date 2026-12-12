import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // Caminhos relativos: o site funciona em qualquer endereço ou subpasta.
  base: './',
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:3001',
      '/admin': 'http://127.0.0.1:3001',
      '/pedido': 'http://127.0.0.1:3001',
    },
  },
})
