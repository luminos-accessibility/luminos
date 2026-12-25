import type { JSX } from 'react';

import { toggleMagnification } from '../actions/settings';
import { useSettingsStore } from '../hooks/useSettingsStore';

/** Turns magnification on and off. In the tab row, so that every tab has it (US-4.1). */
export const MainSwitch = (): JSX.Element => {
  const isEnabled = useSettingsStore((state) => state.settings.magnification.enabled);

  return (
    <button
      type="button"
      role="switch"
      className="switch"
      aria-label="Magnification"
      aria-checked={isEnabled}
      onClick={() => void toggleMagnification()}
    >
      <span className="switch-word">{isEnabled ? 'On' : 'Off'}</span>
      <span className="switch-rail">
        <span className="switch-knob" />
      </span>
    </button>
  );
};
