// Usage: npm run sync            Update icons/ from the Figma library
//        npm run sync -- --check  Only report what would change and what needs fixing
// Needs FIGMA_TOKEN in .env. See README.md.
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { api, download, findIcons, pool } from './lib/figma.mjs';
import { ICONS_DIR } from './lib/icons.mjs';
import { toComponent, toTags } from './lib/names.mjs';
import { formatSvg, parseSvg } from './lib/svg.mjs';

const FILE = '74grLmq8XLxvk7bpKSLBsc';
const PAGE = '0:1';
const BATCH = 200;
const OUT = process.env.ICONS_DIR ?? ICONS_DIR;
const CACHE = process.env.SYNC_CACHE ?? fileURLToPath(new URL('../.cache/figma/', import.meta.url));

const list = (title, names) => names.length && console.log(`\n${title}\n- ${names.join('\n- ')}`);

async function main() {
  const token = process.env.FIGMA_TOKEN;
  if (!token) throw new Error('No FIGMA_TOKEN found. Add it to .env (see README.md).');

  console.log('Reading the Figma file');
  const file = await api(`/v1/files/${FILE}/nodes?ids=${PAGE}`, token);
  const { document, componentSets } = file.nodes[PAGE];
  const { icons, skipped, problems } = findIcons(document, componentSets);
  const variants = icons.flatMap((icon) => Object.values(icon.variants));
  console.log(`Found ${icons.length} icons with ${variants.length} variants; left out ${skipped.length} logos and mockup parts`);

  const current = (await readdir(OUT, { withFileTypes: true }).catch(() => [])).filter((e) => e.isDirectory()).map((e) => e.name);
  // An icon with a problem keeps the version it already has here.
  const broken = new Set(problems.map((problem) => problem.split(':')[0]));
  const names = new Set(icons.map((icon) => icon.slug));
  const removed = [];
  for (const slug of current) {
    if (names.has(slug)) continue;
    const meta = JSON.parse(await readFile(join(OUT, slug, 'meta.json'), 'utf8'));
    if (!broken.has(meta.name)) removed.push(slug);
  }
  if (removed.length > 20 && removed.length > current.length / 4) {
    throw new Error(`${removed.length} of ${current.length} icons are gone from Figma. Nothing was changed; check the file first.`);
  }

  if (process.argv.includes('--check')) {
    list('New:', icons.filter((icon) => !current.includes(icon.slug)).map((icon) => icon.name));
    list('Would be removed:', removed);
    list('Fix in Figma:', problems);
    return;
  }

  // Exports are kept per file version, so a sync that was cut short carries on where it stopped.
  const cache = join(CACHE, String(file.version));
  await mkdir(cache, { recursive: true });
  const cached = (id) => join(cache, `${id.replace(':', '-')}.svg`);
  const have = new Set(await readdir(cache));
  const wanted = variants.filter((id) => !have.has(`${id.replace(':', '-')}.svg`));
  const failed = new Set();
  for (let i = 0; i < wanted.length; i += BATCH) {
    const ids = wanted.slice(i, i + BATCH);
    const { images } = await api(`/v1/images/${FILE}?format=svg&ids=${ids.join(',')}`, token);
    await pool(ids, 16, async (id) => {
      if (!images[id]) return failed.add(id);
      await writeFile(cached(id), await download(images[id]));
    });
    console.log(`Exported ${Math.min(i + BATCH, wanted.length)} of ${wanted.length}`);
  }

  let written = 0;
  for (const { slug, name, category, figmaId, width, fills, variants: ids, description } of icons) {
    try {
      const files = [];
      for (const [key, id] of Object.entries(ids)) {
        if (failed.has(id)) throw new Error(`${key}: Figma could not export it`);
        const svg = parseSvg(await readFile(cached(id), 'utf8'), key);
        if (svg.width !== width || svg.height !== 24) throw new Error(`${key}: ${svg.width}x${svg.height}, expected ${width}x24`);
        files.push([`${key}.svg`, formatSvg(svg)]);
      }
      const meta = { name, component: toComponent(name), category, figmaId, width, fills, tags: toTags(description) };
      const dir = join(OUT, slug);
      await rm(dir, { recursive: true, force: true });
      await mkdir(dir, { recursive: true });
      await writeFile(join(dir, 'meta.json'), `${JSON.stringify(meta, null, 2)}\n`);
      for (const [path, text] of files) await writeFile(join(dir, path), text);
      written += 1;
    } catch (error) {
      problems.push(`${name}: ${error.message}`);
    }
  }
  for (const slug of removed) await rm(join(OUT, slug), { recursive: true });
  for (const old of await readdir(CACHE)) if (old !== String(file.version)) await rm(join(CACHE, old), { recursive: true });

  console.log(`\nSynced ${written} icons, removed ${removed.length}`);
  list('Not synced, fix in Figma:', problems);
}

main().catch((error) => {
  console.error(`\n${error.message}`);
  process.exitCode = 1;
});
