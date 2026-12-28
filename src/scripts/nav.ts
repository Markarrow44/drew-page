// Navbar: hides when scrolling down, returns when scrolling up, darkens after leaving the top,
// and opens the menu on phones and tablets.
const root = document.documentElement;
const toggle = document.querySelector<HTMLButtonElement>('.menu-toggle');
const menu = document.querySelector<HTMLElement>('.wrapper.mobile-menu');

function setMenu(open: boolean) {
  root.classList.toggle('menu-open', open);
  toggle?.setAttribute('aria-expanded', String(open));
}
toggle?.addEventListener('click', () => setMenu(!root.classList.contains('menu-open')));
menu?.addEventListener('click', (e) => {
  if ((e.target as Element).closest('a')) setMenu(false);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && root.classList.contains('menu-open')) {
    setMenu(false);
    toggle?.focus();
  }
});

// On the home page, highlight the link of the section in the middle of the screen
const sections = [...document.querySelectorAll<HTMLAnchorElement>('header .navi-link[href^="#"]')].map((link) => ({
  link,
  target: document.getElementById(link.hash.slice(1)),
}));
function highlight() {
  const middle = window.innerHeight / 2;
  const seen = sections.map(({ target }) => {
    const r = target?.getBoundingClientRect();
    return !!r && r.top <= middle && r.bottom > middle;
  });
  sections.forEach(({ link }, i) => link.classList.toggle('w--current', seen[i]));
}

let last = window.scrollY;
let queued = false;
function update() {
  queued = false;
  highlight();
  const y = Math.max(0, window.scrollY);
  root.classList.toggle('nav-scrolled', y > 60);
  if (Math.abs(y - last) < 6 && y > 0) return;
  root.classList.toggle('nav-hidden', y > last && y > 60);
  if (y !== last) setMenu(false);
  last = y;
}
window.addEventListener('scroll', () => {
  if (!queued) {
    queued = true;
    requestAnimationFrame(update);
  }
}, { passive: true });
root.classList.toggle('nav-scrolled', last > 60);
highlight();
