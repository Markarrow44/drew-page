// Runs before every build: makes smaller copies of the site's own photos so phones don't download
// desktop-sized files. Works for photos replaced in the /editor too. Originals are never changed.
import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const WIDTHS = [400, 640, 828, 1080, 1440, 1920];
const OUT = 'public/_astro/img'; // served with long-term caching; file names change with the photo
const CACHE = 'node_modules/.cache/brydon-images';
const MANIFEST = 'src/generated/images.json';

const found = new Set();
const collect = (v) => {
  if (Array.isArray(v)) v.forEach(collect);
  else if (v && typeof v === 'object') {
    if (typeof v.src === 'string' && /^\/(images|uploads)\/.+\.(webp|jpe?g|png|avif)$/i.test(v.src)) found.add(v.src);
    Object.values(v).forEach(collect);
  }
};
for (const f of await readdir('content', { recursive: true })) {
  if (f.endsWith('.json')) collect(JSON.parse(await readFile(path.join('content', f), 'utf8')));
}

await rm(OUT, { recursive: true, force: true });
await Promise.all([OUT, CACHE, path.dirname(MANIFEST)].map((d) => mkdir(d, { recursive: true })));

const manifest = {};
async function optimize(src) {
  const file = path.join('public', decodeURIComponent(src));
  try {
    const input = await readFile(file);
    const hash = createHash('sha256').update(input).digest('hex').slice(0, 10);
    const { width, height } = await sharp(input).metadata();
    const widths = [...new Set([...WIDTHS.filter((w) => w < width), Math.min(width, 1920)])];
    const base = path.basename(file, path.extname(file)).replace(/[^a-z0-9-]+/gi, '-').toLowerCase();
    const variants = [];
    for (const w of widths) {
      const name = `${base}-${hash}-${w}.webp`;
      const cached = path.join(CACHE, name);
      if (!(await stat(cached).catch(() => null))) {
        await writeFile(cached, await sharp(input).rotate().resize(w).webp({ quality: 76, effort: 4 }).toBuffer());
      }
      await copyFile(cached, path.join(OUT, name));
      variants.push([`/_astro/img/${name}`, w]);
    }
    manifest[src] = { width, height, variants };
  } catch (e) {
    // The page falls back to the original photo
    console.warn(`optimize-images: skipped ${src}: ${e.message}`);
  }
}
const queue = [...found].sort();
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (queue.length) await optimize(queue.shift());
  }),
);
await writeFile(MANIFEST, JSON.stringify(manifest));
console.log(`optimize-images: ${Object.keys(manifest).length} photos ready`);
