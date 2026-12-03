import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.replaceAll('\\', '/').includes('/node_modules/gsap/')) return 'gsap';
          if (id.includes('node_modules/@supabase')) return 'supabase';
          if (id.includes('node_modules')) return 'vendor';
          if (id.includes('/src/data/chapters/') || id.includes('\\src\\data\\chapters\\')) {
            return 'chapters';
          }
          if (id.includes('/src/data/questions/') || id.includes('\\src\\data\\questions\\')) {
            return 'questions';
          }
        },
      },
    },
  },
});
