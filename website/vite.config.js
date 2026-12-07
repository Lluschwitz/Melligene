import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Relative base so the build works at /<repo>/ on GitHub Pages, a custom domain, or inside an iframe
  base: './',
  plugins: [react()],
  resolve: {
    // Card rendering code is imported from ../card-layout-scripts; force a single React copy
    dedupe: ['react', 'react-dom'],
  },
  server: {
    port: 5180,
    fs: { allow: ['..'] },
  },
});
