import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  build: {
    target: 'es2022',
    // The GLB files already live under /assets, so hashed bundles get their own folder.
    assetsDir: 'static',
    chunkSizeWarningLimit: 900,
  },
});
