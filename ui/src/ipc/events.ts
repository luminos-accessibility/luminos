import type { UnlistenFn } from '@tauri-apps/api/event';

import type { MagnificationMode } from '../types/enums';
import { settingsStatusSchema } from '../types/settings';
import type { SettingsStatus } from '../types/settings';
import { events } from './bindings';

/**
 * Typed IPC event wrappers (engine → panel).
 *
 * These subscribe to the `tauri-specta`-generated events emitted when the
 * engine's state changes, for example because a global hotkey adjusted the zoom
 * while the user was not touching the panel. The engine does not track
 * who made a change, so a value the panel has just set comes back as an event
 * too; handlers must tolerate that echo. Each returns the `UnlistenFn` so the
 * subscriber can clean up on unmount. Like `./commands`, this module is the
 * seam: callers never touch `./bindings` directly.
 */

/**
 * Subscribes to engine-originated zoom changes.
 * @param callback - Invoked with the new zoom level.
 * @returns A promise resolving to the unsubscribe function.
 */
export const onZoomChanged = (callback: (level: number) => void): Promise<UnlistenFn> =>
  events.zoomChanged.listen((event) => {
    callback(event.payload);
  });

/**
 * Subscribes to engine-originated magnification-mode changes.
 * @param callback - Invoked with the new {@link MagnificationMode}.
 * @returns A promise resolving to the unsubscribe function.
 */
export const onModeChanged = (callback: (mode: MagnificationMode) => void): Promise<UnlistenFn> =>
  events.modeChanged.listen((event) => {
    callback(event.payload);
  });

/**
 * Subscribes to magnification being turned on or off.
 * @param callback - Invoked with whether the screen is magnified.
 * @returns A promise resolving to the unsubscribe function.
 */
export const onEnabledChanged = (callback: (enabled: boolean) => void): Promise<UnlistenFn> =>
  events.enabledChanged.listen((event) => {
    callback(event.payload);
  });

/**
 * Subscribes to changes of whether the settings can be saved.
 * @param callback - Invoked with the new {@link SettingsStatus}.
 * @returns A promise resolving to the unsubscribe function.
 */
export const onSettingsStatusChanged = (
  callback: (status: SettingsStatus) => void
): Promise<UnlistenFn> =>
  events.settingsStatusChanged.listen((event) => {
    callback(settingsStatusSchema.parse(event.payload));
  });
