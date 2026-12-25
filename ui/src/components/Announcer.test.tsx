import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { useAnnouncementStore } from '../hooks/useAnnouncementStore';
import { Announcer } from './Announcer';

const announce = (text: string): void => act(() => useAnnouncementStore.getState().announce(text));
const wait = (ms: number): void =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

describe('Announcer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  test('announcer_says_only_the_last_of_quick_changes', () => {
    const { container } = render(<Announcer />);
    const region = container.querySelector('[aria-live="polite"]');
    announce('Zoom 3.0x');
    wait(200);
    announce('Zoom 4.5x');
    wait(200);
    expect(region).toBeEmptyDOMElement();
    wait(100);
    expect(region).toHaveTextContent('Zoom 4.5x');
  });

  test('announcer_says_the_same_text_again', () => {
    const { container } = render(<Announcer />);
    announce('Zoom 2.0x');
    wait(300);
    const first = container.querySelector('p');
    announce('Zoom 2.0x');
    wait(300);
    expect(container.querySelector('p')).toHaveTextContent('Zoom 2.0x');
    expect(container.querySelector('p'), 'a new element').not.toBe(first);
  });
});
