import { useAnnouncementStore } from '../hooks/useAnnouncementStore';
import { useMessageStore } from '../hooks/useMessageStore';
import { useSettingsStore } from '../hooks/useSettingsStore';
import {
  resetSettings,
  setMinimizeToTray,
  setZoomLevel,
  toggleMagnification as sendToggle,
} from '../ipc/commands';
import { clampZoom, formatZoom, nextZoomStep } from '../lib/zoom';
import type { ZoomDirection } from '../lib/zoom';

/**
 * What the controls of the panel do. Each action shows the change at once, sends it to the
 * engine, and takes it back with a message when the engine refuses. The message says what
 * the user can do (A11Y-04.2); the engine's own error text means nothing to them.
 */

const TRY_AGAIN = 'Try again. If that does not help, start Luminos again.';

const showProblem = (title: string, text: string): void =>
  useMessageStore.getState().show('problem', title, text);

/** What the screen reader says about a changed zoom level. */
const describeZoom = (level: number): string => `Zoom ${formatZoom(level)}`;

/** Changes the zoom level. Resolves to whether the engine accepted it. */
export const changeZoom = async (level: number): Promise<boolean> => {
  const wanted = clampZoom(level);
  useSettingsStore.getState().beginZoomChange(wanted);
  try {
    await setZoomLevel(wanted);
    useSettingsStore.getState().endZoomChange(wanted);
    return true;
  } catch {
    useSettingsStore.getState().endZoomChange(null);
    const { engineZoom } = useSettingsStore.getState();
    showProblem(
      'The zoom level could not be changed',
      `It is still ${formatZoom(engineZoom)}. ${TRY_AGAIN}`
    );
    return false;
  }
};

/** Runs a change that may bring in a zoom level from elsewhere, and has that one said. */
const announcingZoom = (change: () => void): void => {
  const shownZoom = (): number => useSettingsStore.getState().settings.magnification.zoom_level;
  const before = shownZoom();
  change();
  const after = shownZoom();
  if (after !== before) {
    useAnnouncementStore.getState().announce(describeZoom(after));
  }
};

/**
 * Takes over a zoom level that the engine reports. The engine also sends back what the
 * panel itself has set; only a level that changes what is shown came from elsewhere, such
 * as a shortcut, and is news for the screen reader (US-4.1.2).
 */
export const takeOverZoom = (level: number): void =>
  announcingZoom(() => useSettingsStore.getState().reportZoom(level));

/** Ends holding the slider. A level that was reported meanwhile shows now. */
export const releaseZoom = (): void =>
  announcingZoom(() => useSettingsStore.getState().releaseZoom());

/** Takes over whether the screen is magnified, as the engine reports it. */
export const takeOverEnabled = (enabled: boolean): void => {
  const { settings, setEnabled } = useSettingsStore.getState();
  if (enabled === settings.magnification.enabled) {
    return;
  }
  setEnabled(enabled);
  useAnnouncementStore.getState().announce(`Magnification ${enabled ? 'on' : 'off'}`);
};

/** Goes to the next zoom step, if there is one. */
export const stepZoom = async (direction: ZoomDirection): Promise<boolean> => {
  const { zoom_level } = useSettingsStore.getState().settings.magnification;
  const next = nextZoomStep(zoom_level, direction);
  return next !== null && (await changeZoom(next));
};

/** Goes to the next zoom step and has the screen reader say where that was. */
export const stepZoomAloud = async (direction: ZoomDirection): Promise<void> => {
  if (await stepZoom(direction)) {
    const { zoom_level } = useSettingsStore.getState().settings.magnification;
    useAnnouncementStore.getState().announce(describeZoom(zoom_level));
  }
};

/** Turns magnification on or off. */
export const toggleMagnification = async (): Promise<void> => {
  const { settings, setEnabled } = useSettingsStore.getState();
  const wasEnabled = settings.magnification.enabled;
  setEnabled(!wasEnabled);
  try {
    setEnabled(await sendToggle());
  } catch {
    setEnabled(wasEnabled);
    const [wanted, still] = wasEnabled ? ['off', 'on'] : ['on', 'off'];
    showProblem(
      `Magnification could not be turned ${wanted}`,
      `It is still ${still}. ${TRY_AGAIN}`
    );
  }
};

/** Chooses whether closing the window keeps Luminos in the tray (US-4.3.2). */
export const changeClosing = async (minimize: boolean): Promise<void> => {
  const { settings, setMinimizeToTray: show } = useSettingsStore.getState();
  const before = settings.minimize_to_tray;
  show(minimize);
  try {
    await setMinimizeToTray(minimize);
  } catch {
    show(before);
    const still = before ? 'keeps Luminos running in the tray' : 'quits Luminos';
    showProblem(
      'This setting could not be changed',
      `Closing this window still ${still}. ${TRY_AGAIN}`
    );
  }
};

/** Puts all settings back to their defaults, except whether the screen is magnified. */
export const restoreDefaults = async (): Promise<void> => {
  try {
    useSettingsStore.getState().hydrate(await resetSettings());
    useMessageStore.getState().show('information', 'All settings are back to their defaults');
  } catch {
    showProblem('The settings could not be put back', `They are as they were. ${TRY_AGAIN}`);
  }
};
