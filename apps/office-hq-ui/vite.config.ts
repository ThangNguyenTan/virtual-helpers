import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const apiPort = process.env.HQ_API_PORT ?? '4100';
const uiPort = Number(process.env.HQ_UI_PORT ?? '5173');

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    dedupe: ['react', 'react-dom', 'zustand'],
  },
  server: {
    host: '127.0.0.1',
    port: Number.isFinite(uiPort) ? uiPort : 5173,
    proxy: {
      '/api': {
        target: `http://127.0.0.1:${apiPort}`,
        changeOrigin: true,
      },
    },
  },
});
