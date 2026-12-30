import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';

vi.mock('../ipc/commands');
vi.mock('../ipc/events');

import { DEFAULT_SETTINGS } from '../constants/defaults';
import { useMessageStore } from '../hooks/useMessageStore';
import { useSettingsStore } from '../hooks/useSettingsStore';
import { setZoomLevel, toggleMagnification } from '../ipc/commands';
import { startTestEngine } from '../test/engine';
import { Panel } from './Panel';

const tab = (name: string): HTMLElement => screen.getByRole('tab', { name });
const heading = (): HTMLElement => screen.getByRole('heading', { level: 1 });
const ribbon = (): HTMLElement => {
  const found = document.getElementById('ribbon');
  if (found === null) {
    throw new Error('the panel has no ribbon');
  }
  return found;
};

describe('Panel', () => {
  beforeEach(() => {
    startTestEngine();
    useSettingsStore.getState().hydrate(DEFAULT_SETTINGS);
  });

  test('panel_opens_on_magnification_with_the_focus_on_its_tab', () => {
    render(<Panel />);
    expect(tab('Magnification')).toHaveAttribute('aria-selected', 'true');
    expect(tab('Magnification')).toHaveFocus();
    expect(screen.getByRole('tabpanel', { name: 'Magnification' })).toBeInTheDocument();
    expect(heading()).toHaveTextContent('Full screen');
  });

  test('panel_shows_only_tabs_and_controls_that_work', () => {
    render(<Panel />);
    expect(screen.getAllByRole('tab').map((element) => element.textContent)).toEqual([
      'Magnification',
      'General',
    ]);
    expect(screen.queryByText('Lens')).not.toBeInTheDocument();
    expect(screen.queryByText('Docked')).not.toBeInTheDocument();
  });

  test('panel_loading_shows_the_tabs_and_says_so', () => {
    useSettingsStore.setState({ isHydrating: true });
    render(<Panel />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading settings…');
    expect(tab('General')).toBeInTheDocument();
    expect(screen.queryByRole('slider')).not.toBeInTheDocument();
    expect(screen.queryByRole('switch'), 'its state would be a guess').not.toBeInTheDocument();
  });

  test('tabs_are_one_stop_and_the_arrow_keys_choose', async () => {
    const user = userEvent.setup();
    render(<Panel />);
    await user.keyboard('{ArrowRight}');
    expect(tab('General')).toHaveFocus();
    expect(tab('General')).toHaveAttribute('aria-selected', 'true');
    expect(heading()).toHaveTextContent('Closing this window');
    await user.keyboard('{ArrowRight}');
    expect(tab('Magnification')).toHaveFocus();
    await user.keyboard('{End}');
    expect(tab('General')).toHaveFocus();
    await user.keyboard('{Home}');
    expect(tab('Magnification')).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('switch', { name: 'Magnification' })).toHaveFocus();
  });

  test('tab_key_goes_through_the_panel_in_the_order_of_the_design', async () => {
    const user = userEvent.setup();
    render(<Panel />);
    act(() => useMessageStore.getState().show('problem', 'Something went wrong'));
    const names: (string | null | undefined)[] = [];
    for (let i = 0; i < 8; i += 1) {
      const element = document.activeElement;
      const text = (element?.closest('label') ?? element)?.textContent;
      names.push(element?.getAttribute('aria-label') ?? text);
      await user.tab();
    }
    expect(names).toEqual([
      'Magnification', // The tab.
      'Magnification', // The main switch.
      'Ribbon',
      'Zoom out',
      'Zoom in',
      'Zoom level',
      '2x',
      'Dismiss message',
    ]);
  });

  test('main_switch_shows_and_changes_whether_the_screen_is_magnified', async () => {
    render(<Panel />);
    const mainSwitch = screen.getByRole('switch', { name: 'Magnification' });
    expect(mainSwitch).not.toBeChecked();
    expect(mainSwitch).toHaveTextContent('Off');
    await userEvent.setup().click(mainSwitch);
    expect(toggleMagnification).toHaveBeenCalledTimes(1);
    expect(mainSwitch).toBeChecked();
    expect(mainSwitch).toHaveTextContent('On');
  });

  test('ribbon_folds_and_unfolds_with_its_button', async () => {
    const user = userEvent.setup();
    render(<Panel />);
    const fold = screen.getByRole('button', { name: 'Ribbon' });
    expect(fold).toHaveAttribute('aria-expanded', 'true');
    await user.click(fold);
    expect(fold).toHaveAttribute('aria-expanded', 'false');
    expect(fold).toHaveFocus();
    expect(ribbon()).not.toBeVisible();
    await user.click(fold);
    expect(ribbon()).toBeVisible();
  });

  test('ribbon_folded_while_it_has_the_focus_hands_it_to_the_page', () => {
    render(<Panel />);
    screen.getByRole('slider').focus();
    // A screen reader can press a button without moving the focus to it.
    fireEvent.click(screen.getByRole('button', { name: 'Ribbon' }));
    expect(ribbon()).not.toBeVisible();
    expect(heading()).toHaveFocus();
  });

  test('f6_goes_around_the_parts_that_are_there', async () => {
    const user = userEvent.setup();
    render(<Panel />);
    await user.keyboard('{F6}');
    expect(screen.getByRole('button', { name: 'Zoom out' })).toHaveFocus();
    await user.keyboard('{F6}');
    expect(heading()).toHaveFocus();
    await user.keyboard('{F6}');
    expect(tab('Magnification')).toHaveFocus();

    act(() => useMessageStore.getState().show('problem', 'Something went wrong'));
    await user.keyboard('{Shift>}{F6}{F6}{/Shift}');
    expect(screen.getByRole('button', { name: 'Dismiss message' })).toHaveFocus();

    await user.click(screen.getByRole('button', { name: 'Ribbon' }));
    await user.keyboard('{F6}');
    expect(screen.getByRole('button', { name: 'Dismiss message' })).toHaveFocus();
  });

  test('page_that_scrolls_is_a_stop_of_the_tab_key', () => {
    let resize: () => void = () => {};
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resize = callback;
        }
        observe(): void {}
        disconnect(): void {}
      }
    );
    render(<Panel />);
    const page = screen.getByRole('main', { name: 'Full screen' });
    act(resize);
    expect(page).not.toHaveAttribute('tabindex');

    vi.spyOn(page, 'clientHeight', 'get').mockReturnValue(400);
    const height = vi.spyOn(page, 'scrollHeight', 'get').mockReturnValue(401);
    act(resize);
    expect(page, 'that is a rounded pixel').not.toHaveAttribute('tabindex');
    height.mockReturnValue(900);
    act(resize);
    expect(page).toHaveAttribute('tabindex', '0');
  });

  test('input_kind_follows_the_last_input_for_the_focus_ring', async () => {
    const user = userEvent.setup();
    render(<Panel />);
    await user.keyboard('{ArrowRight}');
    expect(document.documentElement).toHaveAttribute('data-input', 'keys');
    await user.click(tab('Magnification'));
    expect(document.documentElement).toHaveAttribute('data-input', 'pointer');
  });

  test('ctrl_page_keys_change_the_tab_and_never_lose_the_focus', async () => {
    const user = userEvent.setup();
    render(<Panel />);
    await user.keyboard('{Control>}{PageDown}{/Control}');
    expect(tab('General')).toHaveFocus();

    within(screen.getByRole('radiogroup')).getByRole('radio', { name: 'Quit Luminos' }).focus();
    await user.keyboard('{Control>}{PageUp}{/Control}');
    expect(tab('Magnification')).toHaveAttribute('aria-selected', 'true');
    expect(heading()).toHaveFocus();
  });

  test('ctrl_page_keys_on_the_slider_leave_the_zoom_alone', async () => {
    const user = userEvent.setup();
    render(<Panel />);
    screen.getByRole('slider').focus();
    await user.keyboard('{Control>}{PageDown}{/Control}');
    expect(tab('General')).toHaveAttribute('aria-selected', 'true');
    expect(setZoomLevel).not.toHaveBeenCalled();
  });
});
