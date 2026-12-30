import type { IconName } from '../../components/Icon';

interface ClosingChoice {
  readonly name: string;
  readonly icon: IconName;
  /** The value of the setting `minimize_to_tray`. */
  readonly isKeptInTray: boolean;
  readonly meaning: string;
  readonly hint?: string;
}

/**
 * What closing the window can do (US-4.3.2). The hint has to stay: some desktops show no
 * tray icon, and Luminos cannot tell.
 */
export const CLOSING_CHOICES: readonly ClosingChoice[] = [
  {
    name: 'Quit Luminos',
    icon: 'quit',
    isKeptInTray: false,
    meaning: 'Luminos quits, and the magnification with it.',
  },
  {
    name: 'Keep in the tray',
    icon: 'tray',
    isKeptInTray: true,
    meaning: 'Luminos keeps running in the tray, and the magnification with it.',
    hint: 'If you see no tray icon, start Luminos again to get this window back.',
  },
];
