/**
 * Looks for faults in the layout of the control panel. The unit tests cannot: jsdom lays
 * nothing out.
 */

/**
 * Finds what is wrong with the layout as it is now, in words. Runs inside the webview, so it
 * must not use anything from outside its own body.
 *
 * It gives the focus to every control in turn, because one that ends up under the ribbon or
 * outside the window is lost to somebody who uses the keyboard (A11Y-01.2).
 */
export async function findLayoutProblems(): Promise<string[]> {
  /** WCAG 2.5.5, and the design: no target is smaller. */
  const SMALLEST_TARGET = 44;
  /** Edges lie between two pixels when the page is zoomed. */
  const TOLERANCE = 1;
  /** The outline of what has the focus reaches this far beyond it. */
  const FOCUS_RING = 5;

  const all = (selector: string): HTMLElement[] => [
    ...document.querySelectorAll<HTMLElement>(selector),
  ];
  const one = (selector: string): HTMLElement => {
    const [element] = all(selector);
    if (element === undefined) {
      throw new Error(`the panel has no '${selector}'`);
    }
    return element;
  };
  const describe = (element: HTMLElement): string =>
    `'${element.getAttribute('aria-label') ?? (element.textContent?.trim() || element.className)}'`;

  const panel = one('.panel');
  const page = one('.page');
  const isPageLong = page.scrollHeight > page.clientHeight + TOLERANCE;

  const findScrolling = (): string[] => {
    const sideways = [panel, page]
      .filter((scroller) => scroller.scrollWidth > scroller.clientWidth + TOLERANCE)
      .map((scroller) => `${scroller.className} scrolls sideways`);
    const isTabStop = page.tabIndex === 0;
    return isPageLong === isTabStop
      ? sideways
      : [...sideways, `the page is ${isTabStop ? 'a' : 'no'} stop of the Tab key`];
  };

  /** Tab row, ribbon and page follow each other without a gap. */
  const findGaps = (): string[] => {
    const parts = ['.tab-row', '.ribbon', '.page'];
    const edges = parts.map((part) => one(part).getBoundingClientRect());
    return parts
      .filter((_, index) => {
        const above = edges[index - 1]?.bottom;
        const top = edges[index]?.top;
        return above !== undefined && top !== undefined && Math.abs(top - above) > TOLERANCE;
      })
      .map((part) => `${part} does not start where the part above it ends`);
  };

  /** The last group of each row ends where the ribbon ends. */
  const findShortRows = (): string[] => {
    const ribbonEnd = one('.ribbon-groups').getBoundingClientRect().right;
    const groups = all('.ribbon-group');
    const tops = groups.map((group) => group.getBoundingClientRect().top);
    return groups
      .filter((_, index) => {
        const next = tops[index + 1];
        return next === undefined || next > (tops[index] ?? 0) + TOLERANCE;
      })
      .filter((group) => Math.abs(ribbonEnd - group.getBoundingClientRect().right) > TOLERANCE)
      .map((group) => `the group ${describe(group)} leaves room at the end of its row`);
  };

  const findUnevenSteps = (): string[] => {
    const rows = new Set(
      all('.zoom-step').map((step) => Math.round(step.getBoundingClientRect().top))
    );
    return rows.size === 0 || rows.size === 2 ? [] : ['the zoom steps do not stand in two rows'];
  };

  const findBadTargets = (): string[] =>
    all('button, .tool, .zoom-step, input[type="range"]')
      .map((target) => ({ target, box: target.getBoundingClientRect() }))
      .filter(({ box }) => box.width > 0) // The others are folded away.
      .flatMap(({ target, box }) => {
        const isSmall = Math.min(box.width, box.height) < SMALLEST_TARGET - TOLERANCE;
        const isOutside = box.left < -TOLERANCE || box.right > window.innerWidth + TOLERANCE;
        return [
          ...(isSmall ? [`${describe(target)} is only ${box.width} x ${box.height}`] : []),
          ...(isOutside ? [`${describe(target)} sticks out of the window`] : []),
        ];
      });

  /** Gives a control the focus and says whether all of it can be seen then, with its outline. */
  const isSeenWithFocus = async (control: HTMLElement, drawn: HTMLElement): Promise<boolean> => {
    const scroller = page.contains(control) && isPageLong ? page : panel;
    const isSeen = (): boolean => {
      const view = scroller.getBoundingClientRect();
      const { top, bottom } = drawn.getBoundingClientRect();
      return (
        top - FOCUS_RING >= view.top - TOLERANCE && bottom + FOCUS_RING <= view.bottom + TOLERANCE
      );
    };
    control.focus();
    // WebKit scrolls to it a moment later.
    for (let tries = 0; tries < 20 && !isSeen(); tries += 1) {
      await new Promise((done) => setTimeout(done, 25));
    }
    return isSeen();
  };

  const findHiddenFocus = async (): Promise<string[]> => {
    const problems: string[] = [];
    for (const control of all('.panel button, .panel input')) {
      const drawn = control.closest('label') ?? control;
      const isThere = drawn.getBoundingClientRect().height > 0;
      if (isThere && !(await isSeenWithFocus(control, drawn))) {
        problems.push(`${describe(drawn)} has the focus but is not fully visible`);
      }
    }
    return problems;
  };

  const before = document.activeElement;
  const problems = [
    ...findScrolling(),
    ...findGaps(),
    ...findShortRows(),
    ...findUnevenSteps(),
    ...findBadTargets(),
    ...(await findHiddenFocus()),
  ];
  if (before instanceof HTMLElement) {
    before.focus();
  }
  return problems;
}

/** The radio button of the ribbon that has the focus. */
export interface FocusedOption {
  /** Its place among them, or -1 when none has the focus. */
  readonly index: number;
  /** Whether all of it can be seen, with its outline, in a window that scrolls as a whole. */
  readonly isSeen: boolean;
}

/**
 * For after an arrow key, because that scrolls in another way than `focus()` does. Runs inside the
 * webview, like the function above.
 */
export function readFocusedOption(): FocusedOption {
  const FOCUS_RING = 5;
  const TOLERANCE = 1;

  const options = [...document.querySelectorAll('.ribbon input[type="radio"]')];
  const index = options.findIndex((option) => option === document.activeElement);
  const drawn = options[index]?.closest('label');
  const view = document.querySelector('.panel')?.getBoundingClientRect();
  if (drawn === null || drawn === undefined || view === undefined) {
    return { index: -1, isSeen: false };
  }
  const { top, bottom } = drawn.getBoundingClientRect();
  const isSeen =
    top - FOCUS_RING >= view.top - TOLERANCE && bottom + FOCUS_RING <= view.bottom + TOLERANCE;
  return { index, isSeen };
}
