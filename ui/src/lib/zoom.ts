import { MAX_ZOOM, MIN_ZOOM, ZOOM_STEPS } from '../ipc/constants';

/** Where a step leads: `in` to a larger picture, `out` to a smaller one. */
export type ZoomDirection = 'in' | 'out';

/** Limits a zoom level to what the engine accepts. */
export const clampZoom = (level: number): number => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, level));

/** The zoom level as the panel shows and says it, always with one decimal: `3.0x`. */
export const formatZoom = (level: number): string => `${level.toFixed(1)}x`;

/** The label of a zoom step, with a decimal only where it needs one: `3x`, `4.5x`. */
export const formatZoomStep = (step: number): string => `${step}x`;

/**
 * The next zoom step in a direction (US-3.2.1), as the shortcuts go through them.
 * @returns The step, or `null` at the lowest and the highest zoom.
 */
export const nextZoomStep = (level: number, direction: ZoomDirection): number | null => {
  if (direction === 'in') {
    return ZOOM_STEPS.find((step) => step > level) ?? null;
  }
  return [...ZOOM_STEPS].reverse().find((step) => step < level) ?? null;
};
