import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Local development: forward /api calls to the FastAPI server.
    proxy: { '/api': 'http://localhost:8000' },
  },
})
