import type { APIRoute } from 'astro';
import { isLoggedIn, unauthorized } from '../../../lib/auth';
import { getStorage, StorageError } from '../../../lib/storage';
import { isDocName, jsonResponse, strings } from '../../../lib/editor-server';

export const prerender = false;

interface Body {
  page: string;
  docs: Record<string, unknown>;
  deletes: string[];
  /** sha of each document when the editor loaded it (null = new document) */
  shas: Record<string, string | null>;
  pending: Record<string, string>;
}

/** Publishes the editor's changes as one commit (or writes local files in development) */
export const POST: APIRoute = async ({ request, cookies }) => {
  if (!isLoggedIn(cookies)) return unauthorized();
  let body: Body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid request' }, 400);
  }
  const docs = Object.fromEntries(Object.entries(body.docs ?? {}).filter(([n, d]) => isDocName(n) && d && typeof d === 'object'));
  const deletes = (body.deletes ?? []).filter((n) => isDocName(n) && n.startsWith('projects/'));
  const names = [...Object.keys(docs), ...deletes];
  if (!names.length) return jsonResponse({ ok: true, unchanged: true });

  try {
    const storage = getStorage();

    // Refuse to overwrite changes someone else saved after this editor was opened
    const current = await Promise.all(names.map((n) => storage.readDoc(n)));
    const stale = names.filter((n, i) => (current[i]?.sha ?? null) !== (body.shas?.[n] ?? null));
    if (stale.length) {
      return jsonResponse(
        { error: 'Someone else saved changes to this page after you opened it. Reload the editor to get their version, then make your changes again.', stale },
        409,
      );
    }

    // Uploaded photos that are still used get published with the content
    const used = new Set<string>();
    for (const d of Object.values(docs)) for (const s of strings(d)) if (s.startsWith('/uploads/')) used.add(s);
    const assets: Record<string, string> = {};
    for (const [path, ref] of Object.entries(body.pending ?? {})) {
      if (used.has(path) && /^\/uploads\/[\w./-]+$/.test(path)) assets['public' + path] = ref;
    }

    const label = (n: string) => (n.startsWith('projects/') ? `project "${n.slice(9)}"` : n);
    const parts = [
      ...Object.keys(docs).map(label),
      ...deletes.map((n) => `delete ${label(n)}`),
    ];
    const photos = Object.keys(assets).length;
    const message = `Site editor: ${parts.join(', ')}${photos ? ` (+${photos} photo${photos > 1 ? 's' : ''})` : ''}`;

    const commit = await storage.save({ docs, deletes, assets, message });
    return jsonResponse({ ok: true, commit, remote: storage.remote });
  } catch (e) {
    return jsonResponse({ error: (e as Error).message }, (e as StorageError).status ?? 500);
  }
};
