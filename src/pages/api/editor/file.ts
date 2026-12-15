import type { APIRoute } from 'astro';
import { isLoggedIn, unauthorized } from '../../../lib/auth';
import { getStorage } from '../../../lib/storage';
import { imageResponse } from '../../../lib/editor-server';

export const prerender = false;

/** Shows a saved photo straight from the repository, before the new deploy is live */
export const GET: APIRoute = async ({ url, cookies }) => {
  if (!isLoggedIn(cookies)) return unauthorized();
  try {
    const bytes = await getStorage().readFile(url.searchParams.get('path') ?? '');
    return bytes ? imageResponse(bytes) : new Response('Not found', { status: 404 });
  } catch {
    return new Response('Bad request', { status: 400 });
  }
};
