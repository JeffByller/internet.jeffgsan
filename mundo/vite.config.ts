import { defineConfig } from 'vite';

// O Flask serve o resultado em /static/mundo/ e acha o arquivo de entrada pelo manifest (assets_do_mundo no app.py).
export default defineConfig({
  base: '/static/mundo/',
  build: {
    outDir: '../app/static/mundo',
    emptyOutDir: true,
    manifest: true,
    target: 'es2022',
    chunkSizeWarningLimit: 1600, // o Phaser sozinho tem ~1,2 MB (gzip ~340 kB), servido com cache longo pelo Nginx
    rollupOptions: {
      input: 'src/main.ts',
      output: { manualChunks: { phaser: ['phaser'] } },
    },
  },
});
