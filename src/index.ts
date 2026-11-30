import { computed, ref, toValue, watch, type ComputedRef, type MaybeRefOrGetter, type Ref } from 'vue';
import { keyIntent, moveFocus, type NavItem, type Orientation } from './core.js';

export * from './core.js';

/**
 * Controlled/uncontrolled resolution shared by all composables.
 * When the controlled source returns a value other than `undefined` it wins and actions only emit updates.
 * When it returns `undefined` the composable is uncontrolled; the internal state starts from the last
 * controlled value (or the default), so switching modes never jumps.
 */
function useControllable<T>(controlled: MaybeRefOrGetter<T | undefined> | undefined, initial: T, onUpdate?: (value: T) => void) {
  const internal = ref(initial) as Ref<T>;
  const read = () => (controlled === undefined ? undefined : toValue(controlled));
  watch(read, (v) => {
    if (v !== undefined) internal.value = v;
  }, { immediate: true });
  const value = computed<T>(() => {
    const c = read();
    return c !== undefined ? c : internal.value;
  });
  const isControlled = computed(() => read() !== undefined);
  const set = (next: T) => {
    if (Object.is(next, value.value)) return;
    if (!isControlled.value) internal.value = next;
    onUpdate?.(next);
  };
  return { value, set, isControlled };
}

// ---------------- Disclosure ----------------

export interface DisclosureOptions {
  /** Caller-supplied stable id of the panel (required for SSR-safe, deterministic ARIA wiring). */
  id: string;
  /** Controlled open state. `undefined` means uncontrolled. */
  open?: MaybeRefOrGetter<boolean | undefined>;
  defaultOpen?: boolean;
  disabled?: MaybeRefOrGetter<boolean | undefined>;
  onUpdateOpen?: (open: boolean) => void;
}

export interface Disclosure {
  isOpen: ComputedRef<boolean>;
  open(): void;
  close(): void;
  toggle(): void;
  /** Spread on the trigger `<button>`. */
  triggerAttrs: ComputedRef<{ 'aria-expanded': 'true' | 'false'; 'aria-controls': string; 'aria-disabled'?: 'true' }>;
  /** Spread on the panel. */
  panelAttrs: ComputedRef<{ id: string; hidden: boolean }>;
  /** Escape closes. Returns true when handled. */
  onKeydown(event: KeyboardEvent | { key: string }): boolean;
}

export function useDisclosure(options: DisclosureOptions): Disclosure {
  const state = useControllable(options.open, options.defaultOpen ?? false, options.onUpdateOpen);
  const disabled = computed(() => toValue(options.disabled) ?? false);
  const set = (v: boolean) => {
    if (!disabled.value) state.set(v);
  };
  return {
    isOpen: state.value,
    open: () => set(true),
    close: () => set(false),
    toggle: () => set(!state.value.value),
    triggerAttrs: computed(() => ({
      'aria-expanded': state.value.value ? 'true' : 'false',
      'aria-controls': options.id,
      ...(disabled.value ? { 'aria-disabled': 'true' as const } : {}),
    })),
    panelAttrs: computed(() => ({ id: options.id, hidden: !state.value.value })),
    onKeydown(event) {
      if (event.key === 'Escape' && state.value.value) {
        set(false);
        return true;
      }
      return false;
    },
  };
}

// ---------------- Selection ----------------

export interface SelectionOptions<K extends string> {
  /** Items in display order. Ids must be stable and unique; they are used as DOM ids (optionally prefixed). */
  items: MaybeRefOrGetter<readonly NavItem<K>[]>;
  multiple?: boolean;
  /** Controlled selection. `undefined` means uncontrolled. */
  selected?: MaybeRefOrGetter<readonly K[] | undefined>;
  defaultSelected?: readonly K[];
  onUpdateSelected?: (selected: K[]) => void;
  orientation?: Orientation;
  /** Wrap from last to first item. Default true. */
  loop?: boolean;
  /** Single mode: moving focus also selects. Default false. */
  selectionFollowsFocus?: boolean;
  /** Prefix for generated element ids, e.g. 'fruit-'. Default ''. */
  idPrefix?: string;
  /** Called when the active (focused) item changes so the caller can move DOM focus. */
  onActiveChange?: (id: K | null) => void;
}

