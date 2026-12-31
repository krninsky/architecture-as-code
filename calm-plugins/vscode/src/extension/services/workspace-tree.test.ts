import { describe, expect, it } from 'vitest';
import { nodesOfArchitecture, WorkspaceArchitectureTree, WorkspaceNodeDrag, workspaceNodePayload } from './workspace-tree';
import * as vscode from 'vscode';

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
        expect(tree.getTreeItem('/ws/payments.architecture.json').contextValue).toBe('workspaceFile');
        expect(tree.getTreeItem({ path: '/ws/payments.architecture.json', uniqueId: 'payments-api', name: 'Payments', nodeType: 'service', description: '' }).contextValue).toBe('workspaceNode');
    });

    it('puts the node payload on the drag', () => {
        const node = { path: '/ws/payments.architecture.json', uniqueId: 'payments-api', name: 'Payments', nodeType: 'service', description: 'p' };
        const stored = new Map<string, { value: string }>();
        const drag = new WorkspaceNodeDrag();
        drag.handleDrag([node], { set: (type: string, item: { value: string }) => stored.set(type, item) } as unknown as vscode.DataTransfer);
        expect(stored.get('application/calm-workspace-node')?.value).toBe(workspaceNodePayload(node));
    });
});
