import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    // Keep the exam flow compatible with older iOS Safari versions.
    target: 'safari14',
  },
})
