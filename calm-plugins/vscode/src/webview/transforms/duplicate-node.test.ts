import { describe, expect, it } from 'vitest';
import type { Edge, Node } from 'reactflow';
import { duplicateNode } from './duplicate-node';

const node = (id: string): Node => ({ id, position: { x: 0, y: 0 }, data: { calmId: id, label: id } });

describe('duplicateNode', () => {
    it('adds a node and no relationships when the checkbox is off', () => {
        const edges: Edge[] = [{ id: 'r', source: 'a', target: 'b', data: { calmVariant: 'connects' } }];
        const next = duplicateNode([node('a'), node('b')], edges, 'a', 'A copy', { x: 40, y: 10 }, false, '');
        expect(next.nodes).toHaveLength(3);
        expect(next.edges).toHaveLength(1);
        expect(next.nodes[2]!.position).toEqual({ x: 40, y: 10 });
    });

    it('copies a connects onto the new id and leaves the far node', () => {
        const edges: Edge[] = [{ id: 'r', source: 'a', target: 'b', data: { calmVariant: 'connects', calmRelId: 'r' } }];
        const next = duplicateNode([node('a'), node('b')], edges, 'a', 'a-copy', { x: 8, y: 8 }, true, '');
        const copied = next.edges.find((edge) => edge.id !== 'r')!;
        expect(copied.source).toBe('a-copy');
        expect(copied.target).toBe('b');
    });
});
