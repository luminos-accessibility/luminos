/**
 * Layout tests for the control panel in the real webview (A11Y-01.4).
 *
 * Everything the panel shows has to fit every window: nothing scrolls sideways, sticks out,
 * is too small to click or is hidden while it has the focus. `findLayoutProblems` has the
 * rules. Large text needs no window of its own here: the webview zooms the page with it, so
 * a small window and large text are the same case.
 */

import { switchToControlPanel } from '../support/ipc.js';
import { findLayoutProblems, readFocusedOption } from '../support/layout.js';

type Size = readonly [width: number, height: number];

/** The cards stand below each other here, so that the page is longer than its room. */
const LONG_PAGE: Size = [800, 560];

/** As large as the display of the tests allows. The page has more room than it needs. */
const WIDE: Size = [1600, 900];

/** Small, narrow and tall, as it opens, and wide. In CSS pixels. */
const WINDOWS: readonly Size[] = [[480, 480], [560, 800], [700, 600], LONG_PAGE, [960, 560], WIDE];

/**
 * At 400%, or with a very large font, a window has no more height than this. No window here can
 * be so low, but the panel can.
 */
const LOW = [160, 200, 240, 280, 320] as const;

const TABS = ['Magnification', 'General'] as const;

const resizeTo = async ([width, height]: Size): Promise<void> => {
  await browser.setWindowSize(width, height);
  // Not to the pixel: the window may have a frame.
  await browser.waitUntil(
    async () => Math.abs((await browser.execute(() => window.innerWidth)) - width) < 20,
    { timeout: 15_000, timeoutMsg: `the window never became ${width} wide` }
  );
};

const showTab = async (name: (typeof TABS)[number]): Promise<void> => {
  const button = await $(`button[role="tab"]*=${name}`);
  await button.click();
  await expect(button).toHaveAttribute('aria-selected', 'true');
};

/** An empty text gives the panel the height of the window again. */
const setPanelHeight = async (height: string): Promise<void> => {
  await browser.execute((value: string) => {
    document.querySelector<HTMLElement>('.panel')?.style.setProperty('block-size', value);
  }, height);
};

/**
 * The panel measures its page after it is drawn, and becomes a stop of the Tab key only then. So
 * a problem counts when it stays.
 */
const expectNoLayoutProblems = async (): Promise<void> => {
  let problems: readonly string[] | undefined;
  try {
    await browser.waitUntil(
      async () => {
        problems = await browser.execute(findLayoutProblems);
        return problems.length === 0;
      },
      { timeout: 5_000, interval: 250 }
    );
  } catch (error) {
    // The problems say more than that the time is up. Without any, the check itself failed.
    if (problems === undefined) {
      throw error;
    }
  }
  expect(problems).toEqual([]);
};

/** Presses an arrow key, which has to lead to this option and show all of it. */
const pressAndExpectOption = async (
  key: 'ArrowLeft' | 'ArrowRight',
  index: number
): Promise<void> => {
  await browser.keys(key);
  await browser.waitUntil(
    async () => {
      const focused = await browser.execute(readFocusedOption);
      return focused.index === index && focused.isSeen;
    },
    { timeout: 5_000, timeoutMsg: `${key} did not lead to all of option ${index}` }
  );
};

describe('Luminos control panel layout', () => {
  before(async () => {
    await switchToControlPanel();
  });

  // Also after a test that failed halfway, or the next one fails with it.
  afterEach(async () => {
    await setPanelHeight('');
  });

  for (const size of WINDOWS) {
    it(`fits a window of ${size.join(' x ')}`, async () => {
      await resizeTo(size);
      for (const tab of TABS) {
        await showTab(tab);
        await expectNoLayoutProblems();
      }
    });
  }

  for (const height of LOW) {
    it(`shows what has the focus in a height of ${height}`, async () => {
      await resizeTo([480, 480]);
      for (const tab of TABS) {
        await showTab(tab);
        await setPanelHeight(`${height}px`);
        await expectNoLayoutProblems();
        await setPanelHeight('');
      }
    });
  }

  for (const height of LOW) {
    it(`shows each option that an arrow key chooses in a height of ${height}`, async () => {
      await resizeTo([480, 480]);
      for (const tab of TABS) {
        await showTab(tab);
        await setPanelHeight(`${height}px`);
        // From the first one, wherever the test before it ended, and to the end and back. At an end
        // the key does nothing.
        const last = await browser.execute(() => {
          const options = document.querySelectorAll<HTMLElement>('.ribbon input[type="radio"]');
          options[0]?.focus();
          return options.length - 1;
        });
        expect(last).toBeGreaterThan(0);
        for (let index = 1; index <= last; index += 1) {
          await pressAndExpectOption('ArrowRight', index);
        }
        for (let index = last - 1; index >= 0; index -= 1) {
          await pressAndExpectOption('ArrowLeft', index);
        }
        await setPanelHeight('');
      }
    });
  }

  it('leaves the focus on a page that stops scrolling', async () => {
    const page = await $('main');
    await resizeTo(LONG_PAGE);
    await showTab('Magnification');
    await expect(page).toHaveAttribute('tabindex', '0');
    await browser.execute(() => document.querySelector('main')?.focus());

    await resizeTo(WIDE);
    await expect(page).toHaveAttribute('tabindex', '-1');
    expect(await browser.execute(() => document.activeElement?.tagName)).toBe('MAIN');
  });
});
