// Runs in the node environment: no window/document.
import { createSSRApp, defineComponent, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { describe, expect, it } from 'vitest';

describe('SSR', () => {
  it('imports and renders without browser globals', async () => {
    expect(typeof (globalThis as { window?: unknown }).window).toBe('undefined');
    const { useDisclosure, useSelection } = await import('../src/index.js');
    const App = defineComponent({
      setup() {
        const d = useDisclosure({ id: 'p', defaultOpen: true });
        const s = useSelection({ items: [{ id: 'x' }, { id: 'y' }], defaultSelected: ['y'] });
        return () => h('div', [h('button', d.triggerAttrs.value), h('ul', s.containerAttrs.value, [h('li', s.itemAttrs('x')), h('li', s.itemAttrs('y'))])]);
      },
    });
    const html = await renderToString(createSSRApp(App));
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain('id="y" role="option" aria-selected="true" tabindex="0"');
  });
});
