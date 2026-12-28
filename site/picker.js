// The color picker, shared by the landing page and the Library. `root` is a form holding a swatch button,
// a hex field and a .picker with the shade square, hue slider and Randomize button.
const RANDOM_COLORS = ['#9B6AC7', '#103290', '#64B345', '#D0CA2E', '#B35100', '#D45757', '#950378', '#000000', '#FFFFFF'];

export function luminance(color) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(color.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function toHex({ h, s, v }) {
  const channel = (n) => {
    const k = (n + h / 60) % 6;
    const value = v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
    return Math.round(value * 255).toString(16).padStart(2, '0');
  };
  return `#${channel(5)}${channel(3)}${channel(1)}`;
}

// Accepts "#0560BA", "0560ba" or "#05b".
function parseHex(text) {
  const digits = text.trim().replace(/^#/, '');
  if (/^[\da-f]{6}$/i.test(digits)) return `#${digits}`;
  if (/^[\da-f]{3}$/i.test(digits)) return `#${digits.replace(/./g, '$&$&')}`;
  return null;
}

export function colorPicker(root, { color: initial, onColor, onClose, signal }) {
  const { swatch, hex, hue, randomize } = root.elements;
  const shade = root.querySelector('.shade');
  const on = (target, type, listener) => target.addEventListener(type, listener, { signal });

  let color = initial;
  function setColor(value) {
    color = value.toUpperCase();
    hex.value = color;
    root.style.setProperty('--color', color);
    onColor(color);
  }

  // The picker works in hue (0-359), saturation and brightness (0-1). They are kept here rather than
  // read back from the color, because grays and black have no hue of their own.
  const picked = { h: 0, s: 0, v: 1 };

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
    root.style.setProperty('--hue', h);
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
  on(shade, 'pointerdown', (event) => {
    if (event.button) return;
    shade.setPointerCapture(event.pointerId);
    dragShade(event);
  });
  on(shade, 'pointermove', (event) => {
    if (shade.hasPointerCapture(event.pointerId)) dragShade(event);
  });
  on(shade, 'keydown', (event) => {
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
  on(hue, 'input', () => {
    // White, black and gray look the same in every hue, so start from the full color instead.
    const plain = picked.s === 0 || picked.v === 0;
    pick({ h: Number(hue.value), ...(plain && { s: 1, v: 1 }) });
  });

  on(randomize, 'click', () => {
    const others = RANDOM_COLORS.filter((option) => option !== color);
    typeColor(others[Math.floor(Math.random() * others.length)]);
  });

  on(hex, 'input', () => {
    // Wait for all six digits while typing, so "#05b" isn't applied on the way to "#05b0ff".
    if (hex.value.trim().replace(/^#/, '').length === 6 && parseHex(hex.value)) typeColor(parseHex(hex.value));
  });
  on(hex, 'blur', () => {
    const value = parseHex(hex.value);
    if (value && value.toUpperCase() !== color) typeColor(value);
    hex.value = color;
  });
  on(root, 'submit', (event) => {
    event.preventDefault();
    hex.blur();
  });

  // The picker opens from the swatch and closes on a click elsewhere, Escape, or tabbing away.
  function picking(open) {
    root.classList.toggle('picking', open);
    swatch.setAttribute('aria-expanded', open);
    if (!open) onClose?.();
  }
  const isPicking = () => root.classList.contains('picking');
  on(swatch, 'click', () => picking(!isPicking()));
  on(window, 'pointerdown', (event) => {
    if (isPicking() && !root.contains(event.target)) picking(false);
  });
  on(window, 'keydown', (event) => {
    if (event.key !== 'Escape' || !isPicking()) return;
    picking(false);
    swatch.focus();
  });
  on(root, 'focusout', (event) => {
    if (isPicking() && event.relatedTarget && !root.contains(event.relatedTarget)) picking(false);
  });

  typeColor(initial);
}
