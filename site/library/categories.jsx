import { useEffect, useLayoutEffect, useRef, useState } from 'react';

const GAP = 6; // same as .chips in style.css
const LINES = 2;

const flip = (list, item) => (list.includes(item) ? list.filter((other) => other !== item) : [...list, item]);

function Chip({ category, active, onChange }) {
  return (
    <button type="button" data-chip aria-pressed={active.includes(category)} onClick={() => onChange((on) => flip(on, category))}>
      {category}
    </button>
  );
}

const lines = (widths, room) => {
  let count = 1;
  let x = 0;
  for (const width of widths) {
    if (x && x + width > room) {
      count += 1;
      x = 0;
    }
    x += width + GAP;
  }
  return count;
};

/** Chips capped at two lines, with a button to show the rest. */
export function CategoryChips({ categories, active, onChange }) {
  const box = useRef(null);
  const sizes = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const [pinned, setPinned] = useState([]); // switched on when the list was closed, so they stay in view
  const [visible, setVisible] = useState(null); // null shows everything, to measure it

  useLayoutEffect(() => {
    const fit = () => {
      const room = box.current.clientWidth;
      const { chips, more } = sizes.current;
      const all = categories.map((_, i) => i);
      const width = (i) => chips[i];
      if (lines(all.map(width), room) <= LINES) return setVisible(categories);
      const order = [...all].sort((a, b) => pinned.includes(categories[b]) - pinned.includes(categories[a]) || a - b);
      const first = (count) => order.slice(0, count).sort((a, b) => a - b);
      let count = categories.length - 1;
      while (count > 1 && lines([...first(count).map(width), more], room) > LINES) count -= 1;
      setVisible(first(count).map((i) => categories[i]));
    };
    if (!visible) {
      const width = (element) => element.getBoundingClientRect().width;
      sizes.current = {
        chips: [...box.current.querySelectorAll('[data-chip]')].map(width),
        more: width(box.current.querySelector('.more')),
      };
      fit();
    }
    const observer = new ResizeObserver(fit);
    observer.observe(box.current);
    return () => observer.disconnect();
  }, [categories, pinned, visible === null]);

  // Measure again once the page's font is in use.
  useEffect(() => {
    let mounted = true;
    document.fonts.ready.then(() => mounted && setVisible(null));
    return () => { mounted = false; };
  }, []);

  const hidden = categories.length - (visible?.length ?? 0);
  const toggle = () => {
    if (expanded) setPinned(active);
    setExpanded(!expanded);
  };

  return (
    <div className="chips" role="group" aria-label="Categories" ref={box}>
      {(expanded || !visible ? categories : visible).map((category) => (
        <Chip key={category} category={category} active={active} onChange={onChange} />
      ))}
      {hidden > 0 && (
        <button type="button" className="more" aria-expanded={expanded} onClick={toggle}>
          {expanded && visible ? 'Show less' : `Show ${hidden} more`}
        </button>
      )}
    </div>
  );
}

/** Mobile: a sheet that peeks up from the bottom. Choices only apply once they are added. */
export function CategorySheet({ categories, active, onChange, open, setOpen }) {
  const sheet = useRef(null);
  const drag = useRef(null);
  const dragged = useRef(false);
  const [draft, setDraft] = useState(active);
  const [offset, setOffset] = useState(null); // px below fully open, while dragging

  const close = () => {
    setDraft(active);
    setOpen(false);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (event) => event.key === 'Escape' && close();
    const header = document.querySelector('.header');
    addEventListener('keydown', onKey);
    header.inert = true;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      removeEventListener('keydown', onKey);
      header.inert = false;
      document.documentElement.style.overflow = '';
    };
  }, [open, active]);

  const down = (event) => {
    if (event.button) return;
    const travel = sheet.current.offsetHeight - event.currentTarget.offsetHeight;
    dragged.current = false;
    drag.current = { y: event.clientY, from: open ? 0 : travel, travel, lastY: event.clientY, time: event.timeStamp, speed: 0 };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event) => {
    const d = drag.current;
    if (!d) return;
    if (!dragged.current && Math.abs(event.clientY - d.y) < 6) return;
    dragged.current = true;
    const elapsed = event.timeStamp - d.time;
    if (elapsed > 0) d.speed = (event.clientY - d.lastY) / elapsed;
    d.lastY = event.clientY;
    d.time = event.timeStamp;
    d.offset = Math.min(d.travel, Math.max(0, d.from + event.clientY - d.y));
    setOffset(d.offset);
  };
  const up = (event) => {
    const d = drag.current;
    drag.current = null;
    setOffset(null);
    if (!d || !dragged.current) return;
    // A flick decides by direction, a slow pull by where it was let go.
    const flick = event.timeStamp - d.time < 80 && Math.abs(d.speed) > 0.4;
    if (flick ? d.speed < 0 : d.offset < d.travel / 2) setOpen(true);
    else close();
  };
  const click = () => {
    if (dragged.current) dragged.current = false;
    else if (open) close();
    else setOpen(true);
  };

  const add = () => {
    onChange(draft);
    setOpen(false);
  };
  const changed = draft.length !== active.length || draft.some((category) => !active.includes(category));
  const label = draft.length ? `Add ${draft.length} filter${draft.length > 1 ? 's' : ''}` : active.length ? 'Clear filters' : 'Add filters';
  const showing = open || offset !== null;

  return (
    // Keeps the page's inertia scrolling out of the sheet.
    <div onWheel={(event) => event.stopPropagation()}>
      <div className="backdrop" data-open={open || undefined} onClick={close} />
      <section
        className="sheet"
        aria-label="Filters"
        ref={sheet}
        data-open={open || undefined}
        style={offset === null ? undefined : { transform: `translateY(${offset}px)`, transition: 'none' }}
      >
        <button
          type="button"
          className="pull"
          aria-expanded={open}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onClick={click}
        >
          Filters{active.length > 0 && <span className="muted"> {active.length} on</span>}
        </button>
        <div className="sheet-body" inert={showing ? undefined : ''}>
          <div className="chips" role="group" aria-label="Categories">
            {categories.map((category) => (
              <Chip key={category} category={category} active={draft} onChange={setDraft} />
            ))}
          </div>
          <button type="button" className="add" disabled={!changed} onClick={add}>{label}</button>
        </div>
      </section>
    </div>
  );
}
