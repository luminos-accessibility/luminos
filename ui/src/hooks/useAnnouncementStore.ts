import { create } from 'zustand';

/** Something for the screen reader to say. The id tells two with the same text apart. */
export interface Announcement {
  readonly id: number;
  readonly text: string;
}

interface AnnouncementState {
  readonly latest: Announcement | null;
  /** Has the screen reader say something that changed away from the focus (A11Y-01.3). */
  announce(text: string): void;
}

/** What the screen reader should say next. `Announcer` says it. */
export const useAnnouncementStore = create<AnnouncementState>()((set) => ({
  latest: null,
  announce: (text) => set((state) => ({ latest: { id: (state.latest?.id ?? 0) + 1, text } })),
}));
