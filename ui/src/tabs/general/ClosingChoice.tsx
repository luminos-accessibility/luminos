import { useId } from 'react';
import type { JSX } from 'react';

import { changeClosing } from '../../actions/settings';
import { PageHeading } from '../../components/PageHeading';
import { useSettingsStore } from '../../hooks/useSettingsStore';
import { PAGE_HEADING_ID } from '../../lib/focus';

interface ChoiceProps {
  readonly name: string;
  readonly hint?: string;
  readonly isChosen: boolean;
  readonly onChoose: () => void;
}

const Choice = ({ name, hint, isChosen, onChoose }: ChoiceProps): JSX.Element => {
  const nameId = useId();
  const hintId = useId();

  return (
    <label className="choice-row">
      <input
        type="radio"
        name="closing"
        aria-labelledby={nameId}
        aria-describedby={hint === undefined ? undefined : hintId}
        checked={isChosen}
        onChange={onChoose}
      />
      <span>
        <span id={nameId} className="choice-name" data-name={name}>
          {name}
        </span>
        {hint !== undefined && (
          <span id={hintId} className="choice-hint">
            {hint}
          </span>
        )}
      </span>
    </label>
  );
};

/**
 * What closing the window does (US-4.3.2). The hint has to stay: some desktops show no
 * tray icon, and Luminos cannot tell.
 */
export const ClosingChoice = (): JSX.Element => {
  const isKeptInTray = useSettingsStore((state) => state.settings.minimize_to_tray);

  return (
    <>
      <PageHeading>Closing this window</PageHeading>
      <div role="radiogroup" aria-labelledby={PAGE_HEADING_ID}>
        <Choice
          name="Quit Luminos"
          isChosen={!isKeptInTray}
          onChoose={() => void changeClosing(false)}
        />
        <Choice
          name="Keep running in the tray"
          hint="If you see no tray icon, start Luminos again to get this window back."
          isChosen={isKeptInTray}
          onChoose={() => void changeClosing(true)}
        />
      </div>
    </>
  );
};
