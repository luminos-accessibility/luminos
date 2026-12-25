import { useEffect, useState } from 'react';
import type { JSX } from 'react';

import { getFrameTimings } from '../../ipc/commands';
import type { FrameTimingSummary } from '../../types/settings';

/** Poll interval (ms) for refreshing the frame-timing readout. */
const POLL_INTERVAL_MS = 1000;

/**
 * Development-only frame-timing readout.
 *
 * Renders only when Vite serves the panel in development
 * (`import.meta.env.DEV`). A built `ui/dist` never shows it, not even inside a
 * debug build of the app, although the engine command behind it exists in every
 * build. It polls `getFrameTimings` and shows the P99 (and average) frame time
 * so a developer can watch the 60fps budget; it polls because the engine sends
 * no event for timings.
 */
export const FrameTimingDisplay = (): JSX.Element | null => {
  // Read once so render and effect agree on the same value within a test run.
  const isDev = import.meta.env.DEV;
  const [summary, setSummary] = useState<FrameTimingSummary | null>(null);

  useEffect(() => {
    if (!isDev) {
      return;
    }

    let isActive = true;
    const refresh = async (): Promise<void> => {
      try {
        const next = await getFrameTimings();
        if (isActive) {
          setSummary(next);
        }
      } catch {
        // Timings are diagnostic only; swallow errors to avoid noisy messages.
      }
    };

    void refresh();
    const handle = window.setInterval(() => void refresh(), POLL_INTERVAL_MS);
    return () => {
      isActive = false;
      window.clearInterval(handle);
    };
  }, [isDev]);

  // Built UI: render nothing.
  if (!isDev) {
    return null;
  }

  return (
    <section aria-label="Frame timing diagnostics" className="page-section">
      <h2>Frame timing</h2>
      {summary === null ? (
        <p role="status">Collecting frame timings…</p>
      ) : (
        <dl>
          <dt>P99</dt>
          <dd>{summary.p99Ms.toFixed(1)} ms</dd>
          <dt>Average</dt>
          <dd>{summary.averageMs.toFixed(1)} ms</dd>
          <dt>Target</dt>
          <dd>{summary.targetFps} fps</dd>
        </dl>
      )}
    </section>
  );
};
