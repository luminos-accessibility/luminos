import { useId } from 'react';
import type { JSX } from 'react';

import { DEFAULT_ZOOM } from '../../ipc/constants';
import { formatZoomStep } from '../../lib/zoom';

/**
 * The shortcuts that are built into the engine (`luminos-core/src/hotkeys.rs`). Until the
 * user can change them (US-7.2), the engine does not read `keybindings` either.
 */
const SHORTCUTS = [
  { action: 'On and off', keys: ['Ctrl', 'Alt', '8'] },
  { action: 'Zoom in', keys: ['Ctrl', 'Alt', '='] },
  { action: `Back to ${formatZoomStep(DEFAULT_ZOOM)}`, keys: ['Ctrl', 'Alt', '0'] },
  { action: 'Zoom out', keys: ['Ctrl', 'Alt', '−'] },
] as const;

/** The keys that work in every application, to read, not to change. */
export const ShortcutList = (): JSX.Element => {
  const headingId = useId();

  return (
    <section className="page-section" aria-labelledby={headingId}>
      <h2 id={headingId}>Shortcuts that work anywhere</h2>
      <dl className="shortcuts">
        {SHORTCUTS.map(({ action, keys }) => (
          <div key={action}>
            <dt>{action}</dt>
            <dd>
              {keys.map((key) => (
                <kbd key={key}>{key}</kbd>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
};
