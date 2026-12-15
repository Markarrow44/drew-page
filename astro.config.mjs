import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';

// https://astro.build/config
// Pages are pre-built static files. Only the project pages (password protected),
// the login and the /editor run on the server (Vercel functions).
export default defineConfig({
  adapter: vercel(),
  // Set `site` to your production URL to enable canonical URLs / sitemaps:
  // site: 'https://www.brydonhomes.com',
});
