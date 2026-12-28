import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';

// https://astro.build/config
// Pages are pre-built static files. Only the project pages (password protected),
// the login and the /editor run on the server (Vercel functions).
export default defineConfig({
  adapter: vercel(),
  site: 'https://www.brydonhomes.com',
  // The styles are small enough to send with the page, which saves a round trip before it shows
  build: { inlineStylesheets: 'always' },
});
