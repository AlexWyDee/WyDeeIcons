import { StrictMode, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import * as round from 'wydee-icons/round';
import * as sharp from 'wydee-icons/sharp';
import * as soft from 'wydee-icons/soft';
import '../scroll.js';
import '../transitions.js';
import { CategoryChips, CategorySheet } from './categories.jsx';
import { INK, StyleBar } from './stylebar.jsx';
import icons from '../../dist/generated/icons.json';
import freeIcons from '../free-icons.json';

const SETS = { sharp, soft, round };
const CATEGORIES = [...new Set(icons.map((i) => i.category))].filter(Boolean).sort();

const FREE = new Set(freeIcons);

const small = matchMedia('(max-width: 700px)');
const watchSmall = (update) => {
  small.addEventListener('change', update);
  return () => small.removeEventListener('change', update);
};

// The icon as it looks on the page, at its normal size. An unpicked color stays `currentColor`, so the
// SVG takes the color of the text around it.
function svgCode(drawn, color) {
  const svg = drawn.cloneNode(true);
  const [, , width, height] = svg.getAttribute('viewBox').split(' ');
  svg.setAttribute('width', width);
  svg.setAttribute('height', height);
  if (color !== INK) svg.setAttribute('fill', color);
  svg.removeAttribute('aria-hidden');
  return new XMLSerializer().serializeToString(svg);
}

function Library() {
  const [query, setQuery] = useState('');
  const [shape, setShape] = useState('round');
  const [fill, setFill] = useState('outline');
  const color = useRef(INK);
  const [active, setActive] = useState([]); // categories switched on; none means all
  const [sheetOpen, setSheetOpen] = useState(false);
  const isSmall = useSyncExternalStore(watchSmall, () => small.matches);
  const [copied, setCopied] = useState(null); // { slug, ok }
  const [access, setAccess] = useState('all'); // all or free
  const [wanted, setWanted] = useState(null); // the Pro icon that was just clicked
  const freeOnly = access === 'free';

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return icons.filter((i) =>
      (!freeOnly || FREE.has(i.slug)) &&
      (!active.length || active.includes(i.category)) &&
      (!q || [i.name, ...i.tags].some((t) => t.toLowerCase().includes(q))));
  }, [query, active, freeOnly]);

  // New results start from the top. The search stays where it is, stuck under the header.
  const tools = useRef(null);
  useLayoutEffect(() => {
    const stuckAt = tools.current.parentElement.offsetTop - parseFloat(getComputedStyle(tools.current).top);
    if (scrollY > stuckAt) scrollTo(0, stuckAt);
  }, [shown]);

  useEffect(() => {
    if (!isSmall) setSheetOpen(false);
  }, [isSmall]);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(null), 1600);
    return () => clearTimeout(timer);
  }, [copied]);

  useEffect(() => {
    if (!wanted) return;
    const timer = setTimeout(() => setWanted(null), 5000);
    return () => clearTimeout(timer);
  }, [wanted]);

  const copy = async (icon, button) => {
    setWanted(null);
    const code = svgCode(button.querySelector('svg'), color.current);
    let ok = true;
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      ok = false;
    }
    setCopied({ slug: icon.slug, ok });
  };

  const message = copied && (copied.ok ? 'SVG copied' : 'Couldn’t copy');

  return (
    <>
      <div inert={isSmall && sheetOpen ? '' : undefined}>
        <h1 className="hidden">Library</h1>
        <div className="tools" ref={tools}>
          <input
            type="search"
            aria-label="Search icons"
            placeholder={`Search ${icons.length} icons`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        {!isSmall && <CategoryChips categories={CATEGORIES} active={active} onChange={setActive} />}
        <p className="hidden" role="status">{message || ((query || active.length > 0 || freeOnly) && `${shown.length} icons found`)}</p>
        <div className="grid">
          {shown.map((icon) => {
            const Icon = SETS[shape][icon.component];
            const used = icon.fills.includes(fill) ? fill : 'outline';
            const pro = !FREE.has(icon.slug);
            return (
              <button
                key={icon.slug}
                type="button"
                title={pro ? 'Pro icon' : 'Copy SVG'}
                onClick={(event) => (pro ? setWanted(icon) : copy(icon, event.currentTarget))}
              >
                <Icon size={32} fill={used} />
                <span className="name">{copied?.slug === icon.slug ? message : icon.name}</span>
                {used !== fill && <span className="muted">Outline only</span>}
                {pro && <span className="pro">Pro</span>}
              </button>
            );
          })}
        </div>
        {!shown.length && freeOnly && (
          <div className="empty">
            <p className="muted">No free icons match.</p>
            <button type="button" className="action" onClick={() => setAccess('all')}>Show all icons</button>
          </div>
        )}
        {!shown.length && !freeOnly && (
          <div className="empty">
            <p className="muted">No icons match “{query}”{active.length > 0 && ' in the selected categories'}.</p>
          </div>
        )}
        <StyleBar sets={SETS} access={access} setAccess={setAccess} shape={shape} setShape={setShape} fill={fill} setFill={setFill} color={color} />
      </div>
      <div className="notice" role="status">
        {wanted && <p>{wanted.name} is a Pro icon. <a href="../#plans">See plans</a></p>}
      </div>
      {isSmall && (
        <CategorySheet categories={CATEGORIES} active={active} onChange={setActive} open={sheetOpen} setOpen={setSheetOpen} />
      )}
    </>
  );
}

createRoot(document.getElementById('root')).render(<StrictMode><Library /></StrictMode>);
