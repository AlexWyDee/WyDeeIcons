import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FILLS, SHAPES } from './names.mjs';
import { parseSvg } from './svg.mjs';

export const ICONS_DIR = fileURLToPath(new URL('../../icons/', import.meta.url));

/** Load every icon in icons/ and check the set is complete and consistent. */
export async function loadIcons(dir = ICONS_DIR) {
  const errors = [];
  const icons = [];
  const components = new Map();
  const entries = (await readdir(dir, { withFileTypes: true })).filter((e) => e.isDirectory());

  for (const { name: slug } of entries.sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
    const meta = JSON.parse(await readFile(join(dir, slug, 'meta.json'), 'utf8'));
    const files = (await readdir(join(dir, slug))).filter((f) => f.endsWith('.svg'));
    const key = meta.component.toLowerCase();
    if (components.has(key)) errors.push(`${slug}: same component name as ${components.get(key)}`);
    components.set(key, slug);

    const expected = SHAPES.flatMap((s) => meta.fills.map((f) => `${s}-${f}.svg`));
    for (const f of expected) if (!files.includes(f)) errors.push(`${slug}: missing ${f}`);
    for (const f of files) if (!expected.includes(f)) errors.push(`${slug}: unexpected ${f}`);
    if (!meta.fills.includes('outline')) errors.push(`${slug}: no outline fill`);
    if (meta.fills.some((f) => !FILLS.includes(f))) errors.push(`${slug}: unknown fill`);

    const variants = {};
    for (const file of files.filter((f) => expected.includes(f))) {
      try {
        const svg = parseSvg(await readFile(join(dir, slug, file), 'utf8'), `${slug}/${file}`);
        if (svg.width !== meta.width || svg.height !== 24) {
          errors.push(`${slug}/${file}: ${svg.width}x${svg.height}, expected ${meta.width}x24`);
        }
        variants[file.replace('.svg', '')] = svg.layers;
      } catch (error) {
        errors.push(error.message);
      }
    }
    icons.push({ slug, ...meta, variants });
  }
  if (errors.length) throw new Error(`Icon check failed:\n- ${errors.join('\n- ')}`);
  return icons;
}
