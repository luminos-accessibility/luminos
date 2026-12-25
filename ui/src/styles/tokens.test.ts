import { describe, expect, test } from 'vitest';

import css from './tokens.css?raw';

/**
 * The contrast of the colours that lie on each other (A11Y-01.1), as listed in
 * docs/design/control-panel-spec.md. jsdom draws nothing, so axe cannot check it there.
 */

type Colours = ReadonlyMap<string, string>;

const coloursIn = (block: string): Colours =>
  new Map(
    [...block.matchAll(/--([a-z-]+):\s*(#[0-9a-f]{6});/g)].map((match) => [
      match[1] ?? '',
      match[2] ?? '',
    ])
  );

/** Relative luminance, as WCAG 2.2 defines it. */
const luminance = (hex: string): number => {
  const channel = (start: number): number => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
};

const contrast = (colours: Colours, front: string, back: string): number => {
  const [a, b] = [front, back].map((name) => {
    const colour = colours.get(name);
    if (colour === undefined) {
      throw new Error(`tokens.css has no colour '${name}'`);
    }
    return luminance(colour);
  }) as [number, number];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};

const TEXT = 4.5;
const DRAWING = 3;

const PAIRS = [
  ['text', 'surface-page', TEXT],
  ['text', 'surface-tabs', TEXT],
  ['text', 'surface-raised', TEXT],
  ['text', 'accent-soft', TEXT],
  ['text', 'problem-soft', TEXT],
  ['text-quiet', 'surface-page', TEXT],
  ['text-quiet', 'surface-tabs', TEXT],
  ['text-quiet', 'surface-raised', TEXT],
  ['text-quiet', 'accent-soft', TEXT],
  ['on-accent', 'accent', TEXT],
  ['control-line', 'surface-raised', DRAWING],
  ['control-line', 'surface-tabs', DRAWING],
  ['control-line', 'surface-page', DRAWING],
  ['control-line', 'accent-soft', DRAWING],
  ['control-line', 'problem-soft', DRAWING],
  ['accent', 'surface-raised', DRAWING],
  ['accent', 'surface-tabs', DRAWING],
  ['accent', 'surface-page', DRAWING],
  ['accent', 'accent-soft', DRAWING],
  ['groove', 'surface-raised', DRAWING],
  ['problem', 'surface-page', DRAWING],
  ['problem', 'problem-soft', DRAWING],
] as const;

const [lightBlock = '', darkBlock = ''] = css.split('@media');
const SETS = [
  ['light', coloursIn(lightBlock)],
  ['dark', coloursIn(darkBlock)],
] as const;

describe('colour tokens', () => {
  test('tokens_both_modes_define_the_same_colours', () => {
    const [light, dark] = SETS.map(([, colours]) => [...colours.keys()]);
    expect(light).toHaveLength(13);
    expect(dark).toEqual(light);
  });

  describe.each(SETS)('%s', (_mode, colours) => {
    test.each(PAIRS)('tokens_%s_on_%s_reach_%s_to_1', (front, back, needed) => {
      expect(contrast(colours, front, back)).toBeGreaterThanOrEqual(needed);
    });
  });
});
