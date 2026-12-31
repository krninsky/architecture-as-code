import { describe, expect, it } from 'vitest';
import { dropWorkspaceNode, freeCanvasPosition } from './drop-workspace-node';

describe('drop workspace node', () => {
    it('writes a reference stub and refuses a colliding id', () => {
        const stub = { uniqueId: 'payments-api', name: 'Payments', nodeType: 'service', description: 'p', definingPath: 'payments.architecture.json' };
        const next = dropWorkspaceNode({ nodes: [] }, stub);
        expect(next.arch.nodes?.[0]?.details).toEqual({ 'detailed-architecture': 'payments.architecture.json' });
        const refused = dropWorkspaceNode(next.arch, stub);
        expect(refused.refused).toContain('already');
        expect(refused.arch.nodes).toHaveLength(1);
    });

    it('offsets a free position when the centre is occupied', () => {
        expect(freeCanvasPosition([{ position: { x: 100, y: 80 } }], { x: 100, y: 80 })).toEqual({ x: 140, y: 120 });
        expect(freeCanvasPosition([], { x: 10.4, y: 20.6 })).toEqual({ x: 10, y: 21 });
    });
});
