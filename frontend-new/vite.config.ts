import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { visualizer } from 'rollup-plugin-visualizer';
import path from 'path';

function createBypass() {
  return (req: import('http').IncomingMessage) => {
    if (req.method === 'GET') {
      const url = String(req.url || '');
      const accept = String(req.headers.accept || '');
      if (accept.includes('text/html')) {
        return req.url;
      }
      if (url.includes('/src/') || /\.(tsx|ts|jsx|js|css|json|png|jpg|svg|gif|ico|woff|woff2|ttf|eot|map)($|\?)/.test(url)) {
        return req.url;
      }
    }
    return undefined;
  };
}

export default defineConfig({
  plugins: [
    react(),
    visualizer({
      open: true,
      gzipSize: true,
      brotliSize: true,
      filename: 'dist/stats.html'
    })
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@app': path.resolve(__dirname, './src/app'),
      '@features': path.resolve(__dirname, './src/features'),
      '@shared': path.resolve(__dirname, './src/shared'),
      '@store': path.resolve(__dirname, './src/store'),
      '@config': path.resolve(__dirname, './src/config'),
    },
  },
  optimizeDeps: {
    include: ['socket.io-client'],
    exclude: [
      '@tanstack/react-query',
      '@hookform/resolvers/yup',
      'react-hook-form',
      'react-router-dom',
    ],
  },
  server: {
    port: 3007,
    proxy: {
      '/auth': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
      '/api/v1/ads/upload': {
        target: 'http://localhost:3002',
        changeOrigin: true,
      },
      '/api/v1/slideshow/upload': {
        target: 'http://localhost:3002',
        changeOrigin: true,
      },
      '/ads/upload': {
        target: 'http://localhost:3002',
        changeOrigin: true,
      },
      '/slideshow/upload': {
        target: 'http://localhost:3002',
        changeOrigin: true,
      },
      '/uploads/slideshows': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
      '/uploads/logos': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
      '/users': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        bypass: createBypass(),
      },
      '/projects': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        bypass: createBypass(),
      },
      '/activities': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        bypass: createBypass(),
      },
      '/resources': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        bypass: createBypass(),
      },
      '/posts': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        bypass: createBypass(),
      },
      '/media': {
        target: 'http://localhost:3003',
        changeOrigin: true,
      },
      '/upload': {
        target: 'http://localhost:3003',
        changeOrigin: true,
      },
      '/upload/document': {
        target: 'http://localhost:3003',
        changeOrigin: true,
      },
      '/messaging': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        bypass: createBypass(),
      },
      '/search': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        bypass: createBypass(),
      },
      '/inbox': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        bypass: createBypass(),
      },
      '/push': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        bypass: createBypass(),
      },
      '/network': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        bypass: createBypass(),
      },
      '/health': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
      '/status': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
      '/metrics': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
      '/routes': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
      '/ads': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
      '/slideshow': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
      '/plans': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        bypass: createBypass(),
      },
      '/settings/logo': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
      '/settings/masking': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
          mui: ['@mui/material', '@mui/icons-material', '@emotion/react', '@emotion/styled'],
          query: ['@tanstack/react-query'],
          leaflet: ['leaflet', 'react-leaflet'],
        },
      },
    },
  },
});
