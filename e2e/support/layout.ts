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

  const problems: string[] = [];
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

  for (const scroller of [panel, page]) {
    if (scroller.scrollWidth > scroller.clientWidth + TOLERANCE) {
      problems.push(`${scroller.className} scrolls sideways`);
    }
  }

  const isLong = page.scrollHeight > page.clientHeight + TOLERANCE;
  if (isLong !== (page.tabIndex === 0)) {
    problems.push(`the page is ${isLong ? 'no' : 'a'} stop of the Tab key`);
  }

  const parts = [one('.tab-row'), one('.ribbon'), page].map((part) => part.getBoundingClientRect());
  parts.forEach((part, index) => {
    const above = parts[index - 1];
    if (above !== undefined && Math.abs(part.top - above.bottom) > TOLERANCE) {
      problems.push(`part ${index} does not start where the one above it ends`);
    }
  });

  // The last group of each row ends where the ribbon ends.
  const ribbonEnd = one('.ribbon-groups').getBoundingClientRect().right;
  const groups = all('.ribbon-group');
  groups.forEach((group, index) => {
    const own = group.getBoundingClientRect();
    const next = groups[index + 1]?.getBoundingClientRect();
    const isLastInRow = next === undefined || next.top > own.top + TOLERANCE;
    if (isLastInRow && Math.abs(ribbonEnd - own.right) > TOLERANCE) {
      problems.push(`the group ${describe(group)} leaves room at the end of its row`);
    }
  });

  const steps = all('.zoom-step').map((step) => step.getBoundingClientRect().top);
  if (steps.length > 0 && new Set(steps.map(Math.round)).size !== 2) {
    problems.push('the zoom steps do not stand in two rows');
  }

  for (const target of all('button, .tool, .zoom-step, input[type="range"]')) {
    const { width, height, left, right } = target.getBoundingClientRect();
    if (width === 0) {
      continue; // Folded away.
    }
    if (Math.min(width, height) < SMALLEST_TARGET - TOLERANCE) {
      problems.push(`${describe(target)} is only ${width} x ${height}`);
    }
    if (left < -TOLERANCE || right > window.innerWidth + TOLERANCE) {
      problems.push(`${describe(target)} sticks out of the window`);
    }
  }

  const before = document.activeElement;
  for (const control of all('.panel button, .panel input')) {
    const drawn = control.closest('label') ?? control;
    const isVisible = (): boolean => {
      const scroller =
        page.contains(control) && page.scrollHeight > page.clientHeight ? page : panel;
      const view = scroller.getBoundingClientRect();
      const { top, bottom } = drawn.getBoundingClientRect();
      return top >= view.top - TOLERANCE && bottom <= view.bottom + TOLERANCE;
    };
    if (drawn.getBoundingClientRect().height === 0) {
      continue; // Folded away.
    }
    control.focus();
    // WebKit scrolls to it a moment later.
    for (let tries = 0; tries < 20 && !isVisible(); tries += 1) {
      await new Promise((done) => setTimeout(done, 25));
    }
    if (!isVisible()) {
      problems.push(`${describe(drawn)} has the focus but is not fully visible`);
    }
  }
  if (before instanceof HTMLElement) {
    before.focus();
  }

  return problems;
}
