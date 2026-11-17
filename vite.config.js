import { defineConfig } from 'vite';

export default defineConfig({
  server: { port: 5173 },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        // split the big, rarely-changing libraries into their own cacheable files
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'three';
          if (id.includes('node_modules/gsap') || id.includes('node_modules/lenis') || id.includes('node_modules/simplex-noise')) return 'motion';
          return undefined;
        },
      },
    },
  },
});
