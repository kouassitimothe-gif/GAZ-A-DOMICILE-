import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  base: process.env.GITHUB_ACTIONS === 'true' ? '/GAZ-A-DOMICILE-/' : '/',
  plugins: [react()],
  server: { host: '0.0.0.0', allowedHosts: ['.e2b.app'], proxy: { '/api': 'http://localhost:4000' } },
});
