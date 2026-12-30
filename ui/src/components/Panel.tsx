import { useEffect, useRef } from 'react';
import type { JSX } from 'react';

import { useInputKind } from '../hooks/useInputKind';
import { useNavigationStore } from '../hooks/useNavigationStore';
import type { TabId } from '../hooks/useNavigationStore';
import { useOptionInView } from '../hooks/useOptionInView';
import { useOverflows } from '../hooks/useOverflows';
import { usePanelKeys } from '../hooks/usePanelKeys';
import { useSettingsStore } from '../hooks/useSettingsStore';
import {
  focusPageHeading,
  focusTab,
  PAGE_HEADING_ID,
  PAGE_ID,
  RIBBON_ID,
  TAB_PANEL_ID,
  tabElementId,
} from '../lib/focus';
import { GeneralPage } from '../tabs/general/GeneralPage';
import { GeneralRibbon } from '../tabs/general/GeneralRibbon';
import { MagnificationPage } from '../tabs/magnification/MagnificationPage';
import { MagnificationRibbon } from '../tabs/magnification/MagnificationRibbon';
import { Announcer } from './Announcer';
import { MessageList } from './MessageList';
import { TabRow } from './TabRow';

/** What each tab puts into the ribbon and on the page. */
const TABS: Readonly<Record<TabId, { Ribbon: () => JSX.Element; Page: () => JSX.Element }>> = {
  magnification: { Ribbon: MagnificationRibbon, Page: MagnificationPage },
  general: { Ribbon: GeneralRibbon, Page: GeneralPage },
};

/**
 * The control panel: the tab row, the ribbon with the commands of the chosen tab, and the
 * page with its settings. `docs/design/control-panel-spec.md` says how it looks and
 * behaves.
 *
 * While the settings load, the ribbon is empty and the page says so. The window is never
 * blank.
 */
export const Panel = (): JSX.Element => {
  const activeTab = useNavigationStore((state) => state.activeTab);
  const isRibbonOpen = useNavigationStore((state) => state.isRibbonOpen);
  const isHydrating = useSettingsStore((state) => state.isHydrating);
  const shownTab = useRef<TabId | null>(null);
  const pageRef = useRef<HTMLElement>(null);
  const isPageLong = useOverflows(pageRef);
  usePanelKeys();
  useInputKind();
  useOptionInView();

  useEffect(() => {
    if (shownTab.current === null) {
      focusTab(activeTab);
    } else if (
      shownTab.current !== activeTab &&
      (document.activeElement === document.body || document.activeElement === pageRef.current)
    ) {
      // What had the focus went away with the old tab: a control, or the page itself.
      focusPageHeading();
    }
    shownTab.current = activeTab;
  }, [activeTab]);

  const { Ribbon, Page } = TABS[activeTab];

  return (
    <div className="panel">
      <TabRow />
      <div
        id={TAB_PANEL_ID}
        className="tab-panel"
        role="tabpanel"
        aria-labelledby={tabElementId(activeTab)}
      >
        <div id={RIBBON_ID} className="ribbon" hidden={!isRibbonOpen}>
          <div className="ribbon-groups">{!isHydrating && <Ribbon />}</div>
        </div>
        {/*
         * A page that scrolls is a stop of the Tab key, so that the arrow keys reach it. One that
         * does not can still hold the focus, or that would be lost when the window grows.
         */}
        <main
          id={PAGE_ID}
          className="page"
          ref={pageRef}
          aria-labelledby={PAGE_HEADING_ID}
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- see above
          tabIndex={isPageLong ? 0 : -1}
        >
          <MessageList />
          <div className="page-content">
            {isHydrating ? <p role="status">Loading settings…</p> : <Page />}
          </div>
        </main>
      </div>
      <Announcer />
    </div>
  );
};
