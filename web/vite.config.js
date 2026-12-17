import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  worker: { format: 'es' },
  plugins: [react()],
})
