import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import type { JSX } from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import type { SettingsStatus } from '../types/settings';

vi.mock('../ipc/commands');
vi.mock('../ipc/events');

import { getSettingsStatus } from '../ipc/commands';
import { onSettingsStatusChanged } from '../ipc/events';
import { describeLoadProblem, useSettingsStatus } from './useSettingsStatus';
import { MessageList } from '../components/MessageList';

const FINE: SettingsStatus = {
  path: '/home/ada/.config/luminos/config.toml',
  load_problem: null,
  backup_path: null,
  is_save_failing: false,
};

const Probe = (): JSX.Element => {
  useSettingsStatus();
  return <p>panel</p>;
};

const renderProbe = (): ReturnType<typeof render> =>
  render(
    <>
      <MessageList />
      <Probe />
    </>
  );

describe('useSettingsStatus', () => {
  let sendStatus: (status: SettingsStatus) => void = () => {};
  const unlisten = vi.fn();

  beforeEach(() => {
    unlisten.mockClear();
    vi.mocked(getSettingsStatus).mockResolvedValue(FINE);
    vi.mocked(onSettingsStatusChanged).mockImplementation((callback) => {
      sendStatus = callback;
      return Promise.resolve(unlisten);
    });
  });

  test('settings_status_fine_says_nothing', async () => {
    renderProbe();
    await act(async () => {});
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  test('settings_status_damaged_file_names_the_copy', async () => {
    vi.mocked(getSettingsStatus).mockResolvedValue({
      ...FINE,
      load_problem: 'SomeReplaced',
      backup_path: '/home/ada/.config/luminos/config.toml.bak',
    });
    const { container } = renderProbe();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Some settings could not be read');
    expect(alert).toHaveTextContent('/home/ada/.config/luminos/config.toml.bak');
    expect(await axe(container)).toHaveNoViolations();
  });

  test('settings_status_notice_is_dismissed_with_the_keyboard', async () => {
    vi.mocked(getSettingsStatus).mockResolvedValue({ ...FINE, load_problem: 'AllReplaced' });
    renderProbe();
    await screen.findByRole('alert');
    const user = userEvent.setup();
    await user.tab();
    await user.keyboard('{Enter}');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('settings_status_save_failure_is_told_once_and_so_is_the_recovery', async () => {
    renderProbe();
    await act(async () => {});
    act(() => sendStatus({ ...FINE, is_save_failing: true }));
    act(() => sendStatus({ ...FINE, is_save_failing: true }));
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(screen.getByRole('alert')).toHaveTextContent('Luminos cannot save your settings');

    act(() => sendStatus(FINE));
    expect(screen.getByText('Your settings are saved again')).toBeInTheDocument();
  });

  test('settings_status_save_failure_before_the_page_loaded_is_told', async () => {
    vi.mocked(getSettingsStatus).mockResolvedValue({ ...FINE, is_save_failing: true });
    renderProbe();
    expect(await screen.findByRole('alert')).toHaveTextContent('cannot save your settings');
  });

  test('settings_status_event_wins_over_an_older_answer', async () => {
    let answer: (status: SettingsStatus) => void = () => {};
    vi.mocked(getSettingsStatus).mockImplementation(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        })
    );
    renderProbe();
    await act(async () => {});
    act(() => sendStatus({ ...FINE, is_save_failing: true }));
    await act(async () => answer(FINE));
    expect(screen.getByRole('alert')).toHaveTextContent('cannot save your settings');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  test('settings_status_without_events_is_told', async () => {
    vi.mocked(onSettingsStatusChanged).mockRejectedValue(new Error('internal detail'));
    const { unmount } = renderProbe();
    expect(await screen.findByRole('alert')).toHaveTextContent('cannot tell');
    unmount();
  });

  test('settings_status_unknown_is_told', async () => {
    vi.mocked(getSettingsStatus).mockRejectedValue(new Error('internal detail'));
    renderProbe();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('cannot tell whether your settings are saved');
    expect(alert).not.toHaveTextContent('internal detail');
  });

  test('settings_status_stops_listening_on_unmount', async () => {
    const { unmount } = renderProbe();
    await act(async () => {});
    unmount();
    await act(async () => {});
    expect(unlisten).toHaveBeenCalledTimes(1);
  });

  test('settings_status_every_problem_has_words', () => {
    const problems = ['AllReplaced', 'SomeReplaced', 'NotReadable', 'NoDirectory'] as const;
    const messages = problems.map((load_problem) => {
      const words = describeLoadProblem({ ...FINE, load_problem });
      return `${words?.title}. ${words?.text}`;
    });
    expect(new Set(messages).size).toBe(problems.length);
    for (const message of messages) {
      expect(message).toMatch(/default/);
      expect(message, 'says what to do').toMatch(/start Luminos again/);
      expect(message).not.toMatch(/null|undefined/);
    }
  });
});
