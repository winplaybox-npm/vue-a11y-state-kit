// @vitest-environment jsdom
import { mount } from '@vue/test-utils';
import { defineComponent, effectScope, h, nextTick, ref } from 'vue';
import { describe, expect, it, vi } from 'vitest';
import { useDisclosure, useSelection } from '../src/index.js';

const fruits = () => [{ id: 'apple' }, { id: 'banana', disabled: true }, { id: 'cherry' }];

describe('useDisclosure', () => {
  it('uncontrolled: toggles and exposes ARIA attributes', () => {
    const scope = effectScope();
    const d = scope.run(() => useDisclosure({ id: 'panel-1' }))!;
    expect(d.triggerAttrs.value).toEqual({ 'aria-expanded': 'false', 'aria-controls': 'panel-1' });
    d.toggle();
    expect(d.isOpen.value).toBe(true);
    expect(d.panelAttrs.value).toEqual({ id: 'panel-1', hidden: false });
    expect(d.onKeydown({ key: 'Escape' })).toBe(true);
    expect(d.isOpen.value).toBe(false);
    expect(d.onKeydown({ key: 'Escape' })).toBe(false);
    scope.stop();
  });

  it('controlled: actions emit updates only; switching to uncontrolled keeps the last value', async () => {
    const open = ref<boolean | undefined>(true);
    const onUpdateOpen = vi.fn();
    const scope = effectScope();
    const d = scope.run(() => useDisclosure({ id: 'p', open, onUpdateOpen }))!;
    d.close();
    expect(onUpdateOpen).toHaveBeenCalledWith(false);
    expect(d.isOpen.value).toBe(true);
    open.value = false;
    await nextTick();
    expect(d.isOpen.value).toBe(false);
    open.value = undefined;
    await nextTick();
    expect(d.isOpen.value).toBe(false);
    d.open();
    expect(d.isOpen.value).toBe(true);
    scope.stop();
  });

  it('disabled blocks changes', () => {
    const scope = effectScope();
    const d = scope.run(() => useDisclosure({ id: 'p', disabled: true }))!;
    d.open();
    expect(d.isOpen.value).toBe(false);
    expect(d.triggerAttrs.value['aria-disabled']).toBe('true');
    scope.stop();
  });
});

