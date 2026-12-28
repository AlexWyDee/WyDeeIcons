import { useEffect, useRef } from 'react';
import { colorPicker, luminance } from '../picker.js';

export const INK = '#252525'; // --ink in style.css

const title = (word) => word[0].toUpperCase() + word.slice(1);

function Pill({ label, options, value, onChange, icon }) {
  return (
    <fieldset className={icon ? 'pill' : 'pill words'}>
      <legend className="hidden">{label}</legend>
      {options.map((option) => (
        <label key={option} title={title(option)}>
          <input type="radio" name={label} aria-label={title(option)} checked={value === option} onChange={() => onChange(option)} />
          <span aria-hidden="true">{title(option)}</span>
          {icon?.(option)}
        </label>
      ))}
    </fieldset>
  );
}

// The bar at the bottom of the page. Styles are words on larger screens and icons on smaller ones.
export function StyleBar({ sets, access, setAccess, shape, setShape, fill, setFill, color }) {
  const form = useRef(null);

  useEffect(() => {
    const stop = new AbortController();
    const page = document.documentElement;
    // Set straight on the page: dragging through colors would otherwise redraw every icon each time.
    colorPicker(form.current, {
      color: color.current,
      signal: stop.signal,
      onColor(value) {
        color.current = value;
        page.style.setProperty('--icon-color', value);
        // Too pale to see on white, so the icons get a dark tile.
        page.classList.toggle('pale-icons', 1.05 / (luminance(value) + 0.05) < 1.6);
      },
    });
    return () => stop.abort();
  }, []);

  return (
    <form className="controls docked" aria-label="Show and style icons" autoComplete="off" ref={form}>
      <Pill label="Access" options={['all', 'free']} value={access} onChange={setAccess} />
      <Pill
        label="Fill"
        options={['outline', 'solid', 'tonal']}
        value={fill}
        onChange={setFill}
        icon={(option) => { const { Home } = sets.round; return <Home size={20} fill={option} />; }}
      />
      <Pill
        label="Shape"
        options={['sharp', 'soft', 'round']}
        value={shape}
        onChange={setShape}
        icon={(option) => { const { Home } = sets[option]; return <Home size={20} />; }}
      />
      <fieldset className="pill color">
        <legend className="hidden">Color</legend>
        <button type="button" name="swatch" aria-label="Pick a color" aria-expanded="false" aria-controls="picker" />
        <input type="text" name="hex" defaultValue={INK} maxLength={7} spellCheck={false} aria-label="Hex color" />
      </fieldset>
      <div className="picker" id="picker" role="group" aria-label="Color picker">
        <div className="shade" role="slider" tabIndex={0} aria-label="Saturation and brightness" aria-valuemin={0} aria-valuemax={100} aria-valuenow={0} />
        <input type="range" name="hue" min="0" max="359" defaultValue="0" aria-label="Hue" />
        <button type="button" name="randomize">Randomize</button>
      </div>
    </form>
  );
}
