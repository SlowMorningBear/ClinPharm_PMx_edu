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
  // Let Rollup follow dynamic imports. Grouping Recharts with its transitive
  // React dependencies forced the chart bundle into the initial modulepreload.
  server: {
    port: 5173,
  },
});
