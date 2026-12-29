import { expect, test } from 'vitest';

import css from './global.css?raw';

/**
 * jsdom lays nothing out, so this only guards the way around a defect of WebKitGTK: in a
 * container query, rem and em count the text size of the system twice, and a screen at
 * 125% gets the layout for a small window (docs/known-issues/webkitgtk/).
 */
test('layouts_count_the_width_of_the_window_in_px', () => {
  const queries = [...css.matchAll(/@container[^{]+/g)].map(([query]) => query);
  expect(queries).not.toHaveLength(0);
  for (const query of queries) {
    expect(query).toMatch(/\d+px/);
    expect(query).not.toMatch(/\d(rem|em)\b/);
  }
});
