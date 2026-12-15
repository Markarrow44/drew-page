// In-page site editor. Text is edited directly on the page; images, lists and projects through
// small floating controls. Unsaved work is kept in localStorage. Structural changes (adding,
// moving or removing items) re-render the page on the server with the draft content.

type Docs = Record<string, any>;
interface State {
  page: string;
  docs: Docs;
  shas: Record<string, string | null>;
  pending: Record<string, string>;
  deletes: string[];
  projects: { slug: string; title: string }[];
  remote: boolean;
  posted: boolean;
}
interface Draft {
  page: string;
  docs: Docs;
  shas: Record<string, string | null>;
  pending: Record<string, string>;
  deletes: string[];
  baseline: Docs;
  savedAt: number;
}

const state: State = JSON.parse(document.getElementById('editor-state')!.textContent!);
const KEY = 'bh-editor-draft:' + state.page;

// A page shown with draft content came from a form POST. Turn the history entry into a plain
// page view, so a refresh loads normally (and offers to restore the draft) instead of re-sending it.
if (state.posted) history.replaceState(null, '', location.pathname);
const $ = <T extends Element = HTMLElement>(s: string, root: ParentNode = document) => root.querySelector<T>(s)!;
const $$ = <T extends Element = HTMLElement>(s: string, root: ParentNode = document) => [...root.querySelectorAll<T>(s)];
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

const statusEl = $('.ed-status');
const saveBtn = $<HTMLButtonElement>('[data-ed-action="save"]');
const discardBtn = $<HTMLButtonElement>('[data-ed-action="discard"]');
const banner = $('.ed-banner');

// ------------------------------------------------------------------ draft & dirty state

const stored: Draft | null = (() => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || 'null');
  } catch {
    return null;
  }
})();

// The content as last saved; used to work out what changed
let baseline: Docs = state.posted && stored ? stored.baseline : clone(state.docs);
let dirty = state.posted;
let leaving = false;

function persist() {
  const d: Draft = {
    page: state.page,
    docs: state.docs,
    shas: state.shas,
    pending: state.pending,
    deletes: state.deletes,
    baseline,
    savedAt: Date.now(),
  };
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
  } catch {
    /* storage full: changes still live in the page */
  }
}

function setStatus(text: string, kind: '' | 'ok' | 'error' | 'busy' = '') {
  statusEl.textContent = text;
  statusEl.dataset.kind = kind;
}

function markDirty() {
  dirty = true;
  saveBtn.disabled = false;
  discardBtn.disabled = false;
  setStatus('Unsaved changes');
  persist();
}

if (dirty) markDirty();

window.addEventListener('beforeunload', (e) => {
  if (dirty && !leaving) e.preventDefault();
});

// Offer to restore unsaved work after a reload or crash
if (!state.posted && stored && Object.keys(stored.docs).length) {
  const sameBase = Object.keys(stored.shas).every((n) => (stored.shas[n] ?? null) === (state.shas[n] ?? null));
  const when = new Date(stored.savedAt).toLocaleString();
  if (sameBase) {
    showBanner(`You have unsaved changes from ${when}.`, [
      ['Restore them', () => render(stored.page, stored)],
      ['Throw them away', () => { localStorage.removeItem(KEY); hideBanner(); }],
    ]);
  } else {
    showBanner(`Unsaved changes from ${when} can’t be restored because the page has been saved since then.`, [
      ['OK', () => { localStorage.removeItem(KEY); hideBanner(); }],
    ]);
  }
}

function showBanner(text: string, actions: [string, () => void][]) {
  banner.replaceChildren(
    Object.assign(document.createElement('span'), { textContent: text }),
    ...actions.map(([label, fn]) => {
      const b = Object.assign(document.createElement('button'), { type: 'button', textContent: label, className: 'ed-btn' });
      b.addEventListener('click', fn);
      return b;
    }),
  );
  banner.hidden = false;
}
function hideBanner() {
  banner.hidden = true;
}

// ------------------------------------------------------------------ content paths ("doc:a.b.0.c")

function parse(path: string): [string, string[]] {
  const i = path.indexOf(':');
  return [path.slice(0, i), path.slice(i + 1).split('.').filter(Boolean)];
}
function getAt(path: string): any {
  const [doc, keys] = parse(path);
  return keys.reduce((o, k) => (o == null ? o : o[k]), state.docs[doc]);
}
function setAt(path: string, value: unknown) {
  const [doc, keys] = parse(path);
  let o = state.docs[doc];
  keys.slice(0, -1).forEach((k) => (o = o[k]));
  o[keys[keys.length - 1]] = value;
}

