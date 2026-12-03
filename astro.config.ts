import { defineConfig } from 'astro/config';

// A host that serves the site from a sub-folder sets these two for the build (see the deploy
// workflow). Without them the site sits at the root, which is what `npm run dev` uses.
const site = process.env['SITE_URL'] || undefined;
const base = process.env['BASE_PATH'] || '/';

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  devToolbar: { enabled: false },
  server: { port: 4321 },
  markdown: {
    shikiConfig: {
      themes: { light: 'github-light-high-contrast', dark: 'github-dark-high-contrast' },
    },
  },
  vite: {
    build: {
      // Three.js is loaded on demand, only when a demo scrolls into view.
      chunkSizeWarningLimit: 900,
    },
  },
});
