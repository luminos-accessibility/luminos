import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';

import { useAnnouncementStore } from '../hooks/useAnnouncementStore';
import { useMessageStore } from '../hooks/useMessageStore';
import { MessageList } from './MessageList';
import { PageHeading } from './PageHeading';

const show = (kind: 'problem' | 'information', title: string, text?: string): void =>
  act(() => useMessageStore.getState().show(kind, title, text));

const renderList = (): ReturnType<typeof render> =>
  render(
    <>
      <MessageList />
      <PageHeading>Page</PageHeading>
    </>
  );

describe('MessageList', () => {
  test('messages_region_is_there_before_the_first_message', () => {
    renderList();
    expect(screen.getByRole('region', { name: 'Notifications' })).toBeEmptyDOMElement();
  });

  test('messages_problem_is_an_alert_and_information_is_announced', () => {
    renderList();
    show('problem', 'Luminos cannot save your settings', 'Your changes are lost when it quits.');
    expect(useAnnouncementStore.getState().latest, 'an alert is read by itself').toBeNull();
    show('information', 'Your settings are saved again');
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Luminos cannot save your settingsYour changes are lost when it quits.'
    );
    expect(screen.getByText('Your settings are saved again')).toBeInTheDocument();
    expect(useAnnouncementStore.getState().latest?.text).toBe('Your settings are saved again');
  });

  test('messages_problem_that_happens_again_is_read_again', () => {
    renderList();
    show('problem', 'boom', 'It is still 2.0x.');
    const words = screen.getByText('boom');
    show('problem', 'boom', 'It is still 2.0x.');
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(screen.getByText('boom'), 'a new element').not.toBe(words);
  });

  test('messages_dismissing_moves_the_focus_to_the_next_message_then_to_the_page', async () => {
    const user = userEvent.setup();
    renderList();
    show('problem', 'first');
    show('problem', 'second');
    await user.tab();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('first');
    expect(screen.getByRole('button', { name: 'Dismiss message' })).toHaveFocus();
    expect(screen.getByRole('button')).toHaveAccessibleDescription('first');

    await user.keyboard('{Enter}');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Page' })).toHaveFocus();
  });

  test('messages_dismissing_the_last_in_the_list_moves_the_focus_to_the_page', async () => {
    renderList();
    show('problem', 'first');
    show('problem', 'second');
    const [, oldest] = screen.getAllByRole('button');
    await userEvent.setup().click(oldest as HTMLElement);
    expect(screen.getByRole('alert')).toHaveTextContent('second');
    expect(screen.getByRole('heading', { name: 'Page' })).toHaveFocus();
  });
});
