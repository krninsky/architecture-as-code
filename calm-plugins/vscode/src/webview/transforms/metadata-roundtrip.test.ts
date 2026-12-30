import { describe, expect, it } from 'vitest';
import { applyCanvasEdit } from './document-edit';

describe('metadata document edit', () => {
    it('writes a schema field and leaves an unknown key and formatting', () => {
        const before = { nodes: [{ 'unique-id': 'a', metadata: { tier: 'gold', owner: 'team' } }] };
        const after = { nodes: [{ 'unique-id': 'a', metadata: { tier: 'silver', owner: 'team' } }] };
        const text = '{\n  "nodes": [\n    { "unique-id": "a", "metadata": { "tier": "gold", "owner": "team" } }\n  ]\n}\n';
        const next = applyCanvasEdit(text, before, after);
        expect(next).toContain('"tier": "silver"');
        expect(next).toContain('"owner": "team"');
        expect(next.startsWith('{\n')).toBe(true);
    });
});
