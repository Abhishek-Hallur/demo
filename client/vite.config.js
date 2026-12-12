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
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('/node_modules/')) return undefined;
          if (id.includes('/node_modules/firebase/')) return 'firebase';
          if (id.includes('/node_modules/@tanstack/')) return 'query';
          if (id.includes('/node_modules/framer-motion/')) return 'motion';
          if (id.includes('/node_modules/leaflet/')) return 'maps';
          if (/\/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(id)) {
            return 'framework';
          }
          return undefined;
        }
      }
    }
  }
});