describe('useSelection', () => {
  it('single selection with keyboard skipping disabled items', () => {
    const scope = effectScope();
    const onActiveChange = vi.fn();
    const s = scope.run(() => useSelection({ items: fruits(), idPrefix: 'f-', onActiveChange }))!;
    expect(s.onKeydown({ key: 'ArrowDown' })).toBe(true);
    expect(s.activeId.value).toBe('apple');
    s.onKeydown({ key: 'ArrowDown' });
    expect(s.activeId.value).toBe('cherry');
    s.onKeydown({ key: ' ' });
    expect(s.selected.value).toEqual(['cherry']);
    s.onKeydown({ key: 'Home' });
    s.onKeydown({ key: 'Enter' });
    expect(s.selected.value).toEqual(['apple']);
    s.select('banana');
    expect(s.selected.value).toEqual(['apple']);
    expect(s.itemAttrs('banana')).toEqual({ id: 'f-banana', role: 'option', 'aria-selected': 'false', 'aria-disabled': 'true', tabindex: -1 });
    expect(s.itemAttrs('apple')).toMatchObject({ 'aria-selected': 'true', tabindex: 0 });
    expect(s.containerAttrs.value).toEqual({ role: 'listbox', 'aria-orientation': 'vertical', 'aria-activedescendant': 'f-apple' });
    expect(onActiveChange.mock.calls.map((c) => c[0])).toEqual(['apple', 'cherry', 'apple']);
    expect(s.onKeydown({ key: 'x' })).toBe(false);
    scope.stop();
  });

  it('selectionFollowsFocus and horizontal orientation', () => {
    const scope = effectScope();
    const s = scope.run(() => useSelection({ items: fruits(), orientation: 'horizontal', selectionFollowsFocus: true }))!;
    expect(s.onKeydown({ key: 'ArrowDown' })).toBe(false);
    s.onKeydown({ key: 'ArrowRight' });
    s.onKeydown({ key: 'ArrowRight' });
    expect(s.selected.value).toEqual(['cherry']);
    scope.stop();
  });

  it('multiple selection, select-all and clear never touch disabled items', () => {
    const scope = effectScope();
    const s = scope.run(() => useSelection({ items: fruits(), multiple: true, defaultSelected: ['banana'] }))!;
    s.toggle('apple');
    s.toggle('cherry');
    s.toggle('apple');
    expect(s.selected.value).toEqual(['banana', 'cherry']);
    s.onKeydown({ key: 'a', ctrlKey: true });
    expect([...s.selected.value].sort()).toEqual(['apple', 'banana', 'cherry']);
    s.onKeydown({ key: 'a', metaKey: true });
    expect(s.selected.value).toEqual(['banana']);
    s.selectAll();
    s.clear();
    expect(s.selected.value).toEqual(['banana']);
    expect(s.containerAttrs.value['aria-multiselectable']).toBe('true');
    scope.stop();
  });

  it('controlled selection emits updates and follows the source', async () => {
    const selected = ref<string[] | undefined>(['apple']);
    const onUpdateSelected = vi.fn((v: string[]) => (selected.value = v));
    const scope = effectScope();
    const s = scope.run(() => useSelection({ items: fruits(), selected, onUpdateSelected }))!;
    s.select('cherry');
    expect(onUpdateSelected).toHaveBeenCalledWith(['cherry']);
    expect(s.selected.value).toEqual(['cherry']);
    s.select('cherry');
    expect(onUpdateSelected).toHaveBeenCalledTimes(1);
    scope.stop();
  });

  it('moves active item when it becomes disabled', async () => {
    const items = ref([{ id: 'a', disabled: false }, { id: 'b', disabled: false }]);
    const scope = effectScope();
    const s = scope.run(() => useSelection({ items }))!;
    s.setActive('b');
    items.value = [{ id: 'a', disabled: false }, { id: 'b', disabled: true }];
    await nextTick();
    expect(s.activeId.value).toBe('a');
    scope.stop();
  });
});

describe('component integration', () => {
  const Listbox = defineComponent({
    emits: ['update'],
    setup(_, { emit }) {
      const s = useSelection({ items: fruits(), multiple: true, idPrefix: 'opt-', onUpdateSelected: (v) => emit('update', v) });
      return () =>
        h(
          'ul',
          { ...s.containerAttrs.value, tabindex: 0, onKeydown: (e: KeyboardEvent) => s.onKeydown(e) && e.preventDefault() },
          fruits().map((f) => h('li', { ...s.itemAttrs(f.id as 'apple'), onClick: () => s.toggle(f.id as 'apple') }, f.id)),
        );
    },
  });

  it('renders attributes, handles keys and cleans up on unmount', async () => {
    const w = mount(Listbox);
    await w.find('ul').trigger('keydown', { key: 'End' });
    await w.find('ul').trigger('keydown', { key: ' ' });
    expect(w.emitted('update')).toEqual([[['cherry']]]);
    expect(w.find('#opt-cherry').attributes('aria-selected')).toBe('true');
    expect(w.find('ul').attributes('aria-activedescendant')).toBe('opt-cherry');
    await w.find('#opt-banana').trigger('click');
    expect(w.emitted('update')).toHaveLength(1);
    w.unmount();
    expect(w.vm).toBeDefined();
  });

  it('disclosure in a component', async () => {
    const C = defineComponent({
      setup() {
        const d = useDisclosure({ id: 'faq-1' });
        return () => h('div', [h('button', { ...d.triggerAttrs.value, onClick: d.toggle }, 'Q'), h('div', d.panelAttrs.value, 'A')]);
      },
    });
    const w = mount(C);
    expect(w.find('#faq-1').attributes('hidden')).toBeDefined();
    await w.find('button').trigger('click');
    expect(w.find('button').attributes('aria-expanded')).toBe('true');
    expect(w.find('#faq-1').attributes('hidden')).toBeUndefined();
    w.unmount();
  });
});
