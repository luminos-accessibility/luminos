import {
  appSettingsSchema,
  frameTimingSummarySchema,
  settingsStatusSchema,
} from '../types/settings';
import type { AppSettings, FrameTimingSummary, SettingsStatus } from '../types/settings';
import type { MagnificationMode } from '../types/enums';
import { commands } from './bindings';

/**
 * tauri-specta's discriminated `Result` envelope (default error-handling mode).
 *
 * The generated `bindings.ts` inlines this envelope as each command's return
 * type rather than exporting a named `Result`, so it is declared here to keep
 * the unwrap helper typed. It mirrors the runtime shape tauri-specta produces:
 * `{ status: "ok"; data: T } | { status: "error"; error: E }`.
 */
export type Result<T, E> =
  | { readonly status: 'ok'; readonly data: T }
  | { readonly status: 'error'; readonly error: E };

/**
 * Typed IPC command wrappers.
 *
 * This module is the seam between the React app and the engine. Components and
 * the Zustand store depend ONLY on these wrappers — never on `./bindings`
 * directly — so a change in the generated file is absorbed here. Each wrapper:
 *
 *   1. unwraps tauri-specta's discriminated `Result` envelope, rejecting the
 *      Promise on `status: "error"` so callers use plain `try/catch`; and
 *   2. validates settings and timing payloads with their Zod schema at the
 *      boundary, in case the engine and the schemas have drifted apart.
 */

/** Error thrown when a command returns a `status: "error"` envelope. */
export class IpcCommandError extends Error {
  constructor(
    public readonly command: string,
    message: string
  ) {
    super(message);
    this.name = 'IpcCommandError';
  }
}

/** Unwraps a tauri-specta `Result`, throwing `IpcCommandError` on failure. */
const unwrap = <T>(command: string, result: Result<T, string>): T => {
  if (result.status === 'error') {
    throw new IpcCommandError(command, result.error);
  }
  return result.data;
};

/**
 * Fetches the engine's current settings.
 * @returns The validated current {@link AppSettings}.
 * @throws {IpcCommandError} If the engine reports an error.
 */
export const getCurrentSettings = async (): Promise<AppSettings> => {
  const raw = unwrap('get_current_settings', await commands.getCurrentSettings());
  return appSettingsSchema.parse(raw);
};

/**
 * Sets the engine zoom level. The engine clamps to `[1.5, 20]`.
 * @param level - Desired zoom multiplier.
 * @throws {IpcCommandError} If the engine reports an error.
 */
export const setZoomLevel = async (level: number): Promise<void> => {
  unwrap('set_zoom_level', await commands.setZoomLevel(level));
};

/**
 * Sets the active magnification mode.
 * @param mode - The {@link MagnificationMode} to activate.
 * @throws {IpcCommandError} If the engine reports an error.
 */
export const setMagnificationMode = async (mode: MagnificationMode): Promise<void> => {
  unwrap('set_magnification_mode', await commands.setMagnificationMode(mode));
};

/**
 * Toggles magnification on/off.
 * @returns The resulting enabled state.
 * @throws {IpcCommandError} If the engine reports an error.
 */
export const toggleMagnification = async (): Promise<boolean> => {
  return unwrap('toggle_magnification', await commands.toggleMagnification());
};

/**
 * Fetches the latest frame-timing summary (P99, average, ...).
 * @returns The validated {@link FrameTimingSummary}.
 * @throws {IpcCommandError} If the engine reports an error.
 */
export const getFrameTimings = async (): Promise<FrameTimingSummary> => {
  const raw = unwrap('get_frame_timings', await commands.getFrameTimings());
  return frameTimingSummarySchema.parse(raw);
};

/**
 * Fetches what the user has to know about the settings file.
 * @returns The validated {@link SettingsStatus}.
 * @throws {IpcCommandError} If the engine reports an error.
 */
export const getSettingsStatus = async (): Promise<SettingsStatus> => {
  const raw = unwrap('get_settings_status', await commands.getSettingsStatus());
  return settingsStatusSchema.parse(raw);
};

/**
 * Sets whether closing the control panel keeps Luminos running in the tray.
 * @param minimize - `true` for the tray, `false` to quit.
 * @throws {IpcCommandError} If the engine reports an error.
 */
export const setMinimizeToTray = async (minimize: boolean): Promise<void> => {
  unwrap('set_minimize_to_tray', await commands.setMinimizeToTray(minimize));
};

/**
 * Returns every setting to its default, except whether the screen is magnified.
 * @returns The validated new {@link AppSettings}.
 * @throws {IpcCommandError} If the engine reports an error.
 */
export const resetSettings = async (): Promise<AppSettings> => {
  const raw = unwrap('reset_settings', await commands.resetSettings());
  return appSettingsSchema.parse(raw);
};
