import { beforeEach, describe, expect, test, vi } from 'vitest';

vi.mock('../ipc/commands');
vi.mock('../ipc/events');

import { useAnnouncementStore } from '../hooks/useAnnouncementStore';
import { useMessageStore } from '../hooks/useMessageStore';
import { useSettingsStore } from '../hooks/useSettingsStore';
import {
  resetSettings,
  setMinimizeToTray,
  setZoomLevel,
  toggleMagnification as sendToggle,
} from '../ipc/commands';
import { generateTestSettings, startTestEngine } from '../test/engine';
import {
  changeClosing,
  changeZoom,
  restoreDefaults,
  stepZoom,
  stepZoomAloud,
  toggleMagnification,
} from './settings';

const shown = () => useSettingsStore.getState().settings;
const messages = () => useMessageStore.getState().messages;
const refusal = new Error('internal detail');

describe('settings actions', () => {
  beforeEach(() => {
    const settings = generateTestSettings({ zoom_level: 3 });
    startTestEngine(settings);
    useSettingsStore.getState().hydrate(settings);
  });

  test('change_zoom_sends_a_level_within_the_limits', async () => {
    await changeZoom(50);
    expect(setZoomLevel).toHaveBeenCalledWith(20);
    expect(shown().magnification.zoom_level).toBe(20);
  });

  test('change_zoom_refused_goes_back_and_says_what_to_do', async () => {
    vi.mocked(setZoomLevel).mockRejectedValue(refusal);
    await changeZoom(7);
    expect(shown().magnification.zoom_level).toBe(3);
    expect(messages()).toMatchObject([
      {
        kind: 'problem',
        title: 'The zoom level could not be changed',
        text: 'It is still 3.0x. Try again. If that does not help, start Luminos again.',
      },
    ]);
  });

  test('step_zoom_at_the_limit_sends_nothing', async () => {
    useSettingsStore.getState().hydrate(generateTestSettings({ zoom_level: 20 }));
    expect(await stepZoom('in')).toBe(false);
    expect(setZoomLevel).not.toHaveBeenCalled();
  });

  test('step_zoom_aloud_says_the_new_level_only_when_it_worked', async () => {
    await stepZoomAloud('in');
    expect(useAnnouncementStore.getState().latest?.text).toBe('Zoom 4.5x');
    vi.mocked(setZoomLevel).mockRejectedValue(refusal);
    await stepZoomAloud('in');
    expect(useAnnouncementStore.getState().latest?.text).toBe('Zoom 4.5x');
  });

  test('toggle_magnification_shows_what_the_engine_answers', async () => {
    await toggleMagnification();
    expect(shown().magnification.enabled).toBe(true);
  });

  test('toggle_magnification_refused_goes_back', async () => {
    vi.mocked(sendToggle).mockRejectedValue(refusal);
    await toggleMagnification();
    expect(shown().magnification.enabled).toBe(false);
    expect(messages()[0]).toMatchObject({
      title: 'Magnification could not be turned on',
      text: expect.stringContaining('It is still off.'),
    });
  });

  test('change_closing_refused_goes_back', async () => {
    vi.mocked(setMinimizeToTray).mockRejectedValue(refusal);
    await changeClosing(true);
    expect(shown().minimize_to_tray).toBe(false);
    expect(messages()[0]?.text).toContain('Closing this window still quits Luminos.');
  });

  test('restore_defaults_takes_over_the_new_settings_and_says_so', async () => {
    const { magnification } = generateTestSettings({ enabled: true });
    vi.mocked(resetSettings).mockResolvedValue({ ...shown(), magnification });
    await restoreDefaults();
    expect(shown().magnification).toEqual(magnification);
    expect(messages()).toMatchObject([
      { kind: 'information', title: 'All settings are back to their defaults' },
    ]);
  });

  test('restore_defaults_refused_changes_nothing', async () => {
    vi.mocked(resetSettings).mockRejectedValue(refusal);
    await restoreDefaults();
    expect(shown().magnification.zoom_level).toBe(3);
    expect(messages()[0]?.title).toBe('The settings could not be put back');
  });

  test('messages_never_contain_the_error_of_the_engine', async () => {
    for (const command of [setZoomLevel, setMinimizeToTray, sendToggle, resetSettings]) {
      vi.mocked(command as () => Promise<unknown>).mockRejectedValue(refusal);
    }
    await Promise.all([
      changeZoom(7),
      changeClosing(true),
      toggleMagnification(),
      restoreDefaults(),
    ]);
    expect(messages()).toHaveLength(4);
    expect(JSON.stringify(messages())).not.toContain(refusal.message);
  });
});
