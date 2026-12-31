import { describe, expect, it, vi } from 'vitest';
import { insertWorkspaceNode, type WorkspaceInsertSession } from './insert-workspace-node';

const payments = { path: '/ws/payments.architecture.json', uniqueId: 'payments-api', name: 'Payments', nodeType: 'service', description: 'Pay' };

function session(open: string, text: string, readonly = false): WorkspaceInsertSession & { posted: unknown[] } {
    const posted: unknown[] = [];
    return {
        posted,
        documentUri: () => ({ fsPath: open }),
        documentText: () => text,
        isReadonly: () => readonly,
        postWorkspaceNodeInsert: (stub) => { posted.push(stub); },
    };
}

describe('insert workspace node', () => {
    it('inserts the stub into the active canvas and leaves the source bytes unchanged', () => {
        const files = {
            '/ws/shop.architecture.json': '{"nodes":[{"unique-id":"shop"}],"relationships":[]}',
            '/ws/payments.architecture.json': '{"nodes":[{"unique-id":"payments-api","name":"Payments"}],"relationships":[]}',
        };
        const before = files['/ws/payments.architecture.json'];
        const canvas = session('/ws/shop.architecture.json', files['/ws/shop.architecture.json']);
        expect(insertWorkspaceNode(payments, { session: canvas, files, warn: vi.fn() })).toBe(true);
        expect(canvas.posted).toEqual([{
            uniqueId: 'payments-api', name: 'Payments', nodeType: 'service', description: 'Pay',
            definingPath: 'payments.architecture.json',
        }]);
        expect(files['/ws/payments.architecture.json']).toBe(before);
        expect(files['/ws/shop.architecture.json']).toBe('{"nodes":[{"unique-id":"shop"}],"relationships":[]}');
    });

    it('writes nothing when the unique-id is already in the open file', () => {
        const canvas = session('/ws/shop.architecture.json', '{"nodes":[{"unique-id":"payments-api"}]}');
        const warn = vi.fn();
        expect(insertWorkspaceNode(payments, { session: canvas, files: {}, warn })).toBe(false);
        expect(canvas.posted).toEqual([]);
        expect(warn).toHaveBeenCalledWith('unique-id already in the file');
    });

    it('writes nothing when no canvas is open', () => {
        const warn = vi.fn();
        expect(insertWorkspaceNode(payments, { files: {}, warn })).toBe(false);
        expect(warn).toHaveBeenCalledWith('Open a CALM Canvas to insert a workspace node.');
    });

    it('stores the defining path of a chain of two', () => {
        const files = {
            '/ws/shop.architecture.json': '{"nodes":[],"relationships":[]}',
            '/ws/mid.architecture.json': JSON.stringify({
                nodes: [{ 'unique-id': 'payments-api', details: { 'detailed-architecture': 'payments.architecture.json' } }],
            }),
            '/ws/payments.architecture.json': '{"nodes":[{"unique-id":"payments-api","name":"Payments"}]}',
        };
        const canvas = session('/ws/shop.architecture.json', files['/ws/shop.architecture.json']);
        insertWorkspaceNode({ ...payments, path: '/ws/mid.architecture.json' }, { session: canvas, files, warn: vi.fn() });
        expect(canvas.posted[0]).toMatchObject({ definingPath: 'payments.architecture.json' });
    });
});
