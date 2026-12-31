import { describe, expect, it } from 'vitest';
import { flowToCalm, setLastParsedArch } from './calm-editor-transformer';
import { parseCALMData } from './calm-parser';

const arch = {
    nodes: ['platform', 'worker', 'api'].map((id) => ({ 'unique-id': id, 'node-type': 'system', name: id, description: id })),
    relationships: [
        { 'unique-id': 'first', 'relationship-type': { 'composed-of': { container: 'platform', nodes: ['worker'] } } },
        { 'unique-id': 'second', 'relationship-type': { 'composed-of': { container: 'platform', nodes: ['api'] } } },
    ],
};

describe('two composed-of relationships', () => {
    it('keeps both when another node moves', () => {
        setLastParsedArch(arch);
        const parsed = parseCALMData(arch);
        const moved = parsed.nodes.map((node) => node.id === 'platform' ? { ...node, position: { x: 8, y: 8 } } : node);
        const ids = flowToCalm(moved, parsed.edges).relationships?.map((rel) => rel['unique-id']);
        expect(ids).toEqual(['first', 'second']);
    });

    it('writes one relationship with the first id after a membership change', () => {
        setLastParsedArch(arch);
        const parsed = parseCALMData(arch);
        const nodes = parsed.nodes.map((node) => node.id === 'api' ? { ...node, parentId: undefined } : node);
        const written = flowToCalm(nodes, parsed.edges).relationships ?? [];
        expect(written).toHaveLength(1);
        expect(written[0]?.['unique-id']).toBe('first');
        expect((written[0]?.['relationship-type'] as { 'composed-of': { nodes: string[] } })['composed-of'].nodes).toEqual(['worker']);
    });
});
