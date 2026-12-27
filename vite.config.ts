import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  // Relative base ensures the static build works both locally and on GitHub Pages under any repo path
  base: './',
  plugins: [react()],
  resolve: {
    alias: {
      '@library': path.resolve(__dirname, 'library'),
      '@web': path.resolve(__dirname, 'web/src'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
          'charts-vendor': ['recharts'],
          'math-vendor': ['katex'],
        },
      },
    },
  },
  server: {
    port: 5173,
  },
});
