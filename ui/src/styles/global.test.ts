import { expect, test } from 'vitest';

import css from './global.css?raw';

/** jsdom lays nothing out. These guard rules that nobody would miss until a window is resized. */

const rules = css.replace(/\/\*[\s\S]*?\*\//g, '');

test('layout_uses_no_grid_float_or_fixed_position', () => {
  expect(rules).not.toMatch(/\bgrid\b|\bfloat:/);
  const positioned = [...rules.matchAll(/([^{}]+)\{[^{}]*position: (?:absolute|fixed|sticky)/g)];
  expect(positioned.map(([, selector]) => selector?.trim())).toEqual([
    '.option-input',
    '.visually-hidden',
  ]);
});

/**
 * In a container query, WebKitGTK counts the text size of the system twice for rem and em, so
 * that a screen at 125% gets the layout for a small window (docs/known-issues/webkitgtk/).
 */
test('layout_asks_for_the_size_of_the_window_in_rem', () => {
  expect(rules).not.toContain('@container');
  const queries = [...rules.matchAll(/@media[^{]+/g)]
    .map(([query]) => query)
    .filter((query) => /width|height/.test(query));
  expect(queries).not.toHaveLength(0);
  for (const query of queries) {
    expect(query).toMatch(/\d+rem/);
    expect(query).not.toMatch(/\dpx/);
  }
});
