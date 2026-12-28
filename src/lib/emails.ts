// The two emails sent when someone fills in the contact form.
// Email apps only support simple HTML, so this uses tables and inline styles.

export interface Inquiry {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  budget: string;
  propertyType: string;
  message: string;
}

export interface Business {
  email: string;
  phone: string;
  license: string;
}

const SITE = 'https://www.brydonhomes.com';
const FONT = "'Mona Sans',Helvetica,Arial,sans-serif";
const LOGO_GREEN = '#407326';
const LINE = '#e4e4e6';
const BLACK = '#1a1a1a';
const GREEN = '#c8e1a0';
const GRAY = '#6b6b6b';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const telHref = (s: string) => 'tel:' + s.replace(/[^\d+]/g, '');

function layout(preheader: string, body: string, footer: string) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>Brydon Homes</title>
</head>
<body style="margin:0;padding:0;background:#f0f0f2;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f0f0f2;">
<tr><td align="center" style="padding:32px 14px 40px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:100%;">
<tr><td style="padding:4px 8px 22px;">
<a href="${SITE}"><img src="${SITE}/images/email-logo.png" width="170" alt="Brydon Homes" style="display:block;border:0;width:170px;height:auto;color:${BLACK};font:700 22px ${FONT};"></a>
</td></tr>
<tr><td style="background:#ffffff;border-radius:24px;padding:38px 36px 34px;font-family:${FONT};color:${BLACK};font-size:16px;line-height:1.6;">
${body}
</td></tr>
<tr><td style="padding:26px 8px 0;font-family:${FONT};color:${GRAY};font-size:12px;line-height:1.6;">
${footer}
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

/** `accent` is the word shown in the logo green */
const heading = (before: string, accent: string, after: string) =>
  `<h1 style="margin:0 0 14px;font-size:30px;line-height:1.2;font-weight:700;">${before} <span style="color:${LOGO_GREEN};">${accent}</span> ${after}</h1>`;

const button = (href: string, label: string) =>
  `<a href="${esc(href)}" style="display:inline-block;background:${GREEN};color:${BLACK};text-decoration:none;font-weight:700;font-size:15px;padding:15px 30px;border-radius:999px;">${esc(label)}</a>`;

/** Sent to Brydon Homes */
export function inquiryEmail(q: Inquiry) {
  const name = `${q.firstName} ${q.lastName}`;
  const rows: [string, string, string?][] = [
    ['Name', name],
    ['Email', q.email, `mailto:${q.email}`],
    ['Phone', q.phone, telHref(q.phone)],
    ['Budget', q.budget],
    ['Property type', q.propertyType],
    ['Project', q.message],
  ];
  const table = rows
    .map(
      ([label, value, link]) => `<tr>
<td width="120" valign="top" style="padding:14px 14px 14px 0;border-bottom:1px solid ${LINE};font-size:13px;line-height:1.7;color:${GRAY};">${label}</td>
<td valign="top" style="padding:14px 0;border-bottom:1px solid ${LINE};font-size:15px;line-height:1.55;word-break:break-word;${label === 'Name' ? 'font-weight:700;' : ''}">${
        link
          ? `<a href="${esc(link)}" style="color:${LOGO_GREEN};text-decoration:none;font-weight:700;">${esc(value)}</a>`
          : esc(value).replace(/\r?\n/g, '<br>')
      }</td>
</tr>`,
    )
    .join('');
  const sent = new Date().toLocaleString('en-US', { timeZone: 'America/New_York', dateStyle: 'medium', timeStyle: 'short' });

  return {
    subject: `New inquiry: ${name} (${q.propertyType})`,
    html: layout(
      `${q.budget} · ${q.message.slice(0, 90)}`,
      `${heading('Congratulations, someone', 'submitted', 'your form')}
<p style="margin:0 0 24px;">Here’s what ${esc(name)} sent through the contact form.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid ${LINE};">${table}</table>
<p style="margin:28px 0 0;">${button(`mailto:${q.email}?subject=${encodeURIComponent('Your Brydon Homes inquiry')}`, `Reply to ${q.firstName}`)}</p>
<p style="margin:16px 0 0;font-size:14px;font-style:italic;color:${LOGO_GREEN};">Or just hit reply on this email. It goes straight to ${esc(q.firstName)}.</p>`,
      `Sent from the contact form on brydonhomes.com · ${sent} ET`,
    ),
    text: `New inquiry from ${name}

${rows.map(([l, v]) => `${l}: ${v}`).join('\n')}

Sent from the contact form on brydonhomes.com, ${sent} ET.
Replying to this email answers the customer directly.`,
  };
}

/**
 * Sent to the customer. Contains nothing they typed except a plain first name, so the form
 * can't be used to send someone else's text or links to strangers.
 */
export function confirmationEmail(q: Inquiry, b: Business) {
  const name = /^[\p{L}\p{M}' ’.-]{1,40}$/u.test(q.firstName) && !/\.\S/.test(q.firstName) ? q.firstName : '';
  const hi = name ? `Hi ${name},` : 'Hello,';
  const p = (s: string) => `<p style="margin:0 0 18px;">${s}</p>`;
  return {
    subject: 'We received your inquiry | Brydon Homes',
    html: layout(
      'Thank you for reaching out. We will be in touch about your project.',
      `${heading('Thank you for', 'reaching out', '')}
${p(esc(hi))}
${p('We received your inquiry and will be in touch to talk about your project.')}
${p(`If you would like to add anything, simply reply to this email or call us at <a href="${telHref(b.phone)}" style="color:${LOGO_GREEN};text-decoration:none;font-weight:700;white-space:nowrap;">${esc(b.phone)}</a>.`)}
<p style="margin:0 0 28px;">Brydon Homes</p>
${button(`${SITE}/portfolio`, 'See our work')}`,
      `Brydon Homes<br><a href="mailto:${esc(b.email)}" style="color:${GRAY};">${esc(b.email)}</a> · <a href="${telHref(b.phone)}" style="color:${GRAY};">${esc(b.phone)}</a><br>${esc(b.license)}<br><br>You are receiving this because this address was entered in the contact form on brydonhomes.com. If that wasn't you, you can ignore this email.`,
    ),
    text: `${hi}

We received your inquiry and will be in touch to talk about your project.

If you would like to add anything, simply reply to this email or call us at ${b.phone}.

Brydon Homes
${b.email} | ${b.phone}
${b.license}

You are receiving this because this address was entered in the contact form on brydonhomes.com. If that wasn't you, you can ignore this email.`,
  };
}