// ------------------------------------------------------------------ re-render with the draft

function render(page = state.page, draft?: Partial<Draft>) {
  const d = draft ?? state;
  if (draft?.baseline) baseline = draft.baseline;
  persistFor(page, d);
  sessionStorage.setItem('ed-scroll', JSON.stringify({ page, y: page === state.page ? scrollY : 0 }));
  const form = $<HTMLFormElement>('.ed-render');
  form.action = '/editor/' + page;
  (form.elements.namedItem('draft') as HTMLInputElement).value = JSON.stringify({
    docs: d.docs,
    shas: d.shas,
    pending: d.pending,
    deletes: d.deletes,
  });
  leaving = true;
  form.submit();
}

function persistFor(page: string, d: Partial<Draft>) {
  const draft: Draft = {
    page,
    docs: d.docs!,
    shas: d.shas!,
    pending: d.pending!,
    deletes: d.deletes ?? [],
    baseline,
    savedAt: Date.now(),
  };
  localStorage.setItem('bh-editor-draft:' + page, JSON.stringify(draft));
  if (page !== state.page) localStorage.removeItem(KEY);
}

// Restore scroll position after a re-render
try {
  const s = JSON.parse(sessionStorage.getItem('ed-scroll') || 'null');
  if (s && s.page === state.page) {
    sessionStorage.removeItem('ed-scroll');
    requestAnimationFrame(() => scrollTo(0, s.y));
  }
} catch {}

// ------------------------------------------------------------------ text

const plainOnly = (() => {
  const t = document.createElement('div');
  t.contentEditable = 'plaintext-only';
  return t.contentEditable === 'plaintext-only';
})();

for (const el of $$('[data-edit]')) {
  const rich = el.hasAttribute('data-edit-rich');
  el.contentEditable = rich || !plainOnly ? 'true' : 'plaintext-only';
  el.spellcheck = true;
  el.classList.add('ed-text');
  if (!el.dataset.placeholder) el.dataset.placeholder = 'Click to add text';
  const path = el.dataset.edit!;

  el.addEventListener('input', () => {
    if (rich) setAt(path, el.innerHTML);
    else setAt(path, el.innerText.replace(/\n+$/, ''));
    // Keep the same field elsewhere on the page in sync (e.g. a title shown twice)
    for (const other of $$(`[data-edit="${CSS.escape(path)}"]`)) if (other !== el && !rich) other.innerText = getAt(path);
    markDirty();
  });
  el.addEventListener('keydown', (e) => {
    if (!rich && e.key === 'Enter') {
      e.preventDefault();
      el.blur();
    }
  });
  el.addEventListener('paste', (e) => {
    // paste as plain text so no outside formatting comes along
    e.preventDefault();
    const t = e.clipboardData?.getData('text/plain') ?? '';
    document.execCommand('insertText', false, rich ? t : t.replace(/\s*\n\s*/g, ' '));
  });
}

// Links and buttons on the page should not navigate or submit while editing
document.addEventListener(
  'click',
  (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('.ed-bar, .ed-float, .ed-banner, .ed-add, .ed-render')) return;
    const a = t.closest('a, button, input[type="submit"], label');
    if (a) e.preventDefault();
  },
  true,
);
document.addEventListener('submit', (e) => {
  if (!(e.target as HTMLElement).classList.contains('ed-render')) e.preventDefault();
}, true);

// ------------------------------------------------------------------ floating controls

const itemBar = $('.ed-item-bar');
const imgBar = $('.ed-img-bar');
const linkBar = $('.ed-link-bar');
const richBar = $('.ed-rich-bar');
let itemTarget: HTMLElement | null = null;
let imgTarget: HTMLElement | null = null;
let linkTarget: HTMLElement | null = null;
let hideTimer = 0;

function place(bar: HTMLElement, target: HTMLElement, corner: 'tl' | 'tr' | 'bl') {
  const r = target.getBoundingClientRect();
  bar.hidden = false;
  const w = bar.offsetWidth;
  // list controls sit just above the item so they never cover its text
  const above = r.top - bar.offsetHeight - 4;
  const top = corner === 'bl' ? r.bottom + 4 : corner === 'tr' && above >= 56 ? above : Math.max(56, r.top + 6);
  let left = corner === 'tr' ? r.right - w - 6 : r.left + 6;
  left = Math.min(Math.max(6, left), innerWidth - w - 6);
  bar.style.top = `${Math.min(top, innerHeight - 40)}px`;
  bar.style.left = `${left}px`;
}

