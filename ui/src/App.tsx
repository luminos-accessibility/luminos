import { useEffect } from 'react';
import type { JSX } from 'react';

import { takeOverEnabled, takeOverZoom } from './actions/settings';
import { Panel } from './components/Panel';
import { DEFAULT_SETTINGS } from './constants/defaults';
import { useMessageStore } from './hooks/useMessageStore';
import { useSettingsStatus } from './hooks/useSettingsStatus';
import { useSettingsStore } from './hooks/useSettingsStore';
import { getCurrentSettings } from './ipc/commands';
import { onEnabledChanged, onModeChanged, onZoomChanged } from './ipc/events';
import type { AppSettings } from './types/settings';

/**
 * Application root: listens to the engine, loads the settings, and shows the panel. When
 * the settings cannot be loaded, the panel shows the defaults and says so.
 */
export const App = (): JSX.Element => {
  useSettingsStatus();

  useEffect(() => {
    let isActive = true;
    let hasNews = false;
    const { hydrate, setMode } = useSettingsStore.getState();

    /** Passes a reported value on, and notes that settings asked for before are older. */
    const hearing =
      <T,>(takeOver: (value: T) => void) =>
      (value: T): void => {
        hasNews = true;
        takeOver(value);
      };
    const listening = Promise.allSettled([
      onZoomChanged(hearing(takeOverZoom)),
      onEnabledChanged(hearing(takeOverEnabled)),
      onModeChanged(hearing(setMode)),
    ]);

    const load = async (): Promise<void> => {
      // First listen, then ask: a change in between would be lost the other way round.
      await listening;
      try {
        let settings: AppSettings;
        do {
          hasNews = false;
          settings = await getCurrentSettings();
        } while (hasNews && isActive);
        if (isActive) {
          hydrate(settings);
        }
      } catch {
        if (isActive) {
          hydrate(DEFAULT_SETTINGS);
          useMessageStore
            .getState()
            .show(
              'problem',
              'Luminos could not load your settings',
              'It shows the defaults. Start Luminos again to get your settings back.'
            );
        }
      }
    };
    void load();

    return () => {
      isActive = false;
      void listening.then((results) => {
        for (const result of results) {
          if (result.status === 'fulfilled') {
            result.value();
          }
        }
      });
    };
  }, []);

  return <Panel />;
};
