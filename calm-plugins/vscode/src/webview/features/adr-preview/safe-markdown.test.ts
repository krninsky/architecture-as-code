import { describe, expect, it } from 'vitest';
import { renderSafeMarkdown } from './safe-markdown';

describe('safe markdown', () => {
    it('renders headings, lists, tables, and escaped HTML', () => {
        const nodes = renderSafeMarkdown('# Title\n- one\n| A | B |\n| --- | --- |\n| 1 | 2 |\n<script>x</script>\npipe \\| stay');
        expect(nodes[0]).toEqual({ kind: 'heading', level: 1, text: 'Title' });
        expect(nodes[1]).toEqual({ kind: 'list', items: ['one'] });
        expect(nodes[2]).toMatchObject({ kind: 'table', rows: [['A', 'B'], ['1', '2']] });
        expect(nodes.some((node) => node.kind === 'paragraph' && node.text.includes('&lt;script&gt;'))).toBe(true);
        expect(nodes.some((node) => node.kind === 'paragraph' && node.text.includes('pipe | stay'))).toBe(true);
    });
});
