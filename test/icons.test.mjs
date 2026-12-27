import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { createElement as h } from 'react';
import { renderToStaticMarkup as render } from 'react-dom/server';
import * as round from 'wydee-icons/round';
import * as sharp from 'wydee-icons/sharp';
import * as soft from 'wydee-icons/soft';
import { findIcons } from '../scripts/lib/figma.mjs';
import { toComponent, toSlug, toTags } from '../scripts/lib/names.mjs';
import { parseSvg } from '../scripts/lib/svg.mjs';

const icons = JSON.parse(await readFile(new URL('../src/generated/icons.json', import.meta.url), 'utf8'));
const svg = (body, attrs = '') => `<svg viewBox="0 0 24 24" fill="none" ${attrs}>${body}</svg>`;

test('every icon renders in every shape and fill it supports', () => {
  for (const [shape, set] of Object.entries({ sharp, soft, round })) {
    assert.deepEqual(Object.keys(set).sort(), icons.map((i) => i.component).sort());
    for (const { component, fills } of icons) {
      for (const fill of fills) {
        const html = render(h(set[component], { fill }));
        assert.match(html, /<path/, `${shape} ${component} ${fill}`);
        assert.doesNotMatch(html, /#363738| id=/);
      }
    }
  }
});

test('defaults to a 24px outline icon hidden from screen readers', () => {
  const html = render(h(round.Home));
  assert.equal(html, render(h(round.Home, { fill: 'outline' })));
  assert.notEqual(html, render(h(round.Home, { fill: 'solid' })));
  assert.match(html, /width="24" height="24"/);
  assert.match(html, /aria-hidden="true"/);
});

test('a title or aria-label makes the icon accessible', () => {
  for (const props of [{ title: 'Home' }, { 'aria-label': 'Home' }]) {
    const html = render(h(round.Home, props));
    assert.match(html, /role="img"/);
    assert.doesNotMatch(html, /aria-hidden/);
  }
});

test('wide icons keep their proportions', () => {
  assert.match(render(h(round.CommandKeyBox2, { size: 48 })), /width="76" height="48"/);
  const em = render(h(round.CommandKeyBox2, { size: '1em' }));
  assert.match(em, /height="1em"/);
  assert.doesNotMatch(em, / width=/);
});

test('tonal icons accept a second color', () => {
  assert.match(render(h(round.Home, { fill: 'tonal' })), /opacity="0.3"/);
  const colored = render(h(round.Home, { fill: 'tonal', secondaryColor: 'tomato' }));
  assert.match(colored, /fill="tomato" opacity="1"/);
  assert.match(render(h(round.Home, { fill: 'tonal', secondaryOpacity: 0.5 })), /opacity="0.5"/);
});

test('an unsupported fill falls back to outline for untyped callers', () => {
  assert.equal(render(h(round.Search, { fill: 'solid' })), render(h(round.Search)));
});

test('names become slugs, components and tags', () => {
  assert.equal(toSlug("Ten O'clock"), 'ten-oclock');
  assert.equal(toComponent('mail off'), 'MailOff');
  assert.equal(toComponent('2 Columns'), 'Icon2Columns');
  assert.equal(toComponent('Progress Pie 1/8'), 'ProgressPie1Of8');
  assert.deepEqual(toTags('Bookmark, Save, save'), ['bookmark', 'save']);
});

test('drawing problems stop the import', () => {
  const d = 'd="M0 0h9v9z"';
  assert.throws(() => parseSvg(svg(`<path ${d} fill="#fff"/>`)), /unexpected color/);
  assert.throws(() => parseSvg(svg(`<path ${d} fill="black" stroke="#363738"/>`)), /live stroke/);
  assert.throws(() => parseSvg(svg('<image/>')), /unsupported element/);
  assert.throws(() => parseSvg(svg('')), /nothing to draw/);
});

test('harmless export quirks are cleaned up', () => {
  const clip = (w) => `<g clip-path="url(#c)"><path d="M0 0L9 9L-nan -nanL9 0Z" fill="#363738"/></g><defs><clipPath id="c"><rect width="${w}" height="24" fill="white"/></clipPath></defs>`;
  const { layers } = parseSvg(svg(clip(24)));
  assert.equal(layers.length, 1);
  assert.doesNotMatch(layers[0].d, /nan/);
  const curve = `<path d="M0 0L9 9C-nan -nan -nan -nan -nan -nanC-nan -nan -nan -nan 0 9Z" fill="#363738"/>`;
  assert.deepEqual(parseSvg(svg(curve)).layers, parseSvg(svg('<path d="M0 0L9 9L0 9Z" fill="#363738"/>')).layers);
  assert.throws(() => parseSvg(svg(clip(12))), /unsupported group effect/);
  assert.throws(() => parseSvg(svg('<path d="Mnan 0h9v9z"/>')), /broken point/);
});

test('icons are read from Figma, and mislabelled ones are reported', () => {
  const set = (id, name, labels) => ({
    id, name, type: 'COMPONENT_SET',
    children: labels.map((label, i) => ({ id: `${id}${i}`, name: label, absoluteBoundingBox: { width: 24.00005 } })),
  });
  const plain = ['Fill=Outline, Style=Sharp', 'Fill=Outline,Style=Soft', 'Fill=Outline, Style=Round'];
  const page = {
    type: 'PAGE',
    children: [
      { type: 'FRAME', name: 'All Icons', children: [{ type: 'FRAME', children: [{ type: 'TEXT', characters: 'Data ' }, set('1:', 'Filter', plain), set('2:', 'Stars', [...plain.slice(0, 2), 'Fill=Tonal, Style=Soft'])] }] },
      set('3:', 'Acme', ['Mono=Yes']),
      set('4:', 'Blank', ['Style=N/A']),
      set('5:', 'filter', plain),
    ],
  };
  const { icons, skipped, problems } = findIcons(page, { '1:': { description: 'sort, narrow' } });
  assert.deepEqual(icons.map((i) => i.name), ['Filter']);
  assert.deepEqual(icons[0].variants, { 'sharp-outline': '1:0', 'soft-outline': '1:1', 'round-outline': '1:2' });
  assert.equal(icons[0].width, 24);
  assert.equal(icons[0].category, 'Data');
  assert.equal(icons[0].description, 'sort, narrow');
  assert.deepEqual(skipped, ['Acme', 'Blank']);
  assert.equal(problems.length, 2);
  assert.match(problems[0], /Stars: missing .*round outline/);
  assert.match(problems[1], /same name as "Filter"/);
});

test('rounded rectangles become paths', () => {
  const { layers } = parseSvg(svg('<rect opacity="0.3" x="7" y="3" width="14" height="10" rx="2" fill="#363738"/>'));
  assert.deepEqual(layers, [{ d: 'M9 3h10a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2', evenOdd: false, opacity: 0.3 }]);
});

test('shared shapes are inlined and exact repeats dropped', () => {
  const use = '<use href="#a" fill="#363738"/>';
  const { layers } = parseSvg(svg(`${use}${use}<defs><path id="a" d="M0 0h9v9z"/></defs>`));
  assert.equal(layers.length, 1);
});
