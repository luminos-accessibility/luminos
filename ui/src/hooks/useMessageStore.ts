import { create } from 'zustand';

import { useAnnouncementStore } from './useAnnouncementStore';

/** A problem interrupts the screen reader; information waits until it has finished. */
export type MessageKind = 'problem' | 'information';

/** A message at the top of the page. */
export interface Message {
  readonly id: number;
  readonly kind: MessageKind;
  /** What happened, as one sentence without a full stop. */
  readonly title: string;
  /** What it means and what the user can do. May be empty. */
  readonly text: string;
  /** How often it happened. */
  readonly count: number;
}

interface MessageState {
  /** The newest first. They stay until the user dismisses them. */
  readonly messages: readonly Message[];
  readonly nextId: number;
  /**
   * Shows a message and has it read. One with the same title is not added twice: it moves
   * to the top, with the new text.
   */
  show(kind: MessageKind, title: string, text?: string): void;
  dismiss(id: number): void;
}

/** The messages to the user (A11Y-04.2). */
export const useMessageStore = create<MessageState>()((set) => ({
  messages: [],
  nextId: 1,
  show: (kind, title, text = '') => {
    set((state) => {
      const isSame = (message: Message): boolean =>
        message.kind === kind && message.title === title;
      const before = state.messages.find(isSame);
      const others = state.messages.filter((message) => !isSame(message));
      if (before !== undefined) {
        return { messages: [{ ...before, text, count: before.count + 1 }, ...others] };
      }
      return {
        messages: [{ id: state.nextId, kind, title, text, count: 1 }, ...others],
        nextId: state.nextId + 1,
      };
    });
    if (kind === 'information') {
      useAnnouncementStore.getState().announce(text === '' ? title : `${title}. ${text}`);
    }
  },
  dismiss: (id) =>
    set((state) => ({ messages: state.messages.filter((message) => message.id !== id) })),
}));
