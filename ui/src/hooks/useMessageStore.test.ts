import { describe, expect, test } from 'vitest';

import { useMessageStore } from './useMessageStore';

const store = () => useMessageStore.getState();

describe('useMessageStore', () => {
  test('messages_newest_comes_first', () => {
    store().show('problem', 'first');
    store().show('information', 'second');
    expect(store().messages.map((message) => message.title)).toEqual(['second', 'first']);
  });

  test('messages_same_title_is_not_added_twice_but_moves_to_the_top_with_the_new_text', () => {
    store().show('problem', 'The zoom level could not be changed', 'It is still 2.0x.');
    const { id } = store().messages[0] ?? {};
    store().show('information', 'other');
    store().show('problem', 'The zoom level could not be changed', 'It is still 3.0x.');
    expect(store().messages).toHaveLength(2);
    expect(store().messages[0]).toMatchObject({ id, text: 'It is still 3.0x.', count: 2 });
  });

  test('messages_dismiss_removes_only_that_one', () => {
    store().show('problem', 'first');
    store().show('problem', 'second');
    store().dismiss(store().messages[0]?.id ?? -1);
    expect(store().messages.map((message) => message.title)).toEqual(['first']);
  });
});
