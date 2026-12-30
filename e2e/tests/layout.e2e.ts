/**
 * Layout tests for the control panel in the real webview (A11Y-01.4).
 *
 * Everything the panel shows has to fit every window: nothing scrolls sideways, sticks out,
 * is too small to click or is hidden while it has the focus. `findLayoutProblems` has the
 * rules. Large text needs no window of its own here: the webview zooms the page with it, so
 * a small window and large text are the same case.
 */

import { switchToControlPanel } from '../support/ipc.js';
import { findLayoutProblems } from '../support/layout.js';

/** Small, narrow and tall, as it opens, and wide. In CSS pixels; no display is larger. */
const WINDOWS = [
  [480, 480],
  [560, 800],
  [700, 600],
  [960, 560],
  [1600, 900],
] as const;

const TABS = ['Magnification', 'General'] as const;

describe('Luminos control panel layout', () => {
  before(async () => {
    await switchToControlPanel();
  });

  for (const [width, height] of WINDOWS) {
    it(`fits a window of ${width} x ${height}`, async () => {
      await browser.setWindowSize(width, height);
      // Not to the pixel: the window may have a frame.
      await browser.waitUntil(
        async () => Math.abs((await browser.execute(() => window.innerWidth)) - width) < 20,
        { timeout: 15_000, timeoutMsg: `the window never became ${width} wide` }
      );

      for (const tab of TABS) {
        const button = await $(`button[role="tab"]*=${tab}`);
        await button.click();
        await expect(button).toHaveAttribute('aria-selected', 'true');
        expect(await browser.execute(findLayoutProblems)).toEqual([]);
      }
    });
  }
});
