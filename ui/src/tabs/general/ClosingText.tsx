import type { JSX } from 'react';

import { PageHeading } from '../../components/PageHeading';
import { useSettingsStore } from '../../hooks/useSettingsStore';
import { CLOSING_CHOICES } from './closing';

/** What the choice in the ribbon means. */
export const ClosingText = (): JSX.Element => {
  const isKept = useSettingsStore((state) => state.settings.minimize_to_tray);
  const choice = CLOSING_CHOICES.find(({ isKeptInTray }) => isKeptInTray === isKept);

  return (
    <section className="card">
      <PageHeading>Closing this window</PageHeading>
      <p>{choice?.meaning}</p>
      {choice?.hint !== undefined && <p className="quiet">{choice.hint}</p>}
    </section>
  );
};
