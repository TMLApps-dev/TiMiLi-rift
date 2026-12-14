import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  publicDir: false,
  define: {
    'import.meta.env.VITE_HTML5_EXPORT': JSON.stringify('true'),
  },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'html5-portal-stubs',
      enforce: 'pre',
      resolveId(id) {
        if (id === 'virtual:pwa-register') {
          return '\0virtual:pwa-register-noop';
        }
        if (id === '@supabase/supabase-js') {
          return '\0virtual:supabase-noop';
        }
        return null;
      },
      load(id) {
        if (id === '\0virtual:pwa-register-noop') {
          return 'export function registerSW() { return () => Promise.resolve(); }';
        }
        if (id === '\0virtual:supabase-noop') {
          return 'export function createClient() { return null; }';
        }
        return null;
      },
    },
    {
      name: 'html5-portal-assets-and-check',
      apply: 'build',
      closeBundle(error?: Error): void {
        if (error) return;
        const rootDir = import.meta.dirname;
        const distDir = path.resolve(rootDir, 'dist-html5');
        const publicDir = path.resolve(rootDir, 'public');

        if (!fs.existsSync(distDir)) return;

        // Copy only lightweight icons referenced by index.html (exclude bloated 944KB favicon.ico & unused PWA splashes)
        for (const fileName of ['icon.svg', 'apple-touch-icon.png']) {
          const srcFile = path.join(publicDir, fileName);
          const dstFile = path.join(distDir, fileName);
          if (fs.existsSync(srcFile)) {
            fs.copyFileSync(srcFile, dstFile);
          }
        }
      },
    },
  ],
  build: {
    outDir: 'dist-html5',
    emptyOutDir: true,
    sourcemap: false,
    assetsInlineLimit: 4096,
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/')) {
            return 'react-vendor';
          }
          if (id.includes('node_modules/lucide-react/')) {
            return 'icons-vendor';
          }
          return undefined;
        },
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, '.'),
    },
  },
});
