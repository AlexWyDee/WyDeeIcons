// Draws the home page's large icon grids: 80 icons at 36px, twice the size and spacing
// of the small grids (310 icons at 18px, exported from Figma) over about the same space.
// Run with `npm run grids` after changing the list.
import { readFile, writeFile } from 'node:fs/promises';
import { optimize } from 'svgo';

const COLUMNS = 16;
const ICON = 36;
const PITCH = 72; // site/style.css crops the grid to whole icons using the same two sizes
const SHAPES = { sharp: 'sharp', normal: 'soft', round: 'round' }; // name on the home page: name in the library
const FILLS = ['outline', 'solid', 'tonal'];
const ICONS = `
  eye eye-off image-off api-key settings volume-low keyboard-up info-box volume-off escalator-up
  inbox escalator-down add-heart swap-round-box webcam dashboard-2-alt kanban-board comment
  active-call compute-2 television picture-in-picture-on cube sd-card versions half-horizontal-alt
  data-manager half-horizontal-placeholder send save atom chalkboard account square stop-watch
  paragraph-outline add-note box-padding analyze archive id-badge person-check hexagon
  three-oclock-alt moon tags pen-tool person-search heart view-360 lifebuoy-square book keyboard
  rombus-add fax-machine printer wine-glass alarm magnifying-scope image-search lock 11-box
  message-comment smart-watch comment-off speedometer hard-drive first-aid-off
  distribute-horizontally text-and-image-split location-arrow-box warning-box twelve-oclock
  switch-vertically-box scan-document remove-person pop-out-window paper-note message-ai inbox-off
`.trim().split(/\s+/);

const root = new URL('../', import.meta.url);
const width = COLUMNS * PITCH - (PITCH - ICON);
const height = Math.ceil(ICONS.length / COLUMNS) * PITCH - (PITCH - ICON);

async function drawing(slug, shape, fill) {
  const read = (name) => readFile(new URL(`icons/${slug}/${name}.svg`, root), 'utf8');
  // Some icons only come as an outline.
  const source = await read(`${shape}-${fill}`).catch(() => read(`${shape}-outline`));
  const [, w, h] = source.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/).map(Number);
  return { w, h, paths: source.replace(/<\/?svg[^>]*>/g, '').trim() };
}

for (const [name, shape] of Object.entries(SHAPES)) {
  for (const fill of FILLS) {
    const cells = await Promise.all(ICONS.map(async (slug, i) => {
      const { w, h, paths } = await drawing(slug, shape, fill);
      const scale = ICON / Math.max(w, h);
      const x = (i % COLUMNS) * PITCH + (ICON - w * scale) / 2;
      const y = Math.floor(i / COLUMNS) * PITCH + (ICON - h * scale) / 2;
      return `<g transform="translate(${x} ${y}) scale(${scale})">${paths}</g>`;
    }));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="#fff">${cells.join('')}</svg>`;
    const { data } = optimize(svg, { multipass: true, floatPrecision: 2 });
    await writeFile(new URL(`site/grids/${name}-${fill}-large.svg`, root), data);
  }
}
console.log(`Drew ${ICONS.length} icons in ${Object.keys(SHAPES).length * FILLS.length} grids, ${width} x ${height}.`);
