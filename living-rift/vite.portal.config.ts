import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig({
  root: import.meta.dirname,
  base: './',
  build: {
    outDir: path.resolve(import.meta.dirname, 'dist-portal'),
    emptyOutDir: true,
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/phaser/')) {
            return 'phaser-vendor';
          }
          return undefined;
        },
      },
    },
  },
  server: {
    port: 3001,
    host: '0.0.0.0',
  },
});
