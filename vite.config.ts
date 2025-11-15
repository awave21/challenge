import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        secure: false
      }
    }
  },
  define: {
    'import.meta.env.VITE_API_URL': JSON.stringify(
      process.env.VITE_API_URL || '/api'
    ),
    'import.meta.env.VITE_TELEGRAM_CHANNEL_URL': JSON.stringify(
      process.env.TELEGRAM_CHANNEL_URL || 'https://t.me/testarsenaibot'
    )
  }
})
