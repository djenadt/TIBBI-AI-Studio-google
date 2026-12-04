// Build for TIBBI Pro (doctor app): static, relative paths, no server needed.
// Usage: bun run build:pro  -> dist-pro/pro.html + dist-pro/assets/*
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(__dirname, '.') } },
  publicDir: false,
  build: {
    outDir: 'dist-pro',
    emptyOutDir: true,
    rollupOptions: { input: path.resolve(__dirname, 'pro.html') },
  },
});
