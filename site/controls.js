import sandDark from './hero-dark.jpg';
import sandLight from './hero-light.jpg';

// Lets visitors restyle the landing icons, and picks a background that keeps them visible.
const grids = import.meta.glob('./grids/*.svg', { eager: true, query: '?url', import: 'default' });
const sands = { dark: sandDark, light: sandLight };
const DEFAULT_COLOR = '#FFFFFF';
const RANDOM_COLORS = ['#9B6AC7', '#103290', '#64B345', '#D0CA2E', '#B35100', '#D45757', '#950378', '#000000', '#FFFFFF'];

const controls = document.querySelector('.controls');
const { size, shape, fill, swatch, hex, hue, randomize } = controls.elements;
const shade = controls.querySelector('.shade');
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
function luminance(color) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(color.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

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

let color = DEFAULT_COLOR;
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

function setColor(value) {
  color = value.toUpperCase();
  hex.value = color;
  controls.style.setProperty('--color', color);
  icons.style.setProperty('--icon-color', color);
  showSand(sandFor(color));
}

// The picker works in hue (0-359), saturation and brightness (0-1). They are kept here rather than
// read back from the color, because grays and black have no hue of their own.
const picked = { h: 0, s: 0, v: 1 };

function toHex({ h, s, v }) {
  const channel = (n) => {
    const k = (n + h / 60) % 6;
    const value = v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
    return Math.round(value * 255).toString(16).padStart(2, '0');
  };
  return `#${channel(5)}${channel(3)}${channel(1)}`;
}

function fromHex(value) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16) / 255);
  const v = Math.max(r, g, b);
  const range = v - Math.min(r, g, b);
  if (!range) return { h: picked.h, s: 0, v };
  const sector = v === r ? (g - b) / range : v === g ? 2 + (b - r) / range : 4 + (r - g) / range;
  return { h: (sector * 60 + 360) % 360, s: range / v, v };
}

function showPicked() {
  const { h, s, v } = picked;
  hue.value = h;
  controls.style.setProperty('--hue', h);
  shade.style.setProperty('--x', s);
  shade.style.setProperty('--y', 1 - v);
  shade.setAttribute('aria-valuenow', Math.round(s * 100));
  shade.setAttribute('aria-valuetext', `Saturation ${Math.round(s * 100)}%, brightness ${Math.round(v * 100)}%`);
}

function pick(change) {
  Object.assign(picked, change);
  showPicked();
  setColor(toHex(picked));
}

function typeColor(value) {
  Object.assign(picked, fromHex(value));
  showPicked();
  setColor(value);
}

const clamp = (n) => Math.min(1, Math.max(0, n));
function dragShade(event) {
  const box = shade.getBoundingClientRect();
  // The handle's center travels 7px short of each edge.
  const along = (at, start, size) => clamp((at - start - 7) / (size - 14));
  pick({ s: along(event.clientX, box.left, box.width), v: 1 - along(event.clientY, box.top, box.height) });
}
shade.addEventListener('pointerdown', (event) => {
  if (event.button) return;
  shade.setPointerCapture(event.pointerId);
  dragShade(event);
});
shade.addEventListener('pointermove', (event) => {
  if (shade.hasPointerCapture(event.pointerId)) dragShade(event);
});
shade.addEventListener('keydown', (event) => {
  const step = event.shiftKey ? 0.1 : 0.01;
  const { s, v } = picked;
  const change = {
    ArrowLeft: { s: clamp(s - step) },
    ArrowRight: { s: clamp(s + step) },
    ArrowUp: { v: clamp(v + step) },
    ArrowDown: { v: clamp(v - step) },
  }[event.key];
  if (!change) return;
  event.preventDefault();
  pick(change);
});
hue.addEventListener('input', () => {
  // White, black and gray look the same in every hue, so start from the full color instead.
  const plain = picked.s === 0 || picked.v === 0;
  pick({ h: Number(hue.value), ...(plain && { s: 1, v: 1 }) });
});

randomize.addEventListener('click', () => {
  const others = RANDOM_COLORS.filter((option) => option !== color);
  typeColor(others[Math.floor(Math.random() * others.length)]);
});

// Accepts "#0560BA", "0560ba" or "#05b".
function parseHex(text) {
  const digits = text.trim().replace(/^#/, '');
  if (/^[\da-f]{6}$/i.test(digits)) return `#${digits}`;
  if (/^[\da-f]{3}$/i.test(digits)) return `#${digits.replace(/./g, '$&$&')}`;
  return null;
}

controls.addEventListener('change', (event) => {
  if (event.target.type === 'radio') showIcons();
});
hex.addEventListener('input', () => {
  // Wait for all six digits while typing, so "#05b" isn't applied on the way to "#05b0ff".
  if (hex.value.trim().replace(/^#/, '').length === 6 && parseHex(hex.value)) typeColor(parseHex(hex.value));
});
hex.addEventListener('blur', () => {
  const value = parseHex(hex.value);
  if (value && value.toUpperCase() !== color) typeColor(value);
  hex.value = color;
});
controls.addEventListener('submit', (event) => {
  event.preventDefault();
  hex.blur();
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

// The picker opens from the swatch and closes on a click elsewhere, Escape, or tabbing away.
function picking(on) {
  controls.classList.toggle('picking', on);
  swatch.setAttribute('aria-expanded', on);
  if (!on) wake();
}
const isPicking = () => controls.classList.contains('picking');
swatch.addEventListener('click', () => picking(!isPicking()));
addEventListener('pointerdown', (event) => {
  if (isPicking() && !controls.contains(event.target)) picking(false);
});
addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !isPicking()) return;
  picking(false);
  swatch.focus();
});
controls.addEventListener('focusout', (event) => {
  if (isPicking() && event.relatedTarget && !controls.contains(event.relatedTarget)) picking(false);
});

// Fetch the other backgrounds once someone reaches for the controls.
const preload = () => Object.keys(sands).forEach(sandImage);
controls.addEventListener('pointerover', preload, { once: true });
controls.addEventListener('focusin', preload, { once: true });
