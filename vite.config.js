import { defineConfig, loadEnv } from 'vite';
import { fileURLToPath } from 'node:url';
const frontendRoot = fileURLToPath(new URL('.', import.meta.url));
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, frontendRoot, 'DEV_API_TARGET');
  const target = env.DEV_API_TARGET || 'http://127.0.0.1:4000';
  const url = new URL(target);
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== '/' ||
    (url.protocol !== 'https:' &&
      !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)))
  ) {
    throw new Error(
      'DEV_API_TARGET must be an HTTPS origin or a loopback HTTP origin without credentials.',
    );
  }
  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      strictPort: true,
      proxy: { '/api': { target: url.origin, changeOrigin: true, secure: true } },
      headers: {
        'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
        'Referrer-Policy': 'no-referrer-when-downgrade',
      },
    },
    preview: { port: 4173 },
  };
});
