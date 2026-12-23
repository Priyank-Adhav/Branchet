import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  cacheDir: '/tmp/resume-workspace-vite-cache',
  server: { port: 5173 },
})
