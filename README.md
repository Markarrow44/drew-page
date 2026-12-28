# Brydon Homes – Astro

    npm install
    npm run dev      # http://localhost:4321
    npm run build    # output for Vercel in .vercel/output

## How the site is put together

- `content/` – **all text and images** as JSON: `site.json` (footer), `home.json`, `portfolio.json`
  (portfolio page, project order, labels used on project pages) and `projects/<name>.json` (one per project).
- `src/views/` – page templates (home, portfolio, project overview). `src/components/` – page sections.
- `src/pages/` – routes. Home and portfolio are pre-built static pages. `/projects/<name>`, `/login`,
  `/editor` and `/api/editor/*` run on the server (Vercel functions).
- `src/scripts/home.ts` – sliders and text reveal. `src/scripts/lightbox.ts` – photo galleries.
- `src/scripts/nav.ts` – navbar and mobile menu. `public/js/webflow.js` is only used by the old draft pages.
- `scripts/optimize-images.mjs` – runs before each build and makes smaller copies of the photos.
- Only pages that pass `canonical` to `src/layouts/Layout.astro` can appear in Google (home and portfolio);
  everything else is `noindex`. Sitemap: `src/pages/sitemap.xml.ts`. Business data for Google: `src/lib/seo.ts`.

## Password

One password protects the project pages and the editor. Visitors log in at `/login` and stay logged in for 14 days.

## Site editor (`/editor`)

Log in, then edit the page directly:

- **Text** – click and type. Formatted text (about, intro, project description) has Bold / Italic / Link buttons.
- **Photos** – hover a photo → *Replace photo* or *Alt text*. Photos are shrunk to max 2400 px and converted to WebP.
- **Lists** (FAQ, services, slider photos, gallery, features, key figures, overview details) – hover an item for
  ↑ ↓ (move), ⧉ (duplicate), ✕ (remove); use the **+ Add** buttons under each list.
- **Projects** – *+ New project* (toolbar or under the portfolio list), *Delete project* on a project page.
  On the portfolio page ✕ hides a project from the list without deleting it.
- **Save** publishes everything as one commit to GitHub; Vercel then redeploys (about 1–2 minutes).
  Unsaved work is kept in the browser. If someone else saved the page in the meantime, the editor
  refuses to overwrite it and asks you to reload.
- Every save is a normal Git commit (`Site editor: …`), so any change can be undone in GitHub.

Locally (no `GITHUB_TOKEN`), Save writes straight to the files in `content/` and `public/uploads/`.

## Vercel setup (once)

1. Import the GitHub repository in Vercel (framework: Astro). Pushing to `main` deploys.
2. Create a GitHub **fine-grained personal access token**: GitHub → Settings → Developer settings →
   Fine-grained tokens → *Generate new token*. Repository access: **only** this repository.
   Permissions: **Contents: Read and write**. Copy the token.
3. In Vercel → Project → Settings → Environment Variables, add (for Production):

   | Name | Value |
   | --- | --- |
   | `SITE_PASSWORD` | the site password |
   | `SESSION_SECRET` | a long random string (e.g. 64 random characters) |
   | `GITHUB_TOKEN` | the token from step 2 |
   | `GITHUB_REPO` | `owner/repository`, e.g. `Markarrow44/drew-page` |
   | `GITHUB_BRANCH` | `main` |

4. Redeploy once so the settings take effect.

For local development copy `.env.example` to `.env` and fill in `SITE_PASSWORD` and `SESSION_SECRET`.

## Contact form

The form posts to `/api/contact`, which sends two emails through [Resend](https://resend.com): the inquiry to
Brydon Homes (Reply answers the customer) and a confirmation to the customer. The templates are in `src/lib/emails.ts`.

| Name (Vercel → Environment Variables) | Value |
| --- | --- |
| `RESEND_API_KEY` | API key from Resend with *Sending access*. Required. |
| `CONTACT_FROM` | optional: sender. Default: `Brydon Homes <website@brydonhomes.com>` |

Inquiries always go to the email address in the footer (`content/site.json`, editable in `/editor`).

Locally without `RESEND_API_KEY`, nothing is sent: the emails are written to `.email-preview/` instead.
