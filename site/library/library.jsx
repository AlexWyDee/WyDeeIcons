import { StrictMode, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import * as round from 'wydee-icons/round';
import * as sharp from 'wydee-icons/sharp';
import * as soft from 'wydee-icons/soft';
import '../scroll.js';
import '../transitions.js';
import { CategoryChips, CategorySheet } from './categories.jsx';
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

// The switch in versions.html decides which version of the site is showing.
const watchVersion = (update) => {
  document.addEventListener('versionchange', update);
  return () => document.removeEventListener('versionchange', update);
};
const isPaidVersion = () => document.documentElement.dataset.version === 'paid';

function Choice({ label, options, value, onChange }) {
  return (
    <fieldset className="choice">
      <legend className="hidden">{label}</legend>
      {options.map((option) => (
        <label key={option}>
          <input type="radio" name={label} checked={value === option} onChange={() => onChange(option)} />
          <span>{option[0].toUpperCase() + option.slice(1)}</span>
        </label>
      ))}
    </fieldset>
  );
}

function Library() {
  const [query, setQuery] = useState('');
  const [shape, setShape] = useState('round');
  const [fill, setFill] = useState('outline');
  const [active, setActive] = useState([]); // categories switched on; none means all
  const [sheetOpen, setSheetOpen] = useState(false);
  const isSmall = useSyncExternalStore(watchSmall, () => small.matches);
  const [copied, setCopied] = useState(null); // { slug, ok }
  const paid = useSyncExternalStore(watchVersion, isPaidVersion);
  const [access, setAccess] = useState('all'); // all or free; only offered in the paid version
  const [wanted, setWanted] = useState(null); // the Pro icon that was just clicked
  const freeOnly = paid && access === 'free';

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return icons.filter((i) =>
      (!freeOnly || FREE.has(i.slug)) &&
      (!active.length || active.includes(i.category)) &&
      (!q || [i.name, ...i.tags].some((t) => t.toLowerCase().includes(q))));
  }, [query, active, freeOnly]);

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
  useEffect(() => setWanted(null), [paid]);

  const copy = async (icon, used) => {
    setWanted(null);
    const attr = used === 'outline' ? '' : ` fill="${used}"`;
    const code = `import { ${icon.component} } from 'wydee-icons/${shape}';\n\n<${icon.component}${attr} />`;
    let ok = true;
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      ok = false;
    }
    setCopied({ slug: icon.slug, ok });
  };

  const message = copied && (copied.ok ? 'Code copied' : 'Couldn’t copy');

  return (
    <>
      <div inert={isSmall && sheetOpen ? '' : undefined}>
        <h1 className="hidden">Library</h1>
        <div className="tools">
          <input
            type="search"
            aria-label="Search icons"
            placeholder={`Search ${icons.length} icons`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Choice label="Shape" options={['sharp', 'soft', 'round']} value={shape} onChange={setShape} />
          <Choice label="Fill" options={['outline', 'solid', 'tonal']} value={fill} onChange={setFill} />
          {paid && <Choice label="Access" options={['all', 'free']} value={access} onChange={setAccess} />}
        </div>
        {!isSmall && <CategoryChips categories={CATEGORIES} active={active} onChange={setActive} />}
        <p className="hidden" role="status">{message || ((query || active.length > 0 || freeOnly) && `${shown.length} icons found`)}</p>
        <div className="grid">
          {shown.map((icon) => {
            const Icon = SETS[shape][icon.component];
            const used = icon.fills.includes(fill) ? fill : 'outline';
            const pro = paid && !FREE.has(icon.slug);
            return (
              <button
                key={icon.slug}
                type="button"
                title={pro ? 'Pro icon' : 'Copy code'}
                onClick={() => (pro ? setWanted(icon) : copy(icon, used))}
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
