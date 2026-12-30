import { useId } from 'react';
import type { JSX } from 'react';

import { changeClosing } from '../../actions/settings';
import { Icon } from '../../components/Icon';
import { RibbonGroup } from '../../components/RibbonGroup';
import { useSettingsStore } from '../../hooks/useSettingsStore';
import { CLOSING_CHOICES } from './closing';

const NAME = 'Closing this window';

/**
 * Chooses what closing the window does. The page explains the choice that is made; a screen
 * reader gets the explanation of each with its button, before it is chosen.
 */
export const ClosingGroup = (): JSX.Element => {
  const id = useId();
  const isKept = useSettingsStore((state) => state.settings.minimize_to_tray);

  return (
    <RibbonGroup name={NAME}>
      <div className="tools" role="radiogroup" aria-label={NAME}>
        {CLOSING_CHOICES.map(({ name, icon, isKeptInTray, meaning, hint }) => (
          <label key={name} className="tool">
            <input
              type="radio"
              className="visually-hidden"
              name="closing"
              aria-label={name}
              aria-describedby={`${id}-${icon}`}
              checked={isKept === isKeptInTray}
              onChange={() => void changeClosing(isKeptInTray)}
            />
            <Icon name={icon} size={2} />
            <span className="tool-name" data-name={name}>
              {name}
            </span>
            <span id={`${id}-${icon}`} hidden>
              {meaning} {hint}
            </span>
          </label>
        ))}
      </div>
    </RibbonGroup>
  );
};
