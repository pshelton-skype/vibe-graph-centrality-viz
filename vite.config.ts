import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // When deploying to GitHub Pages the app lives at /<repo-name>/.
  // Set GITHUB_PAGES=true in CI to activate the sub-directory base path.
  base: process.env.GITHUB_PAGES === 'true' ? '/vibe-graph-centrality-viz/' : '/',
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test-setup.ts',
  },
} as Parameters<typeof defineConfig>[0]);
