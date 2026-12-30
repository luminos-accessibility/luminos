import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { JSX } from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

vi.mock('../../ipc/commands');
vi.mock('../../ipc/events');

import { DEFAULT_SETTINGS } from '../../constants/defaults';
import { useSettingsStore } from '../../hooks/useSettingsStore';
import { resetSettings, setMinimizeToTray } from '../../ipc/commands';
import { APP_VERSION } from '../../ipc/constants';
import { startTestEngine } from '../../test/engine';
import { GeneralPage } from './GeneralPage';
import { GeneralRibbon } from './GeneralRibbon';

const GeneralTab = (): JSX.Element => (
  <>
    <GeneralRibbon />
    <GeneralPage />
  </>
);
const heading = (): HTMLElement => screen.getByRole('heading', { level: 1 });

describe('General tab', () => {
  beforeEach(() => {
    startTestEngine();
    useSettingsStore.getState().hydrate(DEFAULT_SETTINGS);
  });

  test('closing_choice_changes_what_closing_does', async () => {
    const user = userEvent.setup();
    render(<GeneralTab />);
    const quit = screen.getByRole('radio', { name: 'Quit Luminos' });
    const tray = screen.getByRole('radio', { name: 'Keep in the tray' });
    expect(quit).toBeChecked();
    expect(tray).toHaveAccessibleDescription(/start Luminos again to get this window back/);
    expect(screen.getByText(/^Luminos quits/, { selector: 'p' })).toBeVisible();
    await user.click(tray);
    expect(setMinimizeToTray).toHaveBeenCalledWith(true);
    expect(tray).toBeChecked();
    expect(screen.getByText(/^Luminos keeps running/, { selector: 'p' })).toBeVisible();
    expect(screen.getByText(/^If you see no tray icon/, { selector: 'p' })).toBeVisible();
    await user.click(quit);
    expect(setMinimizeToTray).toHaveBeenLastCalledWith(false);
  });

  test('defaults_ask_first_with_the_focus_on_cancel', async () => {
    const user = userEvent.setup();
    render(<GeneralTab />);
    await user.click(screen.getByRole('button', { name: 'Restore defaults' }));
    expect(
      screen.getByRole('group', { name: /^Put all settings back to their defaults\?/ })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(resetSettings).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Restore' })).not.toBeInTheDocument();
    expect(heading()).toHaveFocus();
  });

  test('defaults_pressed_again_returns_to_the_open_question', async () => {
    const user = userEvent.setup();
    render(<GeneralTab />);
    await user.click(screen.getByRole('button', { name: 'Restore defaults' }));
    await user.click(screen.getByRole('button', { name: 'Restore defaults' }));
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  });

  test('defaults_question_is_cancelled_with_escape', async () => {
    const user = userEvent.setup();
    render(<GeneralTab />);
    await user.click(screen.getByRole('button', { name: 'Restore defaults' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('button', { name: 'Restore' })).not.toBeInTheDocument();
    expect(heading()).toHaveFocus();
  });

  test('defaults_are_restored_when_the_user_agrees', async () => {
    const user = userEvent.setup();
    useSettingsStore.getState().setMinimizeToTray(true);
    render(<GeneralTab />);
    await user.click(screen.getByRole('button', { name: 'Restore defaults' }));
    await user.click(screen.getByRole('button', { name: 'Restore' }));
    expect(resetSettings).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('radio', { name: 'Quit Luminos' })).toBeChecked();
    expect(heading()).toHaveFocus();
  });

  test('about_names_the_version_and_the_licence', () => {
    render(<GeneralTab />);
    expect(screen.getByText(`Luminos ${APP_VERSION}`)).toBeInTheDocument();
    expect(screen.getByText(/GPL-3\.0-only/)).toBeInTheDocument();
  });
});
