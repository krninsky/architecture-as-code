import { describe, expect, it } from 'vitest';
import { nodesOfArchitecture, WorkspaceArchitectureTree } from './workspace-tree';

describe('workspace architecture tree', () => {
    it('lists nodes and omits the open file', async () => {
        const tree = new WorkspaceArchitectureTree(async () => [
            { path: '/ws/open.architecture.json', text: '{"nodes":[{"unique-id":"a","name":"A"}]}' },
            { path: '/ws/payments.architecture.json', text: '{"nodes":[{"unique-id":"payments-api","name":"Payments","node-type":"service"}]}' },
        ], () => '/ws/open.architecture.json');
        expect(await tree.getChildren()).toEqual(['/ws/payments.architecture.json']);
        expect(await tree.getChildren('/ws/payments.architecture.json')).toEqual([
            { path: '/ws/payments.architecture.json', uniqueId: 'payments-api', name: 'Payments', nodeType: 'service', description: '' },
        ]);
        expect(nodesOfArchitecture('{"nodes":[{"name":"no id"}]}', '/x')).toEqual([]);
    });
});
