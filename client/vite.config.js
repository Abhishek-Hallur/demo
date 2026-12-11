import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Use the Tailwind Vite plugin above. An inline PostCSS config prevents
  // unrelated project-level PostCSS files from being loaded by Vite.
  css: {
    postcss: { plugins: [] },
  },
  server: {
    port: 5173,
    allowedHosts: true,
    proxy: {
      '/api': 'http://localhost:5000',
      '/uploads': 'http://localhost:5000'
    }
  }
});
