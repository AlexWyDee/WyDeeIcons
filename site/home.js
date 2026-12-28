import './scroll.js';
import './transitions.js';
import './controls.js';

// Shrinks the full-bleed image into a frame as the page scrolls.
// Only clip-path and transform change, so nothing is laid out again while scrolling.
const hero = document.querySelector('.hero');
const pin = document.querySelector('.hero-pin');
const frame = document.querySelector('.hero-frame');
const image = frame.querySelector('img');
const header = document.querySelector('.header');
const still = matchMedia('(prefers-reduced-motion: reduce)');

function update() {
  const width = pin.clientWidth;
  const height = pin.clientHeight;
  const styles = getComputedStyle(hero);
  const progress = Math.min(1, Math.max(0, scrollY / (hero.offsetHeight - height)));
  const x = parseFloat(styles.getPropertyValue('--gap-x')) * progress;
  const y = parseFloat(styles.getPropertyValue('--gap-y')) * progress;

  frame.style.clipPath = `inset(${y}px ${x}px)`;
  const scale = Math.max((width - 2 * x) / width, (height - 2 * y) / height);
  pin.style.setProperty('--image-scale', still.matches ? 1 : scale);
  pin.style.setProperty('--edge-y', `${y}px`);

  // Header text is white exactly where it sits on the image and dark elsewhere, even mid-letter.
  header.style.setProperty('--edge-x', `${x}px`);
  header.style.setProperty('--edge-y', `${y}px`);
  header.classList.toggle('line-on-image', y < header.offsetHeight / 2 + 9);
  header.classList.toggle('solid', progress === 1);
}

let queued = false;
function queue() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    update();
  });
}

addEventListener('scroll', queue, { passive: true });
addEventListener('resize', queue);
still.addEventListener('change', queue);
update();

// Wipe the image in once it has loaded, so the wipe never reveals a half-drawn picture,
// and once the passcode screen is out of the way.
const reveal = () => document.body.classList.add('ready');
const unlocked = new Promise((resolve) => {
  if (!document.documentElement.classList.contains('locked')) resolve();
  else document.addEventListener('unlock', resolve, { once: true });
});
Promise.allSettled([image.decode(), unlocked]).then(reveal);