export interface Selection<K extends string> {
  selected: ComputedRef<K[]>;
  activeId: Readonly<Ref<K | null>>;
  isSelected(id: K): boolean;
  isDisabled(id: K): boolean;
  select(id: K): void;
  deselect(id: K): void;
  toggle(id: K): void;
  selectAll(): void;
  clear(): void;
  setActive(id: K | null): void;
  /** Returns true when the key was handled (call preventDefault then). */
  onKeydown(event: KeyboardEvent | { key: string; ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean; altKey?: boolean }): boolean;
  containerAttrs: ComputedRef<{ role: 'listbox'; 'aria-multiselectable'?: 'true'; 'aria-orientation': 'vertical' | 'horizontal'; 'aria-activedescendant'?: string }>;
  itemAttrs(id: K): { id: string; role: 'option'; 'aria-selected': 'true' | 'false'; 'aria-disabled'?: 'true'; tabindex: 0 | -1 };
}

export function useSelection<K extends string>(options: SelectionOptions<K>): Selection<K> {
  const items = computed(() => toValue(options.items));
  const multiple = options.multiple ?? false;
  const state = useControllable<readonly K[]>(options.selected, options.defaultSelected ?? [], (v) => options.onUpdateSelected?.([...v]));
  const enabled = (id: K) => items.value.some((i) => i.id === id && !i.disabled);
  const selected = computed(() => state.value.value.filter((id) => items.value.some((i) => i.id === id)));
  const activeId = ref<K | null>(null) as Ref<K | null>;

  // Keep the active item valid when items change (e.g. it became disabled or was removed).
  watch(items, (list) => {
    if (activeId.value !== null && !list.some((i) => i.id === activeId.value && !i.disabled)) setActive(moveFocus(list, null, 'first'));
  });

  function setActive(id: K | null) {
    if (id !== null && !enabled(id)) return;
    if (activeId.value === id) return;
    activeId.value = id;
    options.onActiveChange?.(id);
  }
  const commit = (next: K[]) => state.set(next);
  const select = (id: K) => {
    if (!enabled(id)) return;
    if (multiple) {
      if (!selected.value.includes(id)) commit([...selected.value, id]);
    } else if (!(selected.value.length === 1 && selected.value[0] === id)) commit([id]);
  };
  const deselect = (id: K) => {
    if (enabled(id) && selected.value.includes(id)) commit(selected.value.filter((x) => x !== id));
  };
  const toggle = (id: K) => (selected.value.includes(id) ? (multiple ? deselect(id) : undefined) : select(id));

  const orientation = options.orientation ?? 'vertical';
  const prefix = options.idPrefix ?? '';

  return {
    selected,
    activeId,
    isSelected: (id) => selected.value.includes(id),
    isDisabled: (id) => !enabled(id),
    select,
    deselect,
    toggle,
    selectAll: () => {
      if (!multiple) return;
      const keepDisabled = selected.value.filter((id) => !enabled(id));
      commit([...keepDisabled, ...items.value.filter((i) => !i.disabled).map((i) => i.id)]);
    },
    clear: () => {
      const keepDisabled = selected.value.filter((id) => !enabled(id));
      if (keepDisabled.length !== selected.value.length) commit(keepDisabled);
    },
    setActive,
    onKeydown(event) {
      const intent = keyIntent(event, orientation);
      if (!intent) return false;
      if (intent.type === 'move') {
        const next = moveFocus(items.value, activeId.value, intent.action, options.loop ?? true);
        setActive(next);
        if (next !== null && !multiple && options.selectionFollowsFocus) select(next);
        return true;
      }
      if (intent.type === 'activate') {
        if (activeId.value === null) return false;
        toggle(activeId.value);
        return true;
      }
      if (intent.type === 'select-all' && multiple) {
        const all = items.value.filter((i) => !i.disabled).map((i) => i.id);
        if (all.every((id) => selected.value.includes(id))) commit(selected.value.filter((id) => !all.includes(id)));
        else commit([...new Set([...selected.value, ...all])]);
        return true;
      }
      return false;
    },
    containerAttrs: computed(() => ({
      role: 'listbox' as const,
      ...(multiple ? { 'aria-multiselectable': 'true' as const } : {}),
      'aria-orientation': orientation === 'horizontal' ? 'horizontal' : 'vertical',
      ...(activeId.value !== null ? { 'aria-activedescendant': prefix + activeId.value } : {}),
    })),
    itemAttrs: (id) => {
      const isEnabled = enabled(id);
      const first = moveFocus(items.value, null, 'first');
      const tabTarget = activeId.value ?? selected.value.find(enabled) ?? first;
      return {
        id: prefix + id,
        role: 'option',
        'aria-selected': selected.value.includes(id) ? 'true' : 'false',
        ...(isEnabled ? {} : { 'aria-disabled': 'true' as const }),
        tabindex: tabTarget === id ? 0 : -1,
      };
    },
  };
}
