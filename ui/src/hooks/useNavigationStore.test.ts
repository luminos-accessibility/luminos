import { describe, expect, test } from 'vitest';

import { useNavigationStore } from './useNavigationStore';

const navigation = () => useNavigationStore.getState();

describe('useNavigationStore', () => {
  test('navigation_starts_on_magnification_with_the_ribbon_open', () => {
    expect(navigation().activeTab).toBe('magnification');
    expect(navigation().isRibbonOpen).toBe(true);
  });

  test('navigation_move_tab_goes_around_the_ends', () => {
    navigation().moveTab(1);
    expect(navigation().activeTab).toBe('general');
    navigation().moveTab(1);
    expect(navigation().activeTab).toBe('magnification');
    navigation().moveTab(-1);
    expect(navigation().activeTab).toBe('general');
  });

  test('navigation_choosing_a_tab_leaves_a_folded_ribbon_folded', () => {
    navigation().toggleRibbon();
    navigation().setActiveTab('general');
    expect(navigation().isRibbonOpen).toBe(false);
  });

  test('navigation_choosing_a_tab_drops_an_open_question', () => {
    navigation().setAskingForDefaults(true);
    navigation().setActiveTab('magnification');
    expect(navigation().isAskingForDefaults).toBe(false);
  });
});
