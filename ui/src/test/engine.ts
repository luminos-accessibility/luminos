import { vi } from 'vitest';

import { DEFAULT_SETTINGS } from '../constants/defaults';
import * as commands from '../ipc/commands';
import * as events from '../ipc/events';
import type { AppSettings, MagnificationSettings } from '../types/settings';

/** Settings that differ from the defaults only in how the screen is magnified. */
export const generateTestSettings = (change: Partial<MagnificationSettings>): AppSettings => ({
  ...DEFAULT_SETTINGS,
  magnification: { ...DEFAULT_SETTINGS.magnification, ...change },
});

/**
 * Has the mocked engine accept everything, report nothing, and start with these settings.
 * The test file mocks `ipc/commands` and `ipc/events` itself, as `vi.mock` has to be there.
 */
export const startTestEngine = (settings: AppSettings = DEFAULT_SETTINGS): void => {
  vi.mocked(commands.getCurrentSettings).mockResolvedValue(settings);
  vi.mocked(commands.getSettingsStatus).mockResolvedValue({
    path: null,
    load_problem: null,
    backup_path: null,
    is_save_failing: false,
  });
  vi.mocked(commands.getFrameTimings).mockResolvedValue({
    averageMs: 8,
    p99Ms: 14,
    minMs: 6,
    maxMs: 19,
    targetFps: 60,
  });
  vi.mocked(commands.setZoomLevel).mockResolvedValue(undefined);
  vi.mocked(commands.setMinimizeToTray).mockResolvedValue(undefined);
  vi.mocked(commands.toggleMagnification).mockResolvedValue(!settings.magnification.enabled);
  vi.mocked(commands.resetSettings).mockResolvedValue(DEFAULT_SETTINGS);
  vi.mocked(events.onZoomChanged).mockResolvedValue(() => {});
  vi.mocked(events.onModeChanged).mockResolvedValue(() => {});
  vi.mocked(events.onEnabledChanged).mockResolvedValue(() => {});
  vi.mocked(events.onSettingsStatusChanged).mockResolvedValue(() => {});
};
