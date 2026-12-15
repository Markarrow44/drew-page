import Swiper from 'swiper';
import { Autoplay, Pagination } from 'swiper/modules';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import SplitType from 'split-type';

gsap.registerPlugin(ScrollTrigger);

// In the editor sliders stay still (no looping copies, no autoplay) so they can be edited
const editing = document.documentElement.hasAttribute('data-editing');

// ---- Sliders -------------------------------------------------------------
new Swiper('.new', {
  modules: [Autoplay],
  slidesPerView: 1,
  loop: !editing,
  allowTouchMove: !editing,
  spaceBetween: 40,
  autoplay: editing ? false : { delay: 4500, disableOnInteraction: false },
  breakpoints: {
    0: { slidesPerView: 1 },
    768: { slidesPerView: 1 },
    1024: { slidesPerView: 3.3 },
  },
});

new Swiper('.sideswiper', {
  modules: [Autoplay, Pagination],
  slidesPerView: 1,
  loop: !editing,
  allowTouchMove: !editing,
  autoplay: editing ? false : { delay: 4500, disableOnInteraction: false },
  spaceBetween: 0,
  pagination: { el: '.swiper-pagination', clickable: true },
});

// ---- Scroll-scrubbed word reveal -----------------------------------------
new SplitType('[text-split]', { types: ['words', 'chars'], tagName: 'span' });

document.querySelectorAll<HTMLElement>('[scrub-each-word]').forEach((el) => {
  gsap
    .timeline({
      scrollTrigger: {
        trigger: el,
        start: 'top 90%',
        end: 'top center',
        scrub: true,
      },
    })
    .from(el.querySelectorAll('.word'), {
      opacity: 0.2,
      duration: 0.2,
      ease: 'power1.out',
      stagger: { each: 0.4 },
    });
});

// Avoid flash of unstyled content
gsap.set('[text-split]', { opacity: 1 });
