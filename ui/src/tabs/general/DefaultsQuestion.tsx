import { useEffect, useId, useRef } from 'react';
import type { JSX, KeyboardEvent } from 'react';

import { restoreDefaults } from '../../actions/settings';
import { useNavigationStore } from '../../hooks/useNavigationStore';
import { CANCEL_DEFAULTS_ID, focusPageHeading } from '../../lib/focus';

/**
 * Asks before all settings return to their defaults. It is part of the page, not a window
 * of its own. The focus starts on "Cancel", so that one key too many changes nothing.
 */
export const DefaultsQuestion = (): JSX.Element => {
  const questionId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const setAskingForDefaults = useNavigationStore((state) => state.setAskingForDefaults);

  useEffect(() => cancelRef.current?.focus(), []);

  const close = (): void => {
    focusPageHeading();
    setAskingForDefaults(false);
  };

  const handleRestore = (): void => {
    close();
    void restoreDefaults();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>): void => {
    if (event.key === 'Escape') {
      close();
    }
  };

  return (
    <div className="question" role="group" aria-labelledby={questionId}>
      <p id={questionId}>Put all settings back to their defaults? Magnification stays as it is.</p>
      <div className="question-answers">
        <button type="button" className="button" onClick={handleRestore} onKeyDown={handleKeyDown}>
          Restore
        </button>
        <button
          type="button"
          className="button"
          id={CANCEL_DEFAULTS_ID}
          ref={cancelRef}
          onClick={close}
          onKeyDown={handleKeyDown}
        >
          Cancel
        </button>
      </div>
    </div>
  );
};
