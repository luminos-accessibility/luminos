import { useEffect } from 'react';

/**
 * Scrolls to the whole of a radio button that an arrow key moves the focus to. WebKitGTK leaves
 * one where it is as soon as a line of it can be seen
 * (docs/known-issues/webkitgtk/arrow-key-leaves-option-half-hidden.md).
 *
 * For keys only (`useInputKind`): under the pointer, the button would move away between the press
 * and the release, and the click would be lost.
 */
export const useOptionInView = (): void => {
  useEffect(() => {
    const showOption = ({ target }: FocusEvent): void => {
      const isOption = target instanceof HTMLInputElement && target.type === 'radio';
      if (isOption && document.documentElement.dataset['input'] === 'keys') {
        target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    };
    document.addEventListener('focusin', showOption);
    return () => document.removeEventListener('focusin', showOption);
  }, []);
};
