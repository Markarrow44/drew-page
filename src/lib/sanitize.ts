// Keeps only simple formatting in editable rich text: paragraphs, line breaks, bold, italic, links.

const ALLOWED = new Set(['p', 'br', 'strong', 'b', 'em', 'i', 'a']);
const SAFE_HREF = /^(https?:|mailto:|tel:|\/|#)/i;

const escapeAttr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export function sanitizeRich(html: string): string {
  if (!html) return '';
  let out = String(html)
    // drop dangerous elements together with their contents
    .replace(/<(script|style|iframe|object|embed|template|svg|math)[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');

  out = out.replace(/<\/?([a-zA-Z0-9]+)([^>]*)>/g, (tag, rawName: string, attrs: string) => {
    let name = rawName.toLowerCase();
    if (name === 'div') name = 'p'; // contenteditable creates divs for new lines
    if (!ALLOWED.has(name)) return '';
    if (name === 'b') name = 'strong';
    if (name === 'i') name = 'em';
    const closing = tag.startsWith('</');
    if (closing) return name === 'br' ? '' : `</${name}>`;
    if (name === 'a') {
      const m = /href\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs);
      const href = (m?.[2] ?? m?.[3] ?? m?.[4] ?? '').replace(/&amp;/g, '&').trim();
      if (!SAFE_HREF.test(href)) return '<a>';
      const external = /^https?:/i.test(href);
      return `<a href="${escapeAttr(href)}"${external ? ' target="_blank" rel="noopener"' : ''}>`;
    }
    return name === 'br' ? '<br>' : `<${name}>`;
  });

  // Any remaining angle bracket that is not one of our tags gets escaped
  out = out.replace(/<(?!\/?(p|br|strong|em|a)[\s>])/g, '&lt;');
  return out.replace(/<p>\s*<\/p>/g, '').trim();
}

/** Plain text field: strip all markup */
export function sanitizeText(s: string): string {
  return String(s ?? '').replace(/<[^>]*>/g, '').replace(/ /g, ' ').trim();
}
