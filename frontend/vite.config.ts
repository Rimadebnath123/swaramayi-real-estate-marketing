import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import fs from 'fs';

const localReact = path.resolve(__dirname, './node_modules/react');
const rootReact = path.resolve(__dirname, '../node_modules/react');
const localReactDom = path.resolve(__dirname, './node_modules/react-dom');
const rootReactDom = path.resolve(__dirname, '../node_modules/react-dom');

export default defineConfig({
  plugins: [
    react({
      babel: {
        compact: false,
        generatorOpts: {
          compact: false
        }
      }
    })
  ],
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: {
      react: fs.existsSync(localReact) ? localReact : rootReact,
      'react-dom': fs.existsSync(localReactDom) ? localReactDom : rootReactDom
    }
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('xlsx')) return 'vendor-xlsx';
            if (id.includes('lucide-react')) return 'vendor-icons';
            if (id.includes('qrcode.react')) return 'vendor-qr';
            if (
              id.includes('react-dom') ||
              id.includes('scheduler') ||
              /[\\/]react[\\/]/.test(id)
            ) {
              return 'vendor-react';
            }
            return 'vendor';
          }
        }
      }
    }
  },
  server: {
    port: 3000,
    host: true
  }
});
