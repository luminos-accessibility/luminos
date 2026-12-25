import { useEffect, useState } from 'react';
import type { JSX } from 'react';

import { useAnnouncementStore } from '../hooks/useAnnouncementStore';
import type { Announcement } from '../hooks/useAnnouncementStore';

/** How long nothing else may follow before something is said. */
const QUIET_MS = 300;

/**
 * Has the screen reader say what changed away from the focus, such as a zoom by shortcut.
 * When several changes follow quickly, only the last is said.
 *
 * The live region is always there and only its content changes, or a screen reader may
 * miss the first text. The key makes a repeated text a new element: without a change on
 * the page it would not be said again.
 */
export const Announcer = (): JSX.Element => {
  const latest = useAnnouncementStore((state) => state.latest);
  const [spoken, setSpoken] = useState<Announcement | null>(null);

  useEffect(() => {
    if (latest === null) {
      return;
    }
    const timer = window.setTimeout(() => setSpoken(latest), QUIET_MS);
    return () => window.clearTimeout(timer);
  }, [latest]);

  return (
    <div className="visually-hidden" aria-live="polite">
      {spoken !== null && <p key={spoken.id}>{spoken.text}</p>}
    </div>
  );
};
