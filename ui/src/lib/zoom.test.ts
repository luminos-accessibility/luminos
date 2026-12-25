import { describe, expect, test } from 'vitest';

import { MAX_ZOOM, MIN_ZOOM } from '../ipc/constants';
import { clampZoom, formatZoom, formatZoomStep, nextZoomStep } from './zoom';

describe('zoom', () => {
  test('zoom_next_step_goes_through_all_steps_in_both_directions', () => {
    const walk = (start: number, direction: 'in' | 'out'): readonly number[] => {
      const next = nextZoomStep(start, direction);
      return next === null ? [] : [next, ...walk(next, direction)];
    };
    expect(walk(MIN_ZOOM, 'in')).toEqual([2, 3, 4.5, 7, 10, 15, 20]);
    expect(walk(MAX_ZOOM, 'out')).toEqual([15, 10, 7, 4.5, 3, 2, 1.5]);
  });

  test('zoom_next_step_from_between_goes_to_the_neighbour', () => {
    expect(nextZoomStep(5.5, 'in')).toBe(7);
    expect(nextZoomStep(5.5, 'out')).toBe(4.5);
  });

  test('zoom_clamp_keeps_the_limits_of_the_engine', () => {
    expect(clampZoom(0)).toBe(MIN_ZOOM);
    expect(clampZoom(100)).toBe(MAX_ZOOM);
    expect(clampZoom(6.5)).toBe(6.5);
  });

  test('zoom_format_has_a_decimal_in_values_but_not_in_round_steps', () => {
    expect(formatZoom(3)).toBe('3.0x');
    expect(formatZoomStep(3)).toBe('3x');
    expect(formatZoomStep(4.5)).toBe('4.5x');
  });
});
