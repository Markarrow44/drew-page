// One shared password (SITE_PASSWORD) protects the project pages and the editor.
// After logging in, a signed cookie keeps the visitor logged in for 14 days.
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { AstroCookies } from 'astro';
import { env, isDev } from './env';

export const COOKIE = 'bh_session';
const DAYS = 14;

function secret(): string {
  const s = env('SESSION_SECRET');
  if (s) return s;
  if (isDev) return 'local-dev-secret';
  throw new Error('SESSION_SECRET is not set');
}

const sign = (value: string) => createHmac('sha256', secret()).update(value).digest('base64url');

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function passwordConfigured() {
  return !!env('SITE_PASSWORD');
}

export function checkPassword(input: string): boolean {
  const pw = env('SITE_PASSWORD');
  if (!pw) return false;
  // compare hashes so the comparison takes the same time whatever the length
  const h = (s: string) => createHmac('sha256', 'pw').update(s).digest('hex');
  return safeEqual(h(input), h(pw));
}

export function startSession(cookies: AstroCookies) {
  const exp = String(Date.now() + DAYS * 864e5);
  cookies.set(COOKIE, `${exp}.${sign(exp)}`, {
    httpOnly: true,
    secure: !isDev,
    sameSite: 'lax',
    path: '/',
    maxAge: DAYS * 86400,
  });
}

export function endSession(cookies: AstroCookies) {
  cookies.delete(COOKIE, { path: '/' });
}

export function isLoggedIn(cookies: AstroCookies): boolean {
  const v = cookies.get(COOKIE)?.value;
  if (!v) return false;
  const [exp, sig] = v.split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  try {
    return safeEqual(sig, sign(exp));
  } catch {
    return false;
  }
}

/** Only allow redirects back to pages on this site */
export function safeNext(next: string | null | undefined, fallback = '/'): string {
  return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') ? next : fallback;
}

export function loginRedirect(url: URL) {
  const next = url.pathname + url.search;
  return new Response(null, { status: 302, headers: { Location: `/login?next=${encodeURIComponent(next)}` } });
}

export function unauthorized() {
  return new Response(JSON.stringify({ error: 'Not logged in' }), {
    status: 401,
    headers: { 'Content-Type': 'application/json' },
  });
}
