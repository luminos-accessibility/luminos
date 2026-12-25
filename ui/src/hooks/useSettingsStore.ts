import { create } from 'zustand';

import { DEFAULT_SETTINGS } from '../constants/defaults';
import type { MagnificationMode } from '../types/enums';
import type { AppSettings, MagnificationSettings } from '../types/settings';

/**
 * The settings as the panel shows them, a mirror of the engine's `AppSettings`.
 *
 * A control changes at once and the engine follows (`actions/settings.ts`); when the
 * engine refuses, the old value comes back. Changes made elsewhere, such as by a
 * shortcut, arrive as events (`App`).
 *
 * The zoom needs more care, because a slider sends many values in a row and the engine
 * reports each of them back. While the user holds the slider, or a change is on its way,
 * reported values are only noted: a late one would pull the handle back.
 */
export interface SettingsState {
  readonly settings: AppSettings;
  /** True until the first `hydrate`. */
  readonly isHydrating: boolean;
  /** The zoom level that the engine last accepted or reported. */
  readonly engineZoom: number;
  readonly isZoomHeld: boolean;
  readonly zoomChangesInFlight: number;
  /** Takes over the engine's settings. */
  hydrate(settings: AppSettings): void;
  /** Shows a zoom level that is being sent to the engine. */
  beginZoomChange(level: number): void;
  /** Ends a change: with the level that the engine accepted, or `null` if it refused. */
  endZoomChange(accepted: number | null): void;
  /** Takes note of the zoom level that the engine reports. */
  reportZoom(level: number): void;
  /** The user has taken hold of the slider. */
  holdZoom(): void;
  /** The user has let go of the slider. */
  releaseZoom(): void;
  setMode(mode: MagnificationMode): void;
  setEnabled(enabled: boolean): void;
  setMinimizeToTray(minimize: boolean): void;
}

type ZoomState = Pick<
  SettingsState,
  'settings' | 'engineZoom' | 'isZoomHeld' | 'zoomChangesInFlight'
>;

const withMagnification = (
  settings: AppSettings,
  change: Partial<MagnificationSettings>
): AppSettings => ({ ...settings, magnification: { ...settings.magnification, ...change } });

/** Shows the engine's zoom level as soon as the user is not changing it any more. */
const settleZoom = (state: SettingsState, change: Partial<ZoomState>): Partial<ZoomState> => {
  const next = { ...state, ...change };
  if (next.isZoomHeld || next.zoomChangesInFlight > 0) {
    return change;
  }
  return { ...change, settings: withMagnification(next.settings, { zoom_level: next.engineZoom }) };
};

export const useSettingsStore = create<SettingsState>()((set) => ({
  settings: DEFAULT_SETTINGS,
  isHydrating: true,
  engineZoom: DEFAULT_SETTINGS.magnification.zoom_level,
  isZoomHeld: false,
  zoomChangesInFlight: 0,
  hydrate: (settings) =>
    set({ settings, isHydrating: false, engineZoom: settings.magnification.zoom_level }),
  beginZoomChange: (level) =>
    set((state) => ({
      settings: withMagnification(state.settings, { zoom_level: level }),
      zoomChangesInFlight: state.zoomChangesInFlight + 1,
    })),
  endZoomChange: (accepted) =>
    set((state) =>
      settleZoom(state, {
        engineZoom: accepted ?? state.engineZoom,
        zoomChangesInFlight: state.zoomChangesInFlight - 1,
      })
    ),
  reportZoom: (level) => set((state) => settleZoom(state, { engineZoom: level })),
  holdZoom: () => set({ isZoomHeld: true }),
  releaseZoom: () => set((state) => settleZoom(state, { isZoomHeld: false })),
  setMode: (mode) => set((state) => ({ settings: withMagnification(state.settings, { mode }) })),
  setEnabled: (enabled) =>
    set((state) => ({ settings: withMagnification(state.settings, { enabled }) })),
  setMinimizeToTray: (minimize) =>
    set((state) => ({ settings: { ...state.settings, minimize_to_tray: minimize } })),
}));
