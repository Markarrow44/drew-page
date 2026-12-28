import type { APIRoute } from 'astro';
import { SITE } from '../lib/seo';

// Only the public pages. Project pages are password protected, so they don't belong here.
const pages = ['/', '/portfolio'];

export const GET: APIRoute = () =>
  new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages
      .map((p) => `  <url><loc>${SITE}${p}</loc></url>`)
      .join('\n')}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml' } },
  );
