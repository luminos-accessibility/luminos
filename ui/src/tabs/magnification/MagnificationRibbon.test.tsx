import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';

vi.mock('../../ipc/commands');
vi.mock('../../ipc/events');

import { useAnnouncementStore } from '../../hooks/useAnnouncementStore';
import { useSettingsStore } from '../../hooks/useSettingsStore';
import { setZoomLevel } from '../../ipc/commands';
import { generateTestSettings, startTestEngine } from '../../test/engine';
import { MagnificationRibbon } from './MagnificationRibbon';

const startAt = (zoom: number): void => {
  startTestEngine();
  useSettingsStore.getState().hydrate(generateTestSettings({ zoom_level: zoom }));
};
const slider = (): HTMLElement => screen.getByRole('slider', { name: 'Zoom level' });
const step = (name: string): HTMLElement => screen.getByRole('radio', { name });

describe('MagnificationRibbon', () => {
  beforeEach(() => startAt(3));

  test('zoom_slider_shows_and_says_the_level', () => {
    render(<MagnificationRibbon />);
    expect(slider()).toHaveValue('3');
    expect(slider()).toHaveAttribute('aria-valuetext', '3.0x');
    expect(slider()).toHaveAttribute('min', '1.5');
    expect(slider()).toHaveAttribute('max', '20');
    expect(slider()).toHaveAttribute('step', '0.5');
    expect(screen.getByText('3.0x')).toBeVisible();
  });

  // jsdom does not move a range input with the arrow keys, so the change is made directly.
  test('zoom_slider_change_reaches_the_engine_and_is_not_announced', async () => {
    render(<MagnificationRibbon />);
    await act(async () => fireEvent.change(slider(), { target: { value: '5.5' } }));
    expect(setZoomLevel).toHaveBeenCalledWith(5.5);
    expect(slider()).toHaveAttribute('aria-valuetext', '5.5x');
    expect(useAnnouncementStore.getState().latest).toBeNull();
  });

  test('zoom_slider_page_keys_go_to_the_next_step', async () => {
    const user = userEvent.setup();
    render(<MagnificationRibbon />);
    slider().focus();
    await user.keyboard('{PageUp}');
    expect(setZoomLevel).toHaveBeenLastCalledWith(4.5);
    await user.keyboard('{PageDown}{PageDown}');
    expect(setZoomLevel).toHaveBeenLastCalledWith(2);
    fireEvent.keyDown(slider(), { key: 'PageUp', altKey: true });
    expect(setZoomLevel, 'Alt+Page Up is not ours').toHaveBeenLastCalledWith(2);
  });

  test('zoom_slider_held_ignores_the_engine_until_the_pointer_is_released', () => {
    render(<MagnificationRibbon />);
    fireEvent.pointerDown(slider());
    act(() => useSettingsStore.getState().reportZoom(7));
    expect(slider()).toHaveValue('3');
    expect(useAnnouncementStore.getState().latest).toBeNull();
    fireEvent.pointerUp(window);
    expect(slider()).toHaveValue('7');
    expect(useAnnouncementStore.getState().latest?.text).toBe('Zoom 7.0x');
  });

  test('zoom_buttons_go_to_the_next_step_and_say_so', async () => {
    const user = userEvent.setup();
    render(<MagnificationRibbon />);
    await user.click(screen.getByRole('button', { name: 'Zoom in' }));
    expect(setZoomLevel).toHaveBeenLastCalledWith(4.5);
    expect(useAnnouncementStore.getState().latest?.text).toBe('Zoom 4.5x');
    await user.click(screen.getByRole('button', { name: 'Zoom out' }));
    expect(setZoomLevel).toHaveBeenLastCalledWith(3);
  });

  test('zoom_button_at_the_limit_stays_reachable_and_says_why', async () => {
    startAt(20);
    const user = userEvent.setup();
    render(<MagnificationRibbon />);
    const zoomIn = screen.getByRole('button', { name: 'Zoom in' });
    expect(zoomIn).toHaveAttribute('aria-disabled', 'true');
    expect(zoomIn).toHaveAccessibleDescription('This is the highest zoom');
    await user.click(zoomIn);
    expect(zoomIn).toHaveFocus();
    expect(setZoomLevel).not.toHaveBeenCalled();

    const zoomOut = screen.getByRole('button', { name: 'Zoom out' });
    expect(zoomOut).toHaveAttribute('aria-disabled', 'false');
    expect(zoomOut).not.toHaveAccessibleDescription();
  });

  test('zoom_steps_choose_a_level', async () => {
    render(<MagnificationRibbon />);
    expect(screen.getAllByRole('radio')).toHaveLength(8);
    expect(step('3x')).toBeChecked();
    await userEvent.setup().click(step('10x'));
    expect(setZoomLevel).toHaveBeenCalledWith(10);
    expect(step('10x')).toBeChecked();
    expect(step('3x')).not.toBeChecked();
  });

  test('zoom_steps_none_is_chosen_between_two', () => {
    startAt(5.5);
    render(<MagnificationRibbon />);
    expect(screen.queryByRole('radio', { checked: true })).not.toBeInTheDocument();
  });
});
