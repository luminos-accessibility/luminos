import { create } from 'zustand';

/** The tabs that work, in their order. Others follow with the epics that build them. */
export const TAB_IDS = ['magnification', 'general'] as const;
export type TabId = (typeof TAB_IDS)[number];

export const TAB_LABELS: Readonly<Record<TabId, string>> = {
  magnification: 'Magnification',
  general: 'General',
};

interface NavigationState {
  readonly activeTab: TabId;
  /** Whether the ribbon is unfolded. Not remembered: at the next start it is open again. */
  readonly isRibbonOpen: boolean;
  /** Whether the page asks if all settings should return to their defaults. */
  readonly isAskingForDefaults: boolean;
  /** Shows a tab. A folded ribbon stays folded, and an open question is dropped. */
  setActiveTab(tab: TabId): void;
  /** Shows the tab after (`1`) or before (`-1`) the active one, around the ends. */
  moveTab(by: 1 | -1): void;
  toggleRibbon(): void;
  setAskingForDefaults(isAsking: boolean): void;
}

/** What the panel shows: the tab, the ribbon, and a question on the page. */
export const useNavigationStore = create<NavigationState>()((set, get) => ({
  activeTab: 'magnification',
  isRibbonOpen: true,
  isAskingForDefaults: false,
  setActiveTab: (tab) => set({ activeTab: tab, isAskingForDefaults: false }),
  moveTab: (by) => {
    const index = TAB_IDS.indexOf(get().activeTab) + by;
    const next = TAB_IDS.at(index % TAB_IDS.length);
    if (next !== undefined) {
      get().setActiveTab(next);
    }
  },
  toggleRibbon: () => set((state) => ({ isRibbonOpen: !state.isRibbonOpen })),
  setAskingForDefaults: (isAsking) => set({ isAskingForDefaults: isAsking }),
}));
