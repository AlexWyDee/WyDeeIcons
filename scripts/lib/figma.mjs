// Talks to the Figma REST API and turns the library file into a list of icons to export.
import { toSlug } from './names.mjs';

const API = process.env.FIGMA_API ?? 'https://api.figma.com';
const SHAPE_WORDS = { sharp: 'sharp', soft: 'soft', normal: 'soft', round: 'round', rounded: 'round' };
const FILL_WORDS = { outline: 'outline', solid: 'solid', tonal: 'tonal' };

// Not icons: mockup cursors, loading animations and an empty spacer. Logos are found by their
// "Mono" property instead.
const SKIP = /^(Blank$|Loading (Icon|Ring) |Mouse, Cursor, Pointer$|pointer, cursor, hand, glove$)/;

const sleep = (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000));

/** Call the API, waiting when Figma asks to slow down. */
export async function api(path, token, tries = 5) {
  const response = await fetch(`${API}${path}`, { headers: { 'X-Figma-Token': token } });
  if (response.ok) return response.json();
  if (response.status === 403) throw new Error('Figma refused the token. Check that it is current and can read file content.');
  if (response.status === 404) throw new Error('Figma could not find the file. Check that the token’s account can open it.');
  const wait = response.status === 429 ? Number(response.headers.get('retry-after') ?? 30) : 3;
  if (tries > 1 && (response.status === 429 || response.status >= 500)) {
    if (wait > 180) {
      throw new Error(`Figma’s rate limit is used up for ${Math.ceil(wait / 60)} minutes. Run the sync again then; it carries on where it stopped.`);
    }
    console.log(`Figma asked to wait ${wait}s`);
    await sleep(wait);
    return api(path, token, tries - 1);
  }
  throw new Error(`Figma answered ${response.status}: ${(await response.text()).slice(0, 200)}`);
}

/** Download an exported SVG. These links are public and temporary, so the token is not sent. */
export async function download(url, tries = 4) {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`download failed (${response.status})`);
    return await response.text();
  } catch (error) {
    if (tries === 1) throw error;
    await sleep(1);
    return download(url, tries - 1);
  }
}

/** Run a job for every item, a few at a time. */
export async function pool(items, size, job) {
  const queue = items.entries();
  await Promise.all(Array.from({ length: size }, async () => {
    for (const [, item] of queue) await job(item);
  }));
}

/** "Fill=Solid,Style=Sharp" -> { fill: 'solid', style: 'sharp' } */
const readLabel = (name) => Object.fromEntries(
  name.split(',').map((part) => part.split('=').map((word) => word.trim().toLowerCase())).map(([k, v]) => [k, v ?? '']),
);

/** The heading of a category frame: its first text that is not part of an icon. */
const titleOf = (node) => {
  if (node.type === 'TEXT') return node.characters.trim();
  if (/^(COMPONENT|COMPONENT_SET|INSTANCE)$/.test(node.type)) return undefined;
  for (const child of node.children ?? []) {
    const title = titleOf(child);
    if (title) return title;
  }
};

/**
 * Find every icon in a page. Each frame directly inside "All Icons" is a category. Returns the icons that are labelled correctly, the names left out on
 * purpose, and a list of problems to fix in Figma.
 */
export function findIcons(page, componentSets) {
  const icons = [];
  const skipped = [];
  const problems = [];
  const slugs = new Map();

  const read = (set, category) => {
    const labels = set.children.map((child) => readLabel(child.name));
    if (SKIP.test(set.name) || labels.some((label) => 'mono' in label)) return skipped.push(set.name);

    const variants = {};
    const issues = new Set();
    set.children.forEach((child, i) => {
      const shape = SHAPE_WORDS[labels[i].style];
      const fill = FILL_WORDS[labels[i].fill];
      const key = `${shape}-${fill}`;
      if (!shape || !fill) issues.add(`unknown label "${child.name}"`);
      else if (variants[key]) issues.add(`two variants labelled "${child.name}"`);
      else variants[key] = child.id;
    });
    const fills = Object.values(FILL_WORDS).filter((fill) => Object.keys(variants).some((key) => key.endsWith(fill)));
    const missing = ['sharp', 'soft', 'round'].flatMap((shape) =>
      [...new Set(['outline', ...fills])].filter((fill) => !variants[`${shape}-${fill}`]).map((fill) => `${shape} ${fill}`),
    );
    if (missing.length) issues.add(`missing ${missing.join(', ')}`);

    const slug = toSlug(set.name);
    if (slugs.has(slug)) issues.add(`same name as "${slugs.get(slug)}"`);
    slugs.set(slug, set.name);

    if (issues.size) return problems.push(`${set.name}: ${[...issues].join('; ')}`);
    const width = Math.round(set.children[0].absoluteBoundingBox.width);
    icons.push({ slug, name: set.name, category, figmaId: set.id, width, fills, variants, description: componentSets[set.id]?.description });
  };
  const walk = (node, category) => {
    if (node.type === 'COMPONENT_SET') return read(node, category);
    node.children?.forEach((child) => walk(child, node.name === 'All Icons' ? titleOf(child) : category));
  };
  walk(page);
  return { icons, skipped, problems };
}
