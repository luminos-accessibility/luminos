import { useEffect } from 'react';

/**
 * Notes on the root element whether the user last used the keyboard or the pointer, as
 * `data-input`. The styles need it for the focus ring of radio buttons: WebKitGTK forgets
 * that a radio button was reached with the keyboard when an arrow key chose it
 * (docs/known-issues/webkitgtk/focus-ring-lost-in-radio-groups.md).
 */
export const useInputKind = (): void => {
  useEffect(() => {
    const note = (kind: 'keys' | 'pointer') => (): void => {
      document.documentElement.dataset['input'] = kind;
    };
    const onKey = note('keys');
    const onPointer = note('pointer');
    window.addEventListener('keydown', onKey, { capture: true });
    window.addEventListener('pointerdown', onPointer, { capture: true });
    return () => {
      window.removeEventListener('keydown', onKey, { capture: true });
      window.removeEventListener('pointerdown', onPointer, { capture: true });
      delete document.documentElement.dataset['input'];
    };
  }, []);
};
