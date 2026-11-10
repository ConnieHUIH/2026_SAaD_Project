import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // 開發時把 /api 開頭的請求轉給後端（backend，FastAPI 跑在 8000 port）
  server: {
    proxy: {
      '/api': 'http://localhost:8000',
    },
  },
})
