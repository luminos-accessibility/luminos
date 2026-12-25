import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { beforeEach, describe, expect, test, vi } from 'vitest';

vi.mock('./ipc/commands');
vi.mock('./ipc/events');

import { App } from './App';
import { TAB_IDS, TAB_LABELS, useNavigationStore } from './hooks/useNavigationStore';
import { useMessageStore } from './hooks/useMessageStore';
import { getCurrentSettings } from './ipc/commands';
import { generateTestSettings, startTestEngine } from './test/engine';

/**
 * Accessibility sweep (A11Y-01). The whole panel must pass axe-core without a violation on
 * every tab and in every state: add new ones here. axe finds only some problems; keyboard
 * and screen-reader use still need a check by hand, and colours are checked in
 * `styles/tokens.test.ts`.
 */
describe('accessibility (axe-core)', () => {
  beforeEach(() => startTestEngine());

  test.each(TAB_IDS)('panel_has_no_axe_violations_on_%s', async (tab) => {
    const { container } = render(<App />);
    await screen.findByRole('slider');
    await userEvent.setup().click(screen.getByRole('tab', { name: TAB_LABELS[tab] }));
    expect(await axe(container)).toHaveNoViolations();
  });

  test('panel_has_no_axe_violations_at_the_highest_zoom', async () => {
    startTestEngine(generateTestSettings({ zoom_level: 20, enabled: true }));
    const { container } = render(<App />);
    expect(await screen.findByRole('button', { name: 'Zoom in' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  test('panel_has_no_axe_violations_while_loading', async () => {
    vi.mocked(getCurrentSettings).mockReturnValue(new Promise(() => {}));
    const { container } = render(<App />);
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  test('panel_has_no_axe_violations_with_messages', async () => {
    const { container } = render(<App />);
    await screen.findByRole('slider');
    act(() => {
      useMessageStore.getState().show('problem', 'Something went wrong', 'Try again.');
      useMessageStore.getState().show('information', 'All is well again');
    });
    expect(await axe(container)).toHaveNoViolations();
  });

  test('panel_has_no_axe_violations_with_a_question_and_a_folded_ribbon', async () => {
    const { container } = render(<App />);
    await screen.findByRole('slider');
    act(() => {
      useNavigationStore.getState().setActiveTab('general');
      useNavigationStore.getState().setAskingForDefaults(true);
      useNavigationStore.getState().toggleRibbon();
    });
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
});
