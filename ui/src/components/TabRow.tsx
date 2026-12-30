import type { JSX, KeyboardEvent } from 'react';

import { toggleRibbon } from '../actions/ribbon';
import { TAB_IDS, TAB_LABELS, useNavigationStore } from '../hooks/useNavigationStore';
import type { TabId } from '../hooks/useNavigationStore';
import { useSettingsStore } from '../hooks/useSettingsStore';
import { focusTab, RIBBON_ID, TAB_PANEL_ID, TAB_ROW_ID, tabElementId } from '../lib/focus';
import { hasModifier } from '../lib/keys';
import { Icon } from './Icon';
import { MainSwitch } from './MainSwitch';

/** The tab that a key leads to from the active one, if it leads to any. */
const tabForKey = (key: string, active: TabId): TabId | undefined => {
  const index = TAB_IDS.indexOf(active);
  switch (key) {
    case 'ArrowRight':
      return TAB_IDS[(index + 1) % TAB_IDS.length];
    case 'ArrowLeft':
      return TAB_IDS.at(index - 1);
    case 'Home':
      return TAB_IDS[0];
    case 'End':
      return TAB_IDS.at(-1);
    default:
      return undefined;
  }
};

/** The mark of Luminos. Decoration: the title of the window has the name. */
const Mark = (): JSX.Element => (
  <svg className="mark" aria-hidden="true" viewBox="0 0 30 30">
    <circle className="mark-ring" cx="13" cy="13" r="10.5" />
    <circle className="mark-eye" cx="13" cy="13" r="4.5" />
    <path className="mark-handle" d="M21 21l6.5 6.5" />
  </svg>
);

/**
 * The top row: tabs, the main switch and the button that folds the ribbon.
 *
 * The tabs are one stop of the Tab key, and the arrow keys choose at once.
 */
export const TabRow = (): JSX.Element => {
  const activeTab = useNavigationStore((state) => state.activeTab);
  const setActiveTab = useNavigationStore((state) => state.setActiveTab);
  const isRibbonOpen = useNavigationStore((state) => state.isRibbonOpen);
  const isHydrating = useSettingsStore((state) => state.isHydrating);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>): void => {
    const next = hasModifier(event) ? undefined : tabForKey(event.key, activeTab);
    if (next === undefined) {
      return;
    }
    event.preventDefault();
    setActiveTab(next);
    focusTab(next);
  };

  return (
    <header id={TAB_ROW_ID} className="tab-row">
      <div className="tab-row-start">
        <Mark />
        <div className="tabs" role="tablist" aria-label="Settings sections">
          {TAB_IDS.map((tab) => (
            <button
              key={tab}
              id={tabElementId(tab)}
              type="button"
              role="tab"
              className="tab"
              aria-selected={tab === activeTab}
              aria-controls={TAB_PANEL_ID}
              tabIndex={tab === activeTab ? 0 : -1}
              onClick={() => setActiveTab(tab)}
              onKeyDown={handleKeyDown}
            >
              <span className="tab-name" data-name={TAB_LABELS[tab]}>
                {TAB_LABELS[tab]}
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className="tab-row-end">
        {/* Before the settings are known, the switch could only show a guess. */}
        {!isHydrating && <MainSwitch />}
        <button
          type="button"
          className="round-button fold"
          aria-label="Ribbon"
          aria-expanded={isRibbonOpen}
          aria-controls={RIBBON_ID}
          onClick={toggleRibbon}
        >
          <Icon name={isRibbonOpen ? 'up' : 'down'} />
        </button>
      </div>
    </header>
  );
};
