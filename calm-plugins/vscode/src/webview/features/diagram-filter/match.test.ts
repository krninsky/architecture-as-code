import { describe, expect, it } from 'vitest';
import type { Edge, Node } from 'reactflow';
import { computeFogMatchSet } from './match';

const node = (id: string, data: Record<string, unknown> = {}, parentId?: string): Node => ({
    id, position: { x: 0, y: 0 }, data, parentId,
});

describe('computeFogMatchSet', () => {
    const nodes = [
        node('api', { nodeType: 'service', metadata: { tier: 1 } }),
        node('db', { nodeType: 'database', metadata: { tier: 2 } }),
        node('other', { nodeType: 'system' }),
        node('child', { nodeType: 'system' }, 'api'),
    ];
    const edges: Edge[] = [{ id: 'e', source: 'api', target: 'db' }];

    it('keeps the focus and its neighbors, including containment', () => {
        expect([...computeFogMatchSet({ mode: 'neighbors' }, nodes, edges, 'api')!].sort()).toEqual(['api', 'child', 'db']);
    });

    it('matches nothing in neighbors mode when nothing is selected', () => {
        expect(computeFogMatchSet({ mode: 'neighbors' }, nodes, edges, null)?.size).toBe(0);
    });

    it('matches metadata and node type', () => {
        expect([...computeFogMatchSet({ mode: 'metadata', key: 'tier', value: '1' }, nodes, edges, null)!]).toEqual(['api']);
        expect([...computeFogMatchSet({ mode: 'type', nodeType: 'database' }, nodes, edges, null)!]).toEqual(['db']);
    });

    it('returns null when the filter is off', () => {
        expect(computeFogMatchSet({ mode: 'off' }, nodes, edges, 'api')).toBeNull();
    });
});
