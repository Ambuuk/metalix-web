import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rolldownOptions: {
      // The app (all its routes are in src/shop/main.jsx) and the first home page, which stays a page of its own.
      input: ['index.html', 'old-home/index.html'],
    },
  },
})
