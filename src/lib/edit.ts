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

/** srcset only applies to the original images, not replaced ones */
export function srcset(l: Locals, img?: Img): string | undefined {
  if (!img?.srcset) return undefined;
  return src(l, img) === img.src ? img.srcset : undefined;
}

export function imgAttrs(l: Locals, img: Img | undefined, path: string) {
  return {
    src: src(l, img),
    srcset: srcset(l, img),
    sizes: img?.srcset ? img.sizes : undefined,
    alt: img?.alt ?? '',
    ...image(l, path),
  };
}
