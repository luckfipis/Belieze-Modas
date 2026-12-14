import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// changeOrigin false: o servidor recusa pedidos vindos de outro endereço, então precisa ver o verdadeiro.
const server = { target: 'http://127.0.0.1:3001', changeOrigin: false }

export default defineConfig({
  // Caminhos relativos: o site funciona em qualquer endereço ou subpasta.
  base: './',
  plugins: [react()],
  server: {
    proxy: { '/api': server, '/admin': server, '/pedido': server },
  },
})
