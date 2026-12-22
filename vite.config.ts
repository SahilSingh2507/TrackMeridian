import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function meridianInprocessApiPlugin(): Plugin {
  return {
    name: 'meridian-inprocess-api',
    async configureServer(server) {
      const { handleMeridianRequest } = await import('./server/index.mjs');
      server.middlewares.use((req, res, next) => {
        const url = req.url || '/';
        if (url.startsWith('/api/') || url.startsWith('/uploads/')) {
          void handleMeridianRequest(req, res, { serveStatic: false });
          return;
        }
        next();
      });
    },
  };
}

function createProxyConfig(target: string) {
  return {
    target,
    changeOrigin: true,
    configure: (proxy: {
      on: (
        event: string,
        handler: (err: Error, req: unknown, res: { headersSent?: boolean; writeHead: (s: number, h: Record<string, string>) => void; end: (b: string) => void }) => void
      ) => void;
    }) => {
      proxy.on('error', (_err, _req, res) => {
        if (res && typeof res.writeHead === 'function' && !res.headersSent) {
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(
            JSON.stringify({
              error: 'Unable to connect to the authentication service. Please try again.',
            })
          );
        }
      });
    },
  };
}

const useInprocessApi = process.env.MERIDIAN_INPROCESS_API === '1';
const apiTarget = `http://127.0.0.1:${process.env.MERIDIAN_API_PORT || 3001}`;

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    ...(useInprocessApi ? [meridianInprocessApiPlugin()] : []),
  ],
  server: useInprocessApi
    ? {}
    : {
        proxy: {
          '/api': createProxyConfig(apiTarget),
          '/uploads': createProxyConfig(apiTarget),
        },
      },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
        },
      },
    },
  },
});
