// Helpers that mark elements as editable. Outside the editor they return nothing,
// so the public pages carry no editor markup.

export interface EditState {
  /** image path -> staged upload ref, for images uploaded but not saved yet */
  pending: Record<string, string>;
  /** true when content is stored on GitHub (images not deployed yet are proxied) */
  remote: boolean;
}

export interface Img {
  src: string;
  alt?: string;
  srcset?: string;
  sizes?: string;
  width?: number | string;
  height?: number | string;
}

type Locals = { edit?: EditState };

const on = (l: Locals) => !!l.edit;

/** Plain text field */
export const text = (l: Locals, path: string) => (on(l) ? { 'data-edit': path } : {});
/** Formatted text field (paragraphs, bold, italic, links) */
export const rich = (l: Locals, path: string) => (on(l) ? { 'data-edit': path, 'data-edit-rich': '' } : {});
/** Image field; `bg` for CSS background images */
export const image = (l: Locals, path: string, bg?: 'bg' | 'bg-gradient') =>
  on(l) ? { 'data-edit-img': path, ...(bg ? { 'data-edit-bg': bg } : {}) } : {};
/** Link target field */
export const href = (l: Locals, path: string) => (on(l) ? { 'data-edit-href': path } : {});
/** A list whose items can be reordered, duplicated and removed */
export const list = (l: Locals, path: string, label: string) =>
  on(l) ? { 'data-edit-list': path, 'data-edit-label': label } : {};
export const item = (l: Locals, index: number) => (on(l) ? { 'data-edit-item': String(index) } : {});

export const editing = on;

/** Image URL as it should be shown (the editor shows unsaved and not-yet-deployed uploads through a proxy) */
export function src(l: Locals, img?: Img): string {
  const s = img?.src ?? '';
  if (!l.edit || !s) return s;
  const ref = l.edit.pending[s];
  if (ref) return `/api/editor/pending?ref=${encodeURIComponent(ref)}`;
  if (l.edit.remote && s.startsWith('/uploads/')) return `/api/editor/file?path=${encodeURIComponent('public' + s)}`;
  return s;
}

interface Optimized { width: number; height: number; variants: [string, number][] }
// Written by scripts/optimize-images.mjs before each build; absent in local development
const optimized: Record<string, Optimized> =
  Object.values(import.meta.glob('/src/generated/images.json', { eager: true, import: 'default' }))[0] as any ?? {};

/** Hero photo as [phone, larger screens] */
export function heroImage(l: Locals, img?: Img): [string, string] | undefined {
  const full = src(l, img);
  if (!img || !full) return undefined;
  if (on(l)) return [full, full];
  const sizes: [string, number][] =
    optimized[img.src]?.variants ??
    (img.srcset ?? '').split(/,\s+/).filter(Boolean).map((s) => [s.split(' ')[0], parseInt(s.split(' ')[1])]);
  const pick = (w: number) => (sizes.find(([, n]) => n >= w) ?? sizes.at(-1))?.[0] ?? full;
  return [pick(1080), pick(1440)];
}

/** Photo for the full-screen viewer: a large version plus a small one for the thumbnail strip */
export function viewerPhoto(l: Locals, img: Img & Record<string, any>) {
  const variants = on(l) ? undefined : optimized[img.src]?.variants;
  const full = variants?.at(-1)?.[0] ?? src(l, img);
  return { src: full, thumb: variants?.[0][0] ?? full, width: img.width, height: img.height };
}

/** srcset only applies to the original images, not replaced ones */
export function srcset(l: Locals, img?: Img): string | undefined {
  if (!img?.srcset) return undefined;
  return src(l, img) === img.src ? img.srcset : undefined;
}

/** `sizes`: how wide the photo is shown, so the browser can pick the smallest sharp file */
export function imgAttrs(l: Locals, img: Img | undefined, path: string, sizes?: string) {
  const opt = img && !on(l) ? optimized[img.src] : undefined;
  if (img && opt) {
    return {
      src: opt.variants.at(-1)![0],
      srcset: opt.variants.map(([u, w]) => `${u} ${w}w`).join(', '),
      sizes: sizes ?? img.sizes ?? '100vw',
      width: opt.width,
      height: opt.height,
      alt: img.alt ?? '',
      decoding: 'async' as const,
    };
  }
  return {
    src: src(l, img),
    srcset: srcset(l, img),
    sizes: img?.srcset ? (sizes ?? img.sizes) : undefined,
    alt: img?.alt ?? '',
    ...image(l, path),
  };
}
