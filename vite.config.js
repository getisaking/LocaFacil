import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const dir = name => fileURLToPath(new URL(name, import.meta.url));

export default defineConfig({
  plugins: [react()],
  root: dir('./src/'),
  publicDir: dir('./public/'),
  envDir: false,
  envPrefix: [],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    fs: { strict: true, allow: ['src', 'shared', 'public', 'node_modules'].map(name => dir('./' + name)) },
    proxy: { '^/api(?:/|$)': 'http://127.0.0.1:3001' },
  },
  build: { outDir: dir('./dist/'), emptyOutDir: true, sourcemap: false },
});
