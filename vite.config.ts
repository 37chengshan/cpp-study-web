import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const path = id.replaceAll('\\', '/');
          if (path.includes('/node_modules/gsap/')) return 'gsap';
          if (path.includes('/node_modules/@supabase/')) return 'supabase';
          if (path.includes('/node_modules/')) return 'vendor';
          if (path.includes('/src/data/questions/')) return 'questions';
        },
      },
    },
  },
});
