import { act, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

vi.mock('./ipc/commands');
vi.mock('./ipc/events');

import { App } from './App';
import { useAnnouncementStore } from './hooks/useAnnouncementStore';
import { useSettingsStore } from './hooks/useSettingsStore';
import { getCurrentSettings } from './ipc/commands';
import { onEnabledChanged, onModeChanged, onZoomChanged } from './ipc/events';
import { generateTestSettings, startTestEngine } from './test/engine';
import type { AppSettings } from './types/settings';

const shown = () => useSettingsStore.getState().settings.magnification;
const announced = (): string | undefined => useAnnouncementStore.getState().latest?.text;

/** Sends an event as the engine would, through the callback the App has registered. */
const report = <T,>(subscribe: (callback: (value: T) => void) => unknown, value: T): void => {
  const callback = vi.mocked(subscribe).mock.lastCall?.[0];
  if (callback === undefined) {
    throw new Error('the App has not subscribed');
  }
  act(() => callback(value));
};

const renderApp = async (): Promise<ReturnType<typeof render>> => {
  const result = render(<App />);
  await screen.findByRole('slider');
  return result;
};

describe('App', () => {
  beforeEach(() => startTestEngine(generateTestSettings({ zoom_level: 8, enabled: true })));

  test('app_shows_the_settings_of_the_engine', async () => {
    await renderApp();
    expect(screen.getByRole('slider')).toHaveValue('8');
    expect(screen.getByRole('switch', { name: 'Magnification' })).toBeChecked();
  });

  test('app_without_settings_shows_the_defaults_and_says_so', async () => {
    vi.mocked(getCurrentSettings).mockRejectedValue(new Error('internal detail'));
    await renderApp();
    expect(screen.getByRole('slider')).toHaveValue('2');
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Luminos could not load your settings');
    expect(alert).toHaveTextContent('Start Luminos again');
    expect(alert).not.toHaveTextContent('internal detail');
  });

  test('app_asks_again_when_something_changed_while_it_was_loading', async () => {
    let answer: (settings: AppSettings) => void = () => {};
    vi.mocked(getCurrentSettings).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        })
    );
    vi.mocked(getCurrentSettings).mockResolvedValue(generateTestSettings({ enabled: false }));
    render(<App />);
    await waitFor(() => expect(getCurrentSettings).toHaveBeenCalledTimes(1));
    report(onEnabledChanged, false);
    await act(async () => answer(generateTestSettings({ enabled: true })));
    expect(await screen.findByRole('switch', { name: 'Magnification' })).not.toBeChecked();
  });

  test('app_zoom_by_shortcut_is_shown_and_announced', async () => {
    await renderApp();
    report(onZoomChanged, 10);
    expect(screen.getByRole('slider')).toHaveValue('10');
    expect(announced()).toBe('Zoom 10.0x');
  });

  test('app_toggle_by_shortcut_is_shown_and_announced', async () => {
    await renderApp();
    report(onEnabledChanged, false);
    expect(screen.getByRole('switch', { name: 'Magnification' })).not.toBeChecked();
    expect(announced()).toBe('Magnification off');
  });

  test('app_echo_of_its_own_change_is_not_announced', async () => {
    await renderApp();
    report(onZoomChanged, 8);
    report(onEnabledChanged, true);
    expect(announced()).toBeUndefined();
  });

  test('app_mode_event_reaches_the_store', async () => {
    await renderApp();
    report(onModeChanged, 'Docked');
    expect(shown().mode).toBe('Docked');
  });

  test('app_stops_listening_on_unmount', async () => {
    const unlisten = vi.fn();
    vi.mocked(onZoomChanged).mockResolvedValue(unlisten);
    vi.mocked(onModeChanged).mockResolvedValue(unlisten);
    vi.mocked(onEnabledChanged).mockResolvedValue(unlisten);
    const { unmount } = await renderApp();
    unmount();
    await act(async () => {});
    expect(unlisten).toHaveBeenCalledTimes(3);
  });
});
