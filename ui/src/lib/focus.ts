import type { TabId } from '../hooks/useNavigationStore';

/** Ids of the parts of the panel between which the focus moves. */
export const TAB_ROW_ID = 'tab-row';
export const TAB_PANEL_ID = 'tab-panel';
export const RIBBON_ID = 'ribbon';
export const MESSAGES_ID = 'messages';
export const PAGE_CONTENT_ID = 'page-content';
export const PAGE_HEADING_ID = 'page-heading';
export const CANCEL_DEFAULTS_ID = 'cancel-defaults';

export const tabElementId = (tab: TabId): string => `tab-${tab}`;

export const focusTab = (tab: TabId): void => {
  document.getElementById(tabElementId(tab))?.focus();
};

/**
 * Moves the focus to the heading of the page. The place to go when the focused control is
 * about to disappear: with the focus nowhere, a screen reader starts again at the top.
 */
export const focusPageHeading = (): void => {
  document.getElementById(PAGE_HEADING_ID)?.focus();
};

/** Whether the focus is inside the part of the panel with this id. */
export const hasFocusWithin = (id: string): boolean =>
  document.getElementById(id)?.contains(document.activeElement) ?? false;
