// Photo gallery lightbox for the portfolio page (stands in for Webflow's lightbox widget).

interface Photo {
  src: string;
  /** Small version for the thumbnail strip */
  thumb?: string;
  width: number;
  height: number;
}

const dialog = document.querySelector<HTMLDialogElement>('dialog.lightbox');

// Not in the editor: there, clicking photos is for editing them
if (dialog && !document.documentElement.hasAttribute('data-editing')) {
  const img = dialog.querySelector<HTMLImageElement>('.lightbox-img')!;
  const count = dialog.querySelector<HTMLElement>('.lightbox-count')!;
  const thumbs = dialog.querySelector<HTMLElement>('.lightbox-thumbs')!;
  let photos: Photo[] = [];
  let title = '';
  let index = 0;
  let opener: HTMLElement | null = null;

  const show = (i: number) => {
    index = (i + photos.length) % photos.length;
    const photo = photos[index];
    img.src = photo.src;
    img.width = photo.width;
    img.height = photo.height;
    img.alt = `${title} – photo ${index + 1} of ${photos.length}`;
    count.textContent = `${index + 1} / ${photos.length}`;
    thumbs.querySelectorAll('button').forEach((b, n) => {
      b.setAttribute('aria-current', String(n === index));
      if (n === index) b.scrollIntoView({ block: 'nearest', inline: 'center' });
    });
    // Warm the cache for the next photo
    new Image().src = photos[(index + 1) % photos.length].src;
  };

  const open = (trigger: HTMLElement) => {
    // Photos come from the trigger itself or from a shared JSON block (project page)
    const shared = trigger.dataset.gallerySrc ? document.querySelector(trigger.dataset.gallerySrc)?.textContent : null;
    photos = JSON.parse(shared || trigger.dataset.gallery || '[]');
    title = trigger.dataset.title || '';
    if (!photos.length) return;
    opener = trigger;
    thumbs.replaceChildren(
      ...photos.map((p, n) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('aria-label', `Show photo ${n + 1}`);
        const t = document.createElement('img');
        t.src = p.thumb ?? p.src;
        t.alt = '';
        t.loading = 'lazy';
        b.append(t);
        b.addEventListener('click', () => show(n));
        return b;
      }),
    );
    dialog.showModal();
    document.documentElement.style.overflow = 'hidden';
    show(Number(trigger.dataset.start) || 0);
  };

  document.querySelectorAll<HTMLElement>('.gallery-trigger').forEach((t) =>
    t.addEventListener('click', () => open(t)),
  );
  dialog.querySelector('.lightbox-prev')!.addEventListener('click', () => show(index - 1));
  dialog.querySelector('.lightbox-next')!.addEventListener('click', () => show(index + 1));
  dialog.querySelector('.lightbox-close')!.addEventListener('click', () => dialog.close());

  // Click on the dark background closes it
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog || e.target === dialog.querySelector('.lightbox-stage')) dialog.close();
  });

  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') show(index - 1);
    if (e.key === 'ArrowRight') show(index + 1);
  });

  // Swipe on touch screens
  let touchX = 0;
  dialog.addEventListener('touchstart', (e) => (touchX = e.touches[0].clientX), { passive: true });
  dialog.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 50) show(index + (dx < 0 ? 1 : -1));
  });

  dialog.addEventListener('close', () => {
    document.documentElement.style.overflow = '';
    opener?.focus();
  });
}
