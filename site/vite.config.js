import { defineConfig } from 'vite';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// Uses the built package in dist/, so the site shows exactly what an app would get.
const dist = (shape) => fileURLToPath(new URL(`../dist/generated/${shape}/index.js`, import.meta.url));

// Fills in the icon counts on the home page from the built package.
const iconCounts = {
  name: 'icon-counts',
  async transformIndexHtml(html) {
    if (!html.includes('%PICTOGRAMS%')) return html;
    const read = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
    const icons = await read('../dist/generated/icons.json');
    const free = await read('./free-icons.json');
    const slugs = new Set(icons.map((icon) => icon.slug));
    const unknown = free.filter((slug) => !slugs.has(slug));
    if (unknown.length) throw new Error(`free-icons.json lists icons that don't exist: ${unknown.join(', ')}`);
    const variants = icons.reduce((sum, icon) => sum + icon.fills.length * 3, 0);
    const categories = new Set(icons.map((icon) => icon.category)).size;
    return html.replaceAll('%PICTOGRAMS%', icons.length).replaceAll('%FREE%', free.length).replace('%VARIANTS%', variants).replace('%CATEGORIES%', categories);
  },
};

// Puts the passcode screen, locked until the code is entered, on every page.
const passcode = {
  name: 'passcode',
  async transformIndexHtml(html) {
    const gate = await readFile(new URL('./gate.html', import.meta.url), 'utf8');
    return html.replace('<html', '<html class="locked"').replace(/<body[^>]*>/, (body) => `${body}\n${gate}`);
  },
};

// Turns <!-- icons sharp-outline home,camera --> into those icons, drawn in that style. Icons that are
// only in Figma so far come from changelog/next/ until they are synced.
const iconRows = {
  name: 'icon-rows',
  async transformIndexHtml(html) {
    const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
    const rows = [...html.matchAll(/<!-- icons (\S+) (\S+) -->/g)];
    for (const [comment, style, slugs] of rows) {
      const files = slugs.split(',').map((slug) => read(`../icons/${slug}/${style}.svg`).catch(() => read(`./changelog/next/${slug}.svg`)));
      html = html.replace(comment, (await Promise.all(files)).join(''));
    }
    return html;
  },
};

export default defineConfig({
  plugins: [iconCounts, iconRows, passcode],
  root: fileURLToPath(new URL('.', import.meta.url)),
  resolve: {
    alias: {
      'wydee-icons/sharp': dist('sharp'),
      'wydee-icons/soft': dist('soft'),
      'wydee-icons/round': dist('round'),
    },
  },
  base: './',
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: {
        home: fileURLToPath(new URL('./index.html', import.meta.url)),
        changelog: fileURLToPath(new URL('./changelog/index.html', import.meta.url)),
        license: fileURLToPath(new URL('./license/index.html', import.meta.url)),
        library: fileURLToPath(new URL('./library/index.html', import.meta.url)),
      },
    },
  },
  server: { port: 5199, fs: { allow: ['..'] } },
});
