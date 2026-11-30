import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // 相対パスにすることで、GitHub PagesやVercelなど任意のホスティング環境でそのまま動作可能
  base: './',
  server: {
    host: '0.0.0.0', // スマホなどローカルネットワーク内の複数端末からアクセスを許可
    port: 5173,
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
  }
})
