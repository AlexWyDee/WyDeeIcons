// Turns icons/ into one component file per icon and shape, under src/generated/.
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadIcons } from './lib/icons.mjs';
import { SHAPES } from './lib/names.mjs';

const OUT = fileURLToPath(new URL('../src/generated/', import.meta.url));
const icons = await loadIcons();

const layer = ({ d, evenOdd, opacity }) =>
  `{ d: ${JSON.stringify(d)}${evenOdd ? ', evenOdd: true' : ''}${opacity < 1 ? `, opacity: ${opacity}` : ''} }`;

await rm(OUT, { recursive: true, force: true });
for (const shape of SHAPES) {
  const dir = join(OUT, shape);
  await mkdir(dir, { recursive: true });
  for (const icon of icons) {
    const fills = icon.fills.map(
      (fill) => `  ${fill}: [\n${icon.variants[`${shape}-${fill}`].map((l) => `    ${layer(l)},`).join('\n')}\n  ],`,
    );
    await writeFile(
      join(dir, `${icon.component}.ts`),
      `import { createIcon } from '../../createIcon.js';\n\nexport const ${icon.component} = /*#__PURE__*/ createIcon('${icon.component}', ${icon.width}, {\n${fills.join('\n')}\n});\n`,
    );
  }
  const exports = icons.map((i) => `export { ${i.component} } from './${i.component}.js';`);
  await writeFile(
    join(dir, 'index.ts'),
    `${exports.join('\n')}\nexport type { Fill, IconProps } from '../../createIcon.js';\n`,
  );
}
await writeFile(
  join(OUT, 'icons.json'),
  `${JSON.stringify(icons.map(({ slug, name, component, category, width, fills, tags }) => ({ slug, name, component, category, width, fills, tags })), null, 2)}\n`,
);
console.log(`Generated ${icons.length} icons x ${SHAPES.length} shapes`);
