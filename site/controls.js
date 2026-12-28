import sandDark from './hero-dark.jpg';
import sandLight from './hero-light.jpg';
import { colorPicker, luminance } from './picker.js';

// Lets visitors restyle the landing icons, and picks a background that keeps them visible.
const grids = import.meta.glob('./grids/*.svg', { eager: true, query: '?url', import: 'default' });
const sands = { dark: sandDark, light: sandLight };
const DEFAULT_COLOR = '#FFFFFF';

const controls = document.querySelector('.controls');
const { size, shape, fill } = controls.elements;
const icons = document.querySelector('.hero-icons');
const frame = document.querySelector('.hero-frame');
const still = matchMedia('(prefers-reduced-motion: reduce)');

// Size, shape and fill: one drawing per combination, loaded when first chosen.
// A new size fades out and back in; shape and fill swap straight away.
const FADE = 150; // matches .hero-icons in style.css
const gridUrl = () => grids[`./grids/${shape.value}-${fill.value}${size.value === 'large' ? '-large' : ''}.svg`];
async function showIcons() {
  const url = gridUrl();
  const image = new Image();
  image.src = url;
  const fade = !still.matches && size.value !== (icons.dataset.size ?? 'small');
  icons.classList.toggle('fading', fade);
  await Promise.all([image.decode().catch(() => {}), fade && new Promise((resolve) => setTimeout(resolve, FADE))]);
  if (url !== gridUrl()) return; // something else was chosen meanwhile
  icons.style.maskImage = `url("${url}")`;
  icons.dataset.size = size.value;
  icons.classList.remove('fading');
}

// Color: the default keeps the tan sand. Any other goes on white or black, whichever contrasts more.
function sandFor(color) {
  if (color === DEFAULT_COLOR) return 'tan';
  const l = luminance(color);
  const onWhite = 1.05 / (l + 0.05);
  const onBlack = (l + 0.05) / 0.05;
  return onWhite > onBlack ? 'light' : 'dark';
}

const images = { tan: frame.querySelector('img') };
function sandImage(name) {
  if (!images[name]) {
    images[name] = new Image();
    images[name].alt = '';
    images[name].src = sands[name];
  }
  return images[name];
}

let sand = 'tan';
let layer = 0;

async function showSand(name) {
  if (name === sand) return;
  sand = name;
  const image = sandImage(name);
  await image.decode().catch(() => {});
  if (name !== sand || document.body.dataset.sand === name) return;
  document.body.dataset.sand = name;
  // Fade the new image in on top. The old one stays underneath, so nothing shows through.
  image.style.zIndex = ++layer;
  if (!image.isConnected) frame.append(image);
  image.style.visibility = '';
  if (!still.matches) await image.animate({ opacity: [0, 1] }, { duration: 400, easing: 'ease' }).finished;
  if (document.body.dataset.sand !== name) return;
  for (const other of Object.values(images)) if (other !== image) other.style.visibility = 'hidden';
}

controls.addEventListener('change', (event) => {
  if (event.target.type === 'radio') showIcons();
});

// The bar shows while the mouse moves and hides 1.5 seconds after it stops. It also stays while a
// color is being typed or picked, and while it has keyboard focus (both handled in style.css).
let timer;
let last = '';
function wake() {
  controls.classList.add('awake');
  clearTimeout(timer);
  timer = setTimeout(() => controls.classList.remove('awake'), 1500);
}
addEventListener('mousemove', (event) => {
  // Browsers also send this event when the page scrolls under a mouse that isn't moving.
  const position = `${event.screenX},${event.screenY}`;
  if (position === last) return;
  last = position;
  wake();
});
controls.addEventListener('input', wake);

colorPicker(controls, {
  color: DEFAULT_COLOR,
  onColor(color) {
    icons.style.setProperty('--icon-color', color);
    showSand(sandFor(color));
  },
  onClose: wake,
});

// Fetch the other backgrounds once someone reaches for the controls.
const preload = () => Object.keys(sands).forEach(sandImage);
controls.addEventListener('pointerover', preload, { once: true });
controls.addEventListener('focusin', preload, { once: true });
