import type { JSX } from 'react';

import { Icon } from '../../components/Icon';
import { RibbonGroup } from '../../components/RibbonGroup';
import { useNavigationStore } from '../../hooks/useNavigationStore';
import { CANCEL_DEFAULTS_ID } from '../../lib/focus';

/** The ribbon of the tab "General". */
export const GeneralRibbon = (): JSX.Element => {
  const setAskingForDefaults = useNavigationStore((state) => state.setAskingForDefaults);

  const handleClick = (): void => {
    setAskingForDefaults(true);
    // The question takes the focus when it appears. If it is there already, it gets it back.
    document.getElementById(CANCEL_DEFAULTS_ID)?.focus();
  };

  return (
    <RibbonGroup name="Settings">
      <button type="button" className="tool" onClick={handleClick}>
        <Icon name="restore" size={2} />
        Defaults
      </button>
    </RibbonGroup>
  );
};
