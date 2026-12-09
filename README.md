# Brydon Homes – Astro

Converted from the Webflow export.

    npm install
    npm run dev      # http://localhost:4321
    npm run build    # static output in dist/

- `src/pages` – index, design-system (noindex), old-home (noindex draft)
- `src/components` – page sections; FAQ and services are data-driven from `src/data/*.json`
- `src/scripts/home.ts` – Swiper sliders and GSAP/SplitType text reveal (bundled via npm, no CDNs)
- `public/js/webflow.js` – Webflow runtime kept for the navbar menu and FAQ accordion interactions
  (its jQuery is still loaded from Webflow's CDN)

Note: the contact form is Webflow's native form; it will not deliver submissions outside Webflow hosting.
Point it at a form service (Formspree, Netlify Forms, etc.) or your own endpoint.