document.addEventListener('mouseover', (e) => {
  const t = e.target as HTMLElement;
  if (t.closest('.ed-float')) {
    clearTimeout(hideTimer);
    return;
  }
  const item = t.closest<HTMLElement>('[data-edit-item]');
  const img = t.closest<HTMLElement>('[data-edit-img]');
  const link = t.closest<HTMLElement>('[data-edit-href]');
  if (!item && !img && !link) {
    clearTimeout(hideTimer);
    hideTimer = window.setTimeout(hideBars, 350);
    return;
  }
  clearTimeout(hideTimer);
  itemTarget = item;
  imgTarget = img;
  linkTarget = link;
  item ? place(itemBar, item, 'tr') : (itemBar.hidden = true);
  img ? place(imgBar, img, 'tl') : (imgBar.hidden = true);
  link ? place(linkBar, link, 'bl') : (linkBar.hidden = true);
  // background images have no alt text; the project list cannot be duplicated
  ($('[data-ed-img="alt"]', imgBar) as HTMLElement).hidden = !!img?.dataset.editBg;
  const listEl = item?.closest<HTMLElement>('[data-edit-list]');
  const isProjects = listEl?.dataset.editList === 'portfolio:projects';
  ($('[data-ed-item="duplicate"]', itemBar) as HTMLElement).hidden = isProjects;
  ($('[data-ed-item="remove"]', itemBar) as HTMLElement).title = isProjects ? 'Hide from portfolio (the project is kept)' : 'Remove';
});

function hideBars() {
  itemBar.hidden = imgBar.hidden = linkBar.hidden = true;
}
addEventListener('scroll', hideBars, { passive: true });

// ------------------------------------------------------------------ lists

itemBar.addEventListener('click', (e) => {
  const action = (e.target as HTMLElement).closest<HTMLElement>('[data-ed-item]')?.dataset.edItem;
  if (!action || !itemTarget) return;
  const listEl = itemTarget.closest<HTMLElement>('[data-edit-list]')!;
  const path = listEl.dataset.editList!;
  const label = listEl.dataset.editLabel || 'item';
  const arr: any[] = getAt(path);
  const i = Number(itemTarget.dataset.editItem);
  if (action === 'up' && i > 0) [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
  else if (action === 'down' && i < arr.length - 1) [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]];
  else if (action === 'duplicate') arr.splice(i + 1, 0, clone(arr[i]));
  else if (action === 'remove') {
    const msg = path === 'portfolio:projects' ? 'Hide this project from the portfolio page? (The project itself is kept.)' : `Remove this ${label}?`;
    if (!confirm(msg)) return;
    arr.splice(i, 1);
  } else return;
  markDirty();
  render();
});

/** Blank item for an empty list, based on what the list holds */
function blankItem(path: string): any {
  const key = path.split('.').pop()!.split(':').pop()!;
  const blanks: Record<string, any> = {
    stats: { value: '', label: '' },
    overview: { label: '', value: '' },
    features: 'New feature',
    social: { label: 'link', url: 'https://' },
    items: path.includes('faq') ? { q: 'New question', a: '' } : { title: 'New item', text: '', image: { src: '', alt: '' } },
  };
  return clone(blanks[key] ?? {});
}

for (const btn of $$('[data-edit-add]')) {
  btn.addEventListener('click', async () => {
    const path = btn.dataset.editAdd!;
    const arr: any[] = getAt(path);
    if (btn.hasAttribute('data-edit-add-images')) {
      const files = await pickFiles(true);
      if (!files.length) return;
      for (const [n, f] of files.entries()) {
        setStatus(`Uploading photo ${n + 1} of ${files.length}…`, 'busy');
        try {
          const up = await upload(f);
          arr.push({ src: up.path, alt: '' });
        } catch (err) {
          setStatus((err as Error).message, 'error');
          return;
        }
      }
    } else {
      arr.push(arr.length ? clone(arr[arr.length - 1]) : blankItem(path));
    }
    markDirty();
    render();
  });
}

// ------------------------------------------------------------------ images

