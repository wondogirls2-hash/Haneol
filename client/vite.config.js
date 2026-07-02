import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

function serverConnectionPlugin() {
  const API_URL = 'http://localhost:5000/api/health'

  return {
    name: 'server-connection-check',
    configureServer(server) {
      server.httpServer?.once('listening', async () => {
        try {
          const response = await fetch(API_URL)
          console.log(response.ok ? '연결 성공' : '연결 실패')
        } catch {
          console.log('연결 실패')
        }
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    base: './',
    envDir: process.cwd(),
    plugins: [react(), tailwindcss(), serverConnectionPlugin()],
    define: {
      'import.meta.env.VITE_PORTONE_PG': JSON.stringify(
        (env.VITE_PORTONE_PG || 'html5_inicis').trim()
      ),
    },
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: 'http://localhost:5000',
          changeOrigin: true,
        },
        '/uploads': {
          target: 'http://localhost:5000',
          changeOrigin: true,
        },
      },
    },
  }
})
