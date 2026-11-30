/** Framework-free navigation logic. No DOM access. */
export interface NavItem<K extends string = string> {
  id: K;
  disabled?: boolean;
}

export type Orientation = 'vertical' | 'horizontal' | 'both';
export type NavAction = 'next' | 'prev' | 'first' | 'last';

/** Deterministic: returns the id of the next enabled item, or null when none is enabled. */
export function moveFocus<K extends string>(items: readonly NavItem<K>[], current: K | null, action: NavAction, loop = true): K | null {
  const enabled = items.filter((i) => !i.disabled);
  if (enabled.length === 0) return null;
  if (action === 'first') return (enabled[0] as NavItem<K>).id;
  if (action === 'last') return (enabled[enabled.length - 1] as NavItem<K>).id;
  const start = current === null ? -1 : items.findIndex((i) => i.id === current);
  if (start === -1) return (action === 'next' ? enabled[0] : enabled[enabled.length - 1])!.id;
  const step = action === 'next' ? 1 : -1;
  for (let n = 1; n <= items.length; n++) {
    let idx = start + step * n;
    if (idx < 0 || idx >= items.length) {
      if (!loop) return current;
      idx = (idx + items.length) % items.length;
    }
    const item = items[idx] as NavItem<K>;
    if (!item.disabled) return item.id;
  }
  return current;
}

export interface KeyLike {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
}

export type KeyIntent = { type: 'move'; action: NavAction } | { type: 'activate' } | { type: 'select-all' } | { type: 'dismiss' };

/** Maps a key event to an intent following the WAI-ARIA APG listbox/tabs keyboard conventions. */
export function keyIntent(event: KeyLike, orientation: Orientation = 'vertical'): KeyIntent | null {
  const vertical = orientation !== 'horizontal';
  const horizontal = orientation !== 'vertical';
  if (event.altKey) return null;
  switch (event.key) {
    case 'ArrowDown':
      return vertical ? { type: 'move', action: 'next' } : null;
    case 'ArrowUp':
      return vertical ? { type: 'move', action: 'prev' } : null;
    case 'ArrowRight':
      return horizontal ? { type: 'move', action: 'next' } : null;
    case 'ArrowLeft':
      return horizontal ? { type: 'move', action: 'prev' } : null;
    case 'Home':
      return { type: 'move', action: 'first' };
    case 'End':
      return { type: 'move', action: 'last' };
    case ' ':
    case 'Enter':
      return { type: 'activate' };
    case 'Escape':
      return { type: 'dismiss' };
    case 'a':
    case 'A':
      return event.ctrlKey || event.metaKey ? { type: 'select-all' } : null;
    default:
      return null;
  }
}
