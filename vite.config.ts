import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    host: '127.0.0.1',
    port: 5173
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (
            id.includes('/src/ui/prologue') ||
            id.includes('/src/ui/epilogue') ||
            id.includes('/src/ui/comicCanvasText') ||
            id.includes('/src/ui/endingScreen') ||
            id.includes('/src/ui/endingMeta') ||
            id.includes('/src/ui/roster') ||
            id.includes('/src/ui/systemPanel') ||
            id.includes('/src/ui/focusTrap') ||
            id.includes('/src/data/characterDossiers') ||
            id.includes('/src/data/codexProse')
          ) {
            return undefined;
          }
          if (id.includes('/src/i18n/')) return 'game-i18n';
          if (id.includes('/src/scene/')) return 'scene-comic2d';
          if (id.includes('/src/data/') || id.includes('/src/engine/endless')) return 'game-data';
          if (id.includes('/src/engine/')) return 'game-engine';
          if (id.includes('/src/ui/')) return 'game-ui';
          return undefined;
        }
      }
    }
  }
});
