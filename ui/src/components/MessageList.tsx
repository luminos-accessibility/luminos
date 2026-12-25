import { useRef } from 'react';
import type { JSX } from 'react';

import { useMessageStore } from '../hooks/useMessageStore';
import { focusPageHeading, MESSAGES_ID } from '../lib/focus';
import { Icon } from './Icon';

/**
 * The messages at the top of the page. A problem is an alert, which a screen reader reads
 * when it appears. It does not do that reliably with polite information, so `Announcer`
 * says that.
 */
export const MessageList = (): JSX.Element => {
  const messages = useMessageStore((state) => state.messages);
  const dismiss = useMessageStore((state) => state.dismiss);
  const listRef = useRef<HTMLElement>(null);

  /** Dismisses a message, after moving the focus to the next one or to the page. */
  const handleDismiss = (id: number): void => {
    const index = messages.findIndex((message) => message.id === id);
    const next = listRef.current?.querySelectorAll('button')[index + 1];
    if (next === undefined) {
      focusPageHeading();
    } else {
      next.focus();
    }
    dismiss(id);
  };

  return (
    <section id={MESSAGES_ID} className="messages" aria-label="Notifications" ref={listRef}>
      {messages.map(({ id, kind, title, text, count }) => (
        <div
          key={id}
          className={`message message-${kind}`}
          role={kind === 'problem' ? 'alert' : undefined}
        >
          <Icon name={kind} size={1.75} />
          {/* New elements when it happens again, or the alert would not be read again. */}
          <div key={count} className="message-words">
            <p className="message-title" id={`message-${id}`}>
              {title}
            </p>
            {text !== '' && <p>{text}</p>}
          </div>
          <button
            type="button"
            className="round-button"
            aria-label="Dismiss message"
            aria-describedby={`message-${id}`}
            onClick={() => handleDismiss(id)}
          >
            <Icon name="close" />
          </button>
        </div>
      ))}
    </section>
  );
};
