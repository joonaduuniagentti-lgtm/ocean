import { defineConfig } from 'vite';
import { serviceWorker } from './scripts/service-worker.ts';

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [serviceWorker()],
  build: {
    target: 'es2022',
    outDir: mode === 'test' ? 'dist-test' : 'dist',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      output: {
        manualChunks(id: string): string | undefined {
          return id.includes('node_modules/phaser') ? 'phaser' : undefined;
        },
      },
    },
  },
  server: { host: true },
  preview: { host: '127.0.0.1' },
}));
