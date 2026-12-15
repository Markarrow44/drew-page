import type { APIRoute } from 'astro';
import { isLoggedIn, unauthorized } from '../../../lib/auth';
import { getStorage } from '../../../lib/storage';
import { imageResponse } from '../../../lib/editor-server';

export const prerender = false;

/** Shows a photo that was uploaded in the editor but not saved yet */
export const GET: APIRoute = async ({ url, cookies }) => {
  if (!isLoggedIn(cookies)) return unauthorized();
  const bytes = await getStorage().readStaged(url.searchParams.get('ref') ?? '');
  return bytes ? imageResponse(bytes) : new Response('Not found', { status: 404 });
};
