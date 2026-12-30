import { describe, expect, it } from 'vitest';
import { insertNeighbor } from './insert-neighbor';

describe('insert neighbor', () => {
    it('writes a reference stub and the relationship', () => {
        const next = insertNeighbor({ nodes: [{ 'unique-id': 'api' }], relationships: [] }, {
            nodeId: 'db', name: 'DB', nodeType: 'database', relationshipId: 'r1', definingPath: 'b.architecture.json', focusId: 'api',
        });
        expect(next.nodes).toHaveLength(2);
        expect(next.nodes?.[1]?.details).toEqual({ 'detailed-architecture': 'b.architecture.json' });
        expect(next.relationships?.[0]?.['unique-id']).toBe('r1');
    });

    it('skips a relationship id that is already in the file', () => {
        const next = insertNeighbor({
            nodes: [{ 'unique-id': 'api' }],
            relationships: [{ 'unique-id': 'r1' }],
        }, { nodeId: 'db', name: 'DB', nodeType: 'database', relationshipId: 'r1', definingPath: 'b.json', focusId: 'api' });
        expect(next.relationships).toHaveLength(1);
    });
});
