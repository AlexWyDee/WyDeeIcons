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
    const icons = JSON.parse(await readFile(new URL('../dist/generated/icons.json', import.meta.url), 'utf8'));
    const variants = icons.reduce((sum, icon) => sum + icon.fills.length * 3, 0);
    const categories = new Set(icons.map((icon) => icon.category)).size;
    return html.replace('%PICTOGRAMS%', icons.length).replace('%VARIANTS%', variants).replace('%CATEGORIES%', categories);
  },
};

// Puts the passcode screen at the top of every page, locked until the code is entered.
const passcodeGate = {
  name: 'passcode-gate',
  async transformIndexHtml(html) {
    const gate = await readFile(new URL('./gate.html', import.meta.url), 'utf8');
    return html.replace('<html', '<html class="locked"').replace(/<body[^>]*>/, (body) => `${body}\n${gate}`);
  },
};

export default defineConfig({
  plugins: [iconCounts, passcodeGate],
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
        license: fileURLToPath(new URL('./license/index.html', import.meta.url)),
        library: fileURLToPath(new URL('./library/index.html', import.meta.url)),
      },
    },
  },
  server: { port: 5199, fs: { allow: ['..'] } },
});
