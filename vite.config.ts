import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Strips redundant legacy `.woff` (v1) font fallbacks emitted by `@fontsource/*`
 * while preserving `.woff2` (supported by 99%+ of browsers), saving ~174 KB from `dist/`.
 */
function stripLegacyWoffPlugin(): Plugin {
  return {
    name: 'strip-legacy-woff',
    apply: 'build',
    generateBundle(_options, bundle) {
      const removedWoffFiles = new Set<string>();
      for (const fileName of Object.keys(bundle)) {
        if (fileName.endsWith('.woff')) {
          removedWoffFiles.add(fileName.split('/').pop() ?? fileName);
          delete bundle[fileName];
        }
      }
      if (removedWoffFiles.size === 0) return;

      for (const item of Object.values(bundle)) {
        if (item.type === 'asset' && item.fileName.endsWith('.css') && typeof item.source === 'string') {
          item.source = item.source.replace(
            /,\s*url\([^)]+\.woff\)\s*format\((["'])woff\1\)/g,
            '',
          );
        }
      }
    },
  };
}

export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [react(), stripLegacyWoffPlugin()],
  build: {
    target: 'es2022',
    cssCodeSplit: true,
    modulePreload: {
      resolveDependencies(_filename, deps) {
        return deps.filter(
          (dep) =>
            !dep.includes('supabase-') &&
            !dep.includes('gsap-') &&
            !dep.includes('questions-') &&
            !dep.includes('searchContent-'),
        );
      },
    },
    rollupOptions: {
      output: {
        manualChunks(id) {
          const path = id.replaceAll('\\', '/');
          if (path.includes('/node_modules/gsap/')) return 'gsap';
          if (path.includes('/node_modules/@supabase/')) return 'supabase';
          if (path.includes('/node_modules/lucide-react/')) return 'icons';
          if (path.includes('/node_modules/')) return 'vendor';
          if (path.includes('/src/data/questions/')) return 'questions';
        },
      },
    },
  },
});
