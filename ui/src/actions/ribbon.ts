import { useNavigationStore } from '../hooks/useNavigationStore';
import { focusPageHeading, hasFocusWithin, RIBBON_ID } from '../lib/focus';

/** Folds or unfolds the ribbon without losing the focus in it. */
export const toggleRibbon = (): void => {
  if (hasFocusWithin(RIBBON_ID)) {
    focusPageHeading();
  }
  useNavigationStore.getState().toggleRibbon();
};
