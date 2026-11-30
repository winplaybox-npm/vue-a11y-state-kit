import { describe, expect, it } from 'vitest';
import { keyIntent, moveFocus } from '../src/core.js';

const items = [{ id: 'a' }, { id: 'b', disabled: true }, { id: 'c' }, { id: 'd', disabled: true }];

describe('moveFocus', () => {
  it('skips disabled items and loops', () => {
    expect(moveFocus(items, 'a', 'next')).toBe('c');
    expect(moveFocus(items, 'c', 'next')).toBe('a');
    expect(moveFocus(items, 'a', 'prev')).toBe('c');
    expect(moveFocus(items, 'c', 'next', false)).toBe('c');
    expect(moveFocus(items, null, 'next')).toBe('a');
    expect(moveFocus(items, null, 'prev')).toBe('c');
    expect(moveFocus(items, 'a', 'last')).toBe('c');
    expect(moveFocus([{ id: 'x', disabled: true }], null, 'first')).toBeNull();
  });
});

describe('keyIntent', () => {
  it('respects orientation', () => {
    expect(keyIntent({ key: 'ArrowDown' })).toEqual({ type: 'move', action: 'next' });
    expect(keyIntent({ key: 'ArrowRight' })).toBeNull();
    expect(keyIntent({ key: 'ArrowRight' }, 'horizontal')).toEqual({ type: 'move', action: 'next' });
    expect(keyIntent({ key: 'ArrowUp' }, 'horizontal')).toBeNull();
    expect(keyIntent({ key: 'ArrowLeft' }, 'both')).toEqual({ type: 'move', action: 'prev' });
    expect(keyIntent({ key: 'a', ctrlKey: true })).toEqual({ type: 'select-all' });
    expect(keyIntent({ key: 'a' })).toBeNull();
    expect(keyIntent({ key: 'ArrowDown', altKey: true })).toBeNull();
  });
});
