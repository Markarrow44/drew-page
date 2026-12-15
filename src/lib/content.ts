// Site content lives in /content as JSON files. Pages read the copies bundled at build time;
// the editor reads the latest versions from GitHub (or the local files in dev).

const files = import.meta.glob('/content/**/*.json', { eager: true, import: 'default' });

/** Document name ("home", "projects/seward-place") -> repo path */
export const docPath = (name: string) => `content/${name}.json`;

const bundled: Record<string, any> = {};
for (const [file, data] of Object.entries(files)) {
  bundled[file.replace(/^\/content\//, '').replace(/\.json$/, '')] = data;
}

export type Docs = Record<string, any>;

export function getDoc(name: string): any {
  const doc = bundled[name];
  if (!doc) throw new Error(`Missing content file: ${docPath(name)}`);
  return doc;
}

export function hasDoc(name: string) {
  return name in bundled;
}

export function projectSlugs(): string[] {
  return Object.keys(bundled)
    .filter((n) => n.startsWith('projects/'))
    .map((n) => n.slice('projects/'.length));
}

/** The documents each kind of page needs */
export function docsForPage(page: string, all: (name: string) => any, slugs: string[]): Docs {
  const docs: Docs = { site: all('site') };
  if (page === 'home') docs.home = all('home');
  if (page === 'portfolio' || page.startsWith('projects/')) {
    docs.portfolio = all('portfolio');
    for (const s of slugs) docs[`projects/${s}`] = all(`projects/${s}`);
  }
  return docs;
}

/** Projects in the order chosen on the portfolio page, then any others */
export function orderedProjects(docs: Docs): { slug: string; doc: any }[] {
  const order: string[] = docs.portfolio?.projects ?? [];
  const slugs = Object.keys(docs)
    .filter((n) => n.startsWith('projects/'))
    .map((n) => n.slice(9));
  const sorted = [...order.filter((s) => slugs.includes(s)), ...slugs.filter((s) => !order.includes(s))];
  return sorted.map((slug) => ({ slug, doc: docs[`projects/${slug}`] }));
}

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
