import { optimize } from 'svgo';

// The single ink color used in Figma, in the few ways it is written there.
const INK = new Set(['#363738', '#121212', '#000000', '#000', 'black', 'currentcolor']);

const HREF = ['href', 'xlink:href'];
const isInk = (fill) => INK.has(fill.toLowerCase());

/** SVGO converts plain rectangles to paths but not rounded ones. */
function roundedRect(tag) {
  const { x = 0, y = 0, width, height, rx, ry, ...rest } = Object.fromEntries(
    [...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, key, value]) => [key, value]),
  );
  const [w, h] = [Number(width), Number(height)];
  const a = Math.min(Number(rx ?? ry), w / 2);
  const b = Math.min(Number(ry ?? rx), h / 2);
  const corner = (dx, dy) => `a${a} ${b} 0 0 1 ${dx} ${dy}`;
  const d = `M${Number(x) + a} ${y}h${w - 2 * a}${corner(a, b)}v${h - 2 * b}${corner(-a, b)}h${2 * a - w}${corner(-a, -b)}v${2 * b - h}${corner(a, -b)}z`;
  return `<path ${Object.entries({ ...rest, d }).map(([key, value]) => `${key}="${value}"`).join(' ')}/>`;
}

/** Undo two export quirks that don't change the drawing: a clip the size of the icon, and broken points. */
function tidy(source) {
  const [, width, height] = source.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/) ?? [];
  return source
    .replace(/<clipPath id="([^"]+)">\s*<rect width="([\d.]+)" height="([\d.]+)" fill="white"\s*\/>\s*<\/clipPath>/g,
      (match, id, w, h) => (w === width && h === height ? `<!--full:${id}-->` : match))
    .replace(/ clip-path="url\(#([^)]+)\)"/g, (match, id, _, all) => (all.includes(`<!--full:${id}-->`) ? '' : match))
    .replace(/L-?nan -?nan|C-?nan(?: -?nan){5}/g, '')
    // A curve with broken handles but a real end point becomes a straight line to that point.
    .replace(/C-?nan(?: -?nan){3} (?=[\d-])(?!-nan)/g, 'L')
    .replace(/<rect [^>]*r[xy]="[^>]*\/>/g, roundedRect);
}

/**
 * Reduce an exported SVG to what the library needs: a size and a list of filled paths.
 * Anything that cannot be represented that way throws, so problems surface at import
 * instead of as a wrong icon.
 */
export function parseSvg(source, label = 'svg') {
  const fail = (message) => {
    throw new Error(`${label}: ${message}`);
  };
  source = tidy(source);
  if (/ d="[^"]*nan/i.test(source)) fail('broken point');
  const defs = new Map();
  const layers = [];
  let size;

  const addPath = (attrs, inherited) => {
    const a = { ...inherited, ...attrs };
    const fill = a.fill ?? 'black';
    if (a.transform) fail('unsupported transform');
    if (a.stroke && a.stroke !== 'none') fail('live stroke; use Outline Stroke in Figma');
    if (fill === 'none') return;
    if (!isInk(fill)) fail(`unexpected color ${fill}`);
    const opacity = Number(inherited.opacity ?? 1) * Number(attrs.opacity ?? 1) * Number(a['fill-opacity'] ?? 1);
    layers.push({
      d: attrs.d,
      evenOdd: a['fill-rule'] === 'evenodd',
      opacity: Math.round(opacity * 100) / 100,
    });
  };

  const walk = (node, inherited) => {
    for (const child of node.children) {
      if (child.type !== 'element') continue;
      const { name, attributes: attrs } = child;
      if (name === 'svg') {
        const [, , w, h] = (attrs.viewBox ?? '').split(/[\s,]+/).map(Number);
        if (!w || !h) fail('missing viewBox');
        // Figma sizes can be off by a hair, such as 24.00005.
        const tidySize = (n) => (Math.abs(n - Math.round(n)) < 0.01 ? Math.round(n) : n);
        size = { width: tidySize(w), height: tidySize(h) };
        walk(child, {}); // the root fill="none" is Figma's default, every path sets its own
      } else if (name === 'defs') {
        continue;
      } else if (name === 'g') {
        if (attrs['clip-path'] || attrs.mask || attrs.filter || attrs.transform) fail('unsupported group effect');
        walk(child, { ...inherited, ...attrs, opacity: Number(inherited.opacity ?? 1) * Number(attrs.opacity ?? 1) });
      } else if (name === 'path') {
        addPath(attrs, inherited);
      } else if (name === 'use') {
        // Figma writes some dashed strokes as shared shapes. Inline them so that no ids
        // are left to clash when many icons are on one page.
        const id = HREF.map((k) => attrs[k]).find(Boolean)?.slice(1);
        const target = defs.get(id) ?? fail(`missing shape #${id}`);
        const { href, 'xlink:href': _, ...own } = attrs;
        addPath({ ...target, ...own }, inherited);
      } else {
        fail(`unsupported element <${name}>`);
      }
    }
  };

  optimize(source, {
    plugins: [
      { name: 'convertShapeToPath', params: { convertArcs: true } },
      // makeArcs would swap the drawn curves for slightly different arcs.
      { name: 'convertPathData', params: { floatPrecision: 3, makeArcs: false } },
      {
        name: 'collect-layers',
        fn: (root) => {
          const findDefs = (node, inside) => {
            for (const child of node.children ?? []) {
              if (inside && child.attributes?.id) defs.set(child.attributes.id, child.attributes);
              findDefs(child, inside || child.name === 'defs');
            }
          };
          findDefs(root, false);
          walk(root, {});
          return {};
        },
      },
    ],
  });

  // Figma sometimes repeats an identical layer; at full opacity the copy is invisible.
  const seen = new Set();
  const unique = layers.filter((layer) => {
    if (layer.opacity < 1) return true;
    const key = `${layer.evenOdd}|${layer.d}`;
    return seen.has(key) ? false : seen.add(key);
  });
  if (!unique.length) fail('nothing to draw');
  return { ...size, layers: unique };
}

export function formatSvg({ width, height, layers }) {
  const paths = layers.map(({ d, evenOdd, opacity }) => {
    const rule = evenOdd ? ' fill-rule="evenodd"' : '';
    const tone = opacity < 1 ? ` opacity="${opacity}"` : '';
    return `  <path${tone}${rule} d="${d}"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" fill="currentColor">\n${paths.join('\n')}\n</svg>\n`;
}
