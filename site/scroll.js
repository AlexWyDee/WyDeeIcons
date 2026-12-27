// Inertia scrolling: the mouse wheel sets a target, and the page eases up to speed and back down
// to reach it. Touch, keyboard and the scrollbar keep the browser's own behavior.
const SPEED = 9; // higher = snappier, lower = floatier

const still = matchMedia('(prefers-reduced-motion: reduce)');
let position = 0;
let target = 0;
let velocity = 0;
let last = 0;
let frame = 0;

function stop() {
  cancelAnimationFrame(frame);
  frame = 0;
  velocity = 0;
}

function step(now) {
  // Something else moved the page (scrollbar, a link), so let it win.
  if (Math.abs(scrollY - position) > 2) return stop();

  const time = Math.min((now - last) / 1000, 0.05);
  last = now;
  // Critically damped spring: smooth start, smooth stop, no overshoot.
  const offset = position - target;
  const pull = (velocity + SPEED * offset) * time;
  const decay = Math.exp(-SPEED * time);
  velocity = (velocity - SPEED * pull) * decay;
  position = target + (offset + pull) * decay;

  const done = Math.abs(position - target) < 0.5 && Math.abs(velocity) < 10;
  if (done) position = target;
  scrollTo(0, position);
  if (done) stop();
  else frame = requestAnimationFrame(step);
}

addEventListener(
  'wheel',
  (event) => {
    const sideways = event.shiftKey || Math.abs(event.deltaX) > Math.abs(event.deltaY);
    if (still.matches || event.ctrlKey || event.defaultPrevented || sideways) return;
    event.preventDefault();

    const unit = event.deltaMode === 1 ? 20 : event.deltaMode === 2 ? innerHeight : 1;
    const end = document.documentElement.scrollHeight - innerHeight;
    if (!frame) position = target = scrollY;
    target = Math.min(end, Math.max(0, target + event.deltaY * unit));
    if (!frame && target !== position) {
      last = performance.now();
      frame = requestAnimationFrame(step);
    }
  },
  { passive: false },
);
addEventListener('keydown', stop);
addEventListener('pointerdown', stop);
