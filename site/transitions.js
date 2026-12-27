// Plays an exit before following a link to another page of the site. At the top of Home the image
// wipes back up; anywhere else the content fades out. Timings live in style.css.
const still = matchMedia('(prefers-reduced-motion: reduce)');
const { classList } = document.body;
let leaving = false;

addEventListener('click', async (event) => {
  const link = event.target.closest('a[href]');
  if (!link || event.defaultPrevented || event.button) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target) return;
  if (link.origin !== location.origin || link.pathname === location.pathname) return;

  event.preventDefault();
  if (leaving) return;
  leaving = true;
  const wipe = classList.contains('home') && scrollY < 2 && !still.matches;
  classList.add(wipe ? 'wipe-out' : 'fade-out');

  const exit = Promise.allSettled(document.getAnimations().map((animation) => animation.finished));
  await Promise.race([exit, new Promise((resolve) => setTimeout(resolve, 1500))]);
  location.href = link.href;
});

// The back button can bring this page back exactly as it was left, so undo the exit.
addEventListener('pageshow', (event) => {
  if (!event.persisted) return;
  leaving = false;
  classList.remove('wipe-out', 'fade-out');
});
