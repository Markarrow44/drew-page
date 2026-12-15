import type { APIRoute } from 'astro';
import { isLoggedIn, unauthorized } from '../../../lib/auth';
import { getStorage, StorageError } from '../../../lib/storage';
import { EXT_FOR_TYPE, jsonResponse } from '../../../lib/editor-server';
import { slugify } from '../../../lib/content';

export const prerender = false;
const MAX = 4 * 1024 * 1024;

/** Stores an uploaded photo (not yet published) and returns the path it will have once saved */
export const POST: APIRoute = async ({ request, cookies, url }) => {
  if (!isLoggedIn(cookies)) return unauthorized();
  const type = (request.headers.get('content-type') ?? '').split(';')[0].trim();
  const ext = EXT_FOR_TYPE[type];
  if (!ext) return jsonResponse({ error: 'Only WebP, JPEG, PNG or AVIF images can be uploaded.' }, 415);
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (!bytes.length) return jsonResponse({ error: 'Empty file' }, 400);
  if (bytes.length > MAX) return jsonResponse({ error: 'Image is too large (max 4 MB after compression).' }, 413);

  try {
    const ref = await getStorage().stage(bytes);
    const now = new Date();
    const month = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
    const base = slugify(url.searchParams.get('name')?.replace(/\.[a-z0-9]+$/i, '') ?? '') || 'image';
    const path = `/uploads/${month}/${base}-${ref.slice(0, 8)}.${ext}`;
    return jsonResponse({ path, ref });
  } catch (e) {
    return jsonResponse({ error: (e as Error).message }, (e as StorageError).status ?? 500);
  }
};
