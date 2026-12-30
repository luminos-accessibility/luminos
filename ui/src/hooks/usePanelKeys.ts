import { useEffect } from 'react';

import {
  focusTab,
  hasFocusWithin,
  MESSAGES_ID,
  PAGE_HEADING_ID,
  PAGE_ID,
  RIBBON_ID,
  TAB_ROW_ID,
  tabElementId,
} from '../lib/focus';
import { useNavigationStore } from './useNavigationStore';

/** A part of the panel that F6 stops at, and what gets the focus there. */
interface Region {
  readonly id: string;
  readonly target: () => HTMLElement | null;
}

/** Of radio buttons it takes the chosen one, as the Tab key does. */
const firstControl = (id: string): HTMLElement | null =>
  document
    .getElementById(id)
    ?.querySelector<HTMLElement>('button, input:checked, input:not([type="radio"])') ?? null;

/**
 * In the order of F6. A region without a target, such as a folded ribbon, is left out. The
 * messages are inside the page, so they come before it.
 */
const REGIONS: readonly Region[] = [
  {
    id: TAB_ROW_ID,
    target: () => document.getElementById(tabElementId(useNavigationStore.getState().activeTab)),
  },
  {
    id: RIBBON_ID,
    target: () => (useNavigationStore.getState().isRibbonOpen ? firstControl(RIBBON_ID) : null),
  },
  { id: MESSAGES_ID, target: () => firstControl(MESSAGES_ID) },
  { id: PAGE_ID, target: () => document.getElementById(PAGE_HEADING_ID) },
];

const focusRegion = (by: 1 | -1): void => {
  const regions = REGIONS.filter((region) => region.target() !== null);
  const current = regions.findIndex((region) => hasFocusWithin(region.id));
  // From outside every region, forward leads to the first and backward to the last.
  const next = current === -1 && by === -1 ? -1 : (current + by) % regions.length;
  regions.at(next)?.target()?.focus();
};

const showTab = (by: 1 | -1): void => {
  const wasInTabRow = hasFocusWithin(TAB_ROW_ID);
  useNavigationStore.getState().moveTab(by);
  if (wasInTabRow) {
    focusTab(useNavigationStore.getState().activeTab);
  }
};

/** What a key does anywhere in the window, if it does anything. */
const actionFor = (event: KeyboardEvent): (() => void) | undefined => {
  if (event.altKey || event.metaKey) {
    return undefined;
  }
  if (event.key === 'F6' && !event.ctrlKey) {
    return () => focusRegion(event.shiftKey ? -1 : 1);
  }
  if (!event.ctrlKey || event.shiftKey) {
    return undefined;
  }
  switch (event.key) {
    case 'PageUp':
      return () => showTab(-1);
    case 'PageDown':
      return () => showTab(1);
    default:
      return undefined;
  }
};

/**
 * The keys that work everywhere inside the window (A11Y-01.2): F6 to the next part,
 * Ctrl+Page Up and Page Down between the tabs. They are not global shortcuts.
 */
export const usePanelKeys = (): void => {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      const action = actionFor(event);
      if (action === undefined) {
        return;
      }
      event.preventDefault();
      // Before the slider and other controls, which know Page Up and Page Down too.
      event.stopPropagation();
      action();
    };
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, []);
};