const fileInput = $<HTMLInputElement>('.ed-file');
function pickFiles(multiple: boolean): Promise<File[]> {
  return new Promise((resolve) => {
    fileInput.multiple = multiple;
    fileInput.value = '';
    const done = () => resolve([...(fileInput.files ?? [])]);
    fileInput.addEventListener('change', done, { once: true });
    fileInput.addEventListener('cancel', () => resolve([]), { once: true });
    fileInput.click();
  });
}

/** Shrinks big photos and converts them to WebP before uploading */
async function compress(file: File): Promise<Blob> {
  const MAX = 2400;
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
  } catch {
    throw new Error(`“${file.name}” could not be read. Please use a JPEG, PNG or WebP photo.`);
  }
  const scale = Math.min(1, MAX / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const toBlob = (type: string, q: number) => new Promise<Blob | null>((r) => canvas.toBlob(r, type, q));
  let blob = await toBlob('image/webp', 0.82);
  if (!blob || blob.type !== 'image/webp') blob = await toBlob('image/jpeg', 0.85);
  if (!blob) throw new Error('Could not process the photo.');
  return blob;
}

async function upload(file: File): Promise<{ path: string; ref: string; preview: string }> {
  const blob = await compress(file);
  const res = await fetch('/api/editor/upload?name=' + encodeURIComponent(file.name), {
    method: 'POST',
    headers: { 'Content-Type': blob.type },
    body: blob,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) throw new Error('You were logged out. Log in again in another tab, then try again.');
  if (!res.ok) throw new Error(data.error || 'Upload failed');
  state.pending[data.path] = data.ref;
  return { ...data, preview: URL.createObjectURL(blob) };
}

imgBar.addEventListener('click', async (e) => {
  const action = (e.target as HTMLElement).closest<HTMLElement>('[data-ed-img]')?.dataset.edImg;
  const el = imgTarget;
  if (!action || !el) return;
  const path = el.dataset.editImg!;
  const current = getAt(path) ?? {};

  if (action === 'alt') {
    const alt = prompt('Describe the photo for people using screen readers (alt text):', current.alt ?? '');
    if (alt === null) return;
    setAt(path, { ...current, alt: alt.trim() });
    el.setAttribute('alt', alt.trim());
    markDirty();
    return;
  }

  const [file] = await pickFiles(false);
  if (!file) return;
  setStatus('Uploading photo…', 'busy');
  try {
    const up = await upload(file);
    const next = { ...current, src: up.path };
    delete next.srcset;
    delete next.sizes;
    delete next.width;
    delete next.height;
    setAt(path, next);
    if (el.dataset.editBg) {
      el.style.backgroundImage = el.dataset.editBg === 'bg-gradient'
        ? `linear-gradient(88deg, #000000b3, #0003), url("${up.preview}")`
        : `url("${up.preview}")`;
    } else {
      const img = el as HTMLImageElement;
      img.removeAttribute('srcset');
      img.src = up.preview;
    }
    markDirty();
  } catch (err) {
    setStatus((err as Error).message, 'error');
  }
});

// ------------------------------------------------------------------ links

linkBar.addEventListener('click', () => {
  const el = linkTarget;
  if (!el) return;
  const path = el.dataset.editHref!;
  const url = prompt('Link address (https://…, mailto:… or /page):', getAt(path) ?? '');
  if (url === null) return;
  const clean = url.trim();
  if (clean && !/^(https?:\/\/|mailto:|tel:|\/)/i.test(clean)) {
    alert('Links must start with https://, mailto:, tel: or /');
    return;
  }
  setAt(path, clean);
  (el as HTMLAnchorElement).href = clean;
  markDirty();
});

// ------------------------------------------------------------------ formatted text toolbar

document.addEventListener('focusin', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-edit-rich]');
  if (el) place(richBar, el, 'tl'), (richBar.style.top = `${Math.max(56, el.getBoundingClientRect().top - 40)}px`);
});
document.addEventListener('focusout', (e) => {
  const next = (e as FocusEvent).relatedTarget as HTMLElement | null;
  if (!next?.closest('.ed-rich-bar')) richBar.hidden = true;
});
richBar.addEventListener('mousedown', (e) => e.preventDefault()); // keep the text selection
richBar.addEventListener('click', (e) => {
  const cmd = (e.target as HTMLElement).closest<HTMLElement>('[data-ed-rich]')?.dataset.edRich;
  if (!cmd) return;
  if (cmd === 'link') {
    const url = prompt('Link address (https://…, mailto:… or /page):', 'https://');
    if (!url || !/^(https?:\/\/|mailto:|tel:|\/)/i.test(url.trim())) return;
    document.execCommand('createLink', false, url.trim());
  } else {
    document.execCommand(cmd);
  }
  document.activeElement?.dispatchEvent(new Event('input', { bubbles: true }));
});

