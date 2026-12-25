import { describe, expect, test } from 'vitest';

import { DEFAULT_SETTINGS } from '../constants/defaults';
import { generateTestSettings } from '../test/engine';
import { useSettingsStore } from './useSettingsStore';

const store = () => useSettingsStore.getState();
const shownZoom = (): number => store().settings.magnification.zoom_level;

describe('useSettingsStore', () => {
  test('settings_store_hydrate_takes_over_the_settings', () => {
    expect(store().isHydrating).toBe(true);
    store().hydrate(generateTestSettings({ zoom_level: 6 }));
    expect(store().isHydrating).toBe(false);
    expect(shownZoom()).toBe(6);
    expect(store().engineZoom).toBe(6);
  });

  test('settings_store_zoom_change_shows_at_once', () => {
    store().beginZoomChange(5);
    expect(shownZoom()).toBe(5);
    store().endZoomChange(5);
    expect(shownZoom()).toBe(5);
  });

  test('settings_store_refused_zoom_change_goes_back', () => {
    store().hydrate(generateTestSettings({ zoom_level: 3 }));
    store().beginZoomChange(5);
    store().endZoomChange(null);
    expect(shownZoom()).toBe(3);
  });

  test('settings_store_late_zoom_does_not_pull_the_value_back_while_changes_follow', () => {
    store().beginZoomChange(5);
    store().beginZoomChange(5.5);
    store().endZoomChange(5);
    store().reportZoom(5);
    expect(shownZoom()).toBe(5.5);
    store().endZoomChange(5.5);
    expect(shownZoom()).toBe(5.5);
  });

  test('settings_store_held_slider_ignores_the_engine_until_released', () => {
    store().holdZoom();
    store().beginZoomChange(5);
    store().endZoomChange(5);
    store().reportZoom(7);
    expect(shownZoom()).toBe(5);
    store().releaseZoom();
    expect(shownZoom()).toBe(7);
  });

  test('settings_store_reported_zoom_shows_when_nothing_is_changing', () => {
    store().reportZoom(11);
    expect(shownZoom()).toBe(11);
  });

  test('settings_store_setters_change_only_their_setting', () => {
    store().setMode('Lens');
    store().setEnabled(true);
    store().setMinimizeToTray(true);
    expect(store().settings).toEqual({
      ...generateTestSettings({ mode: 'Lens', enabled: true }),
      minimize_to_tray: true,
    });
    expect(DEFAULT_SETTINGS.magnification.enabled).toBe(false);
  });
});
