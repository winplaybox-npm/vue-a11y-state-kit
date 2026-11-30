# vue-a11y-state-kit

[![CI](https://github.com/winplaybox-npm/vue-a11y-state-kit/actions/workflows/ci.yml/badge.svg)](https://github.com/winplaybox-npm/vue-a11y-state-kit/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/vue-a11y-state-kit.svg)](https://www.npmjs.com/package/vue-a11y-state-kit)

Headless Vue 3 composables for disclosure and selection (listbox) state: typed actions, ready-to-spread ARIA attributes and keyboard navigation that skips disabled items. No DOM rendering, no CSS, SSR-safe. Zero dependencies; Vue is a peer dependency.

| Vue | Status |
| --- | --- |
| 3.3 – 3.5 | supported (tested on 3.5) |
| 2.x | not supported |

## Install

```sh
npm install vue-a11y-state-kit
```

## Disclosure

```vue
<script setup lang="ts">
import { useDisclosure } from 'vue-a11y-state-kit';
const faq = useDisclosure({ id: 'faq-shipping' });
</script>

<template>
  <h3>
    <button type="button" v-bind="faq.triggerAttrs.value" @click="faq.toggle" @keydown="faq.onKeydown">
      How long does shipping take?
    </button>
  </h3>
  <div v-bind="faq.panelAttrs.value">3–5 business days.</div>
</template>
```

## Listbox selection

```vue
<script setup lang="ts">
import { useSelection } from 'vue-a11y-state-kit';

const items = [{ id: 'apple' }, { id: 'banana', disabled: true }, { id: 'cherry' }] as const;
const list = useSelection({ items: [...items], multiple: true, idPrefix: 'fruit-' });
</script>

<template>
  <span id="fruit-label">Fruits</span>
  <ul
    v-bind="list.containerAttrs.value"
    aria-labelledby="fruit-label"
    tabindex="0"
    @keydown="(e) => list.onKeydown(e) && e.preventDefault()"
  >
    <li v-for="item in items" :key="item.id" v-bind="list.itemAttrs(item.id)" @click="list.toggle(item.id)">
      {{ item.id }}
    </li>
  </ul>
</template>
```

Keyboard (WAI-ARIA APG listbox conventions): Arrow keys move (Up/Down for `vertical`, Left/Right for `horizontal`, all four for `both`), Home/End jump, Space/Enter toggle, Ctrl/⌘+A selects or clears all enabled items (multiple mode). Disabled items are skipped and cannot be selected; `loop: false` stops at the ends; `selectionFollowsFocus` selects while moving in single mode.

Focus: the composable tracks `activeId` and exposes `aria-activedescendant` plus a roving `tabindex`. It never touches the DOM. Use `onActiveChange(id)` to call `element.focus()` if you prefer roving focus over active-descendant.

## Controlled vs uncontrolled

Pass `open` / `selected` as a ref or getter to control the state.

- While the controlled source is not `undefined` it wins; actions only call `onUpdateOpen` / `onUpdateSelected` (wire them to your `v-model`).
- When it becomes `undefined` the composable is uncontrolled and continues from the last controlled value.
- `defaultOpen` / `defaultSelected` set the initial uncontrolled state.
- Updates are only emitted when the value actually changes.

## IDs and SSR

IDs are supplied by you (`id`, `idPrefix` + item ids) so server and client markup match. Importing and calling the composables never accesses `window` or `document`; watchers are tied to the component's effect scope and are cleaned up on unmount.

`vue-a11y-state-kit/core` exports the framework-free `moveFocus` and `keyIntent` helpers.

## Accessibility responsibility

These helpers produce state and ARIA attributes; they do **not** make a widget accessible on their own. You remain responsible for semantic markup (real `<button>`s, labels via `aria-labelledby`, visible focus styles), for choosing the correct pattern, and for testing with keyboards and assistive technology (NVDA, JAWS, VoiceOver, TalkBack). See the [WAI-ARIA Authoring Practices: Disclosure](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/) and [Listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/).

## License

MIT
