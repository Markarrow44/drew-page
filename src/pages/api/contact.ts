import type { APIRoute } from 'astro';
import { env, isDev } from '../../lib/env';
import { getDoc } from '../../lib/content';
import { jsonResponse } from '../../lib/editor-server';
import { confirmationEmail, inquiryEmail, type Inquiry } from '../../lib/emails';

export const prerender = false;

// Best effort only: each server instance keeps its own count
const WINDOW = 10 * 60 * 1000;
const LIMIT = 5;
const recent = new Map<string, number[]>();
function tooMany(ip: string) {
  const now = Date.now();
  if (recent.size > 1000) recent.clear();
  const hits = (recent.get(ip) ?? []).filter((t) => now - t < WINDOW);
  hits.push(now);
  recent.set(ip, hits);
  return hits.length > LIMIT;
}

interface Mail { to: string; replyTo: string; subject: string; html: string; text: string }

async function send(mail: Mail) {
  const key = env('RESEND_API_KEY');
  if (!key) {
    if (!isDev) throw new Error('RESEND_API_KEY is not set');
    // Local development without a key: keep the email as a file instead of sending it
    const { mkdir, writeFile } = await import('node:fs/promises');
    await mkdir('.email-preview', { recursive: true });
    const file = mail.subject.startsWith('New inquiry') ? 'inquiry' : 'confirmation';
    await writeFile(`.email-preview/${file}.html`, mail.html);
    await writeFile(`.email-preview/${file}.json`, JSON.stringify({ ...mail, html: undefined }, null, 2));
    return;
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: env('CONTACT_FROM') ?? 'Brydon Homes <website@brydonhomes.com>',
      to: [mail.to],
      reply_to: mail.replyTo,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

export const POST: APIRoute = async ({ request, clientAddress }) => {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonResponse({ error: 'invalid' }, 400);
  }
  const line = (name: string, max: number) =>
    String(form.get(name) ?? '').replace(/[\x00-\x1f\x7f]+/g, ' ').trim().slice(0, max);

  // Hidden field that people never see; only bots fill it in
  if (line('bh-extra', 10)) {
    console.warn('Contact form: dropped a submission caught by the spam trap');
    return jsonResponse({ ok: true });
  }

  const q: Inquiry = {
    firstName: line('First-Name', 100),
    lastName: line('Last-Name', 100),
    email: line('E-Mail', 254),
    phone: line('Phone', 50),
    budget: line('Budget-Type', 100),
    propertyType: line('Property-Types', 100),
    message: String(form.get('Project-description') ?? '').trim().slice(0, 5000),
  };
  if (Object.values(q).some((v) => !v) || !/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(q.email)) {
    return jsonResponse({ error: 'invalid' }, 422);
  }
  if (tooMany(clientAddress)) return jsonResponse({ error: 'rate' }, 429);

  const business = getDoc('site').footer;
  // Inquiries always go to the email address shown in the footer (content/site.json)
  const inbox: string = business.email;

  try {
    await send({ to: inbox, replyTo: q.email, ...inquiryEmail(q) });
  } catch (e) {
    console.error('Contact form: inquiry NOT delivered.', (e as Error).message);
    return jsonResponse({ error: 'send' }, 502);
  }
  // The inquiry has arrived, so a failed confirmation must not show the visitor an error
  try {
    await send({ to: q.email, replyTo: inbox, ...confirmationEmail(q, business) });
  } catch (e) {
    console.error('Contact form: confirmation to customer failed.', (e as Error).message);
  }
  return jsonResponse({ ok: true });
};
