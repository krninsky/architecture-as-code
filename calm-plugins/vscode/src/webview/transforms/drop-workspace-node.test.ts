import { describe, expect, it } from 'vitest';
import { dropWorkspaceNode } from './drop-workspace-node';

describe('drop workspace node', () => {
    it('writes a reference stub and refuses a colliding id', () => {
        const stub = { uniqueId: 'payments-api', name: 'Payments', nodeType: 'service', description: 'p', definingPath: 'payments.architecture.json' };
        const next = dropWorkspaceNode({ nodes: [] }, stub);
        expect(next.arch.nodes?.[0]?.details).toEqual({ 'detailed-architecture': 'payments.architecture.json' });
        const refused = dropWorkspaceNode(next.arch, stub);
        expect(refused.refused).toContain('already');
        expect(refused.arch.nodes).toHaveLength(1);
    });
});