// ------------------------------------------------------------------ pages & projects

const pageSelect = $<HTMLSelectElement>('#ed-page');
pageSelect.addEventListener('change', () => {
  const target = pageSelect.value;
  if (dirty && !confirm('You have unsaved changes on this page. Leave without saving? (Choose Cancel, then Save, to keep them.)')) {
    pageSelect.value = state.page;
    return;
  }
  if (dirty) localStorage.removeItem(KEY);
  leaving = true;
  location.href = '/editor/' + target;
});

function slugify(s: string) {
  return s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
}

function newProject() {
  const title = prompt('Name of the new project:');
  if (!title?.trim()) return;
  let slug = slugify(title) || 'project';
  while (state.docs[`projects/${slug}`] || state.deletes.includes(`projects/${slug}`)) slug += '-2';
  const sample = state.projects[0] ? state.docs[`projects/${state.projects[0].slug}`] : null;
  state.docs[`projects/${slug}`] = {
    title: title.trim(),
    category: 'Custom new build',
    location: 'Charlotte, NC',
    summary: '',
    cover: { src: '', alt: title.trim() },
    description: '<p></p>',
    stats: [{ value: '', label: 'Heated sq ft' }],
    overview: [{ label: 'Project type', value: '' }, { label: 'Neighborhood', value: '' }],
    features: [],
    gallery: [],
    neighborhood: { title: '', text: '' },
    cta: sample ? clone(sample.cta) : { title: 'Interested in a similar project?', text: '', button: 'Contact us' },
  };
  state.shas[`projects/${slug}`] = null;
  state.docs.portfolio.projects.push(slug);
  dirty = true;
  render(`projects/${slug}`);
}

$$('[data-ed-action="new-project"], [data-edit-new-project]').forEach((b) => b.addEventListener('click', newProject));

$$('[data-ed-action="delete-project"]').forEach((b) =>
  b.addEventListener('click', () => {
    const name = state.page;
    const title = state.docs[name]?.title ?? name;
    if (!confirm(`Delete the project “${title}”? It is removed from the site when you save.`)) return;
    delete state.docs[name];
    const slug = name.slice(9);
    state.docs.portfolio.projects = state.docs.portfolio.projects.filter((s: string) => s !== slug);
    if (state.shas[name]) state.deletes.push(name);
    else delete state.shas[name];
    dirty = true;
    render('portfolio');
  }),
);

// ------------------------------------------------------------------ save & discard

discardBtn.addEventListener('click', () => {
  if (!confirm('Throw away all unsaved changes?')) return;
  localStorage.removeItem(KEY);
  leaving = true;
  location.href = '/editor/' + state.page;
});

saveBtn.addEventListener('click', async () => {
  // Only send documents that actually changed
  const changed: Docs = {};
  for (const [name, doc] of Object.entries(state.docs)) {
    if (JSON.stringify(doc) !== JSON.stringify(baseline[name])) changed[name] = doc;
  }
  saveBtn.disabled = true;
  setStatus('Saving…', 'busy');
  try {
    const res = await fetch('/api/editor/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ page: state.page, docs: changed, deletes: state.deletes, shas: state.shas, pending: state.pending }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) throw new Error('You were logged out. Log in again in another tab, then click Save again.');
    if (!res.ok) throw new Error(data.error || `Saving failed (${res.status})`);
    localStorage.removeItem(KEY);
    dirty = false;
    setStatus(
      data.remote ? 'Saved. The live site updates in about 1–2 minutes.' : 'Saved to the local files.',
      'ok',
    );
    sessionStorage.setItem('ed-saved', statusEl.textContent!);
    sessionStorage.setItem('ed-scroll', JSON.stringify({ page: state.page, y: scrollY }));
    leaving = true;
    setTimeout(() => (location.href = '/editor/' + state.page), 900);
  } catch (err) {
    saveBtn.disabled = false;
    setStatus((err as Error).message, 'error');
  }
});

const savedMsg = sessionStorage.getItem('ed-saved');
if (savedMsg && !state.posted) {
  sessionStorage.removeItem('ed-saved');
  setStatus(savedMsg, 'ok');
}
