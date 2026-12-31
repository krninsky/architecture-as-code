// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { Node } from 'reactflow';

type FlowProps = { nodes: Node[] };
let flow: FlowProps;
vi.mock('reactflow', async () => {
    const actual = await vi.importActual<typeof import('reactflow')>('reactflow');
    return {
        ...actual, __esModule: true,
        default: (props: FlowProps) => { flow = props; return null; },
        Background: () => null, Controls: () => null, MiniMap: () => null,
        useReactFlow: () => ({ getNodes: () => flow?.nodes ?? [], screenToFlowPosition: (p: { x: number; y: number }) => p, fitView: () => undefined }),
    };
});
vi.mock('html-to-image', () => ({ toSvg: vi.fn() }));
const posted: { type: string; json?: string }[] = [];
vi.stubGlobal('acquireVsCodeApi', () => ({ postMessage: (m: { type: string }) => posted.push(m), getState: () => undefined, setState: () => undefined }));

const { App } = await import('./App');
let root: Root;
const arch = {
    $schema: 'https://calm.finos.org/release/1.4/meta/calm.json',
    nodes: [{ 'unique-id': 'shop', 'node-type': 'system', name: 'Shop', description: 'Shop' }],
    relationships: [],
};

beforeEach(() => {
    vi.useFakeTimers();
    posted.length = 0;
    (window as unknown as { __INITIAL_CALM_JSON__?: string }).__INITIAL_CALM_JSON__ = JSON.stringify(arch);
    const el = document.body.appendChild(document.createElement('div'));
    act(() => { root = createRoot(el); root.render(<App />); });
    act(() => vi.runAllTimers());
    posted.length = 0;
});
afterEach(() => {
    act(() => root.unmount());
    document.body.innerHTML = '';
    vi.useRealTimers();
});

const insert = (uniqueId: string) => act(() => {
    window.dispatchEvent(new MessageEvent('message', { data: {
        type: 'insertWorkspaceNode',
        stub: { uniqueId, name: 'Payments', nodeType: 'service', description: 'Pay', definingPath: 'payments.architecture.json' },
    } }));
});

describe('App: insert workspace node', () => {
    it('writes the reference stub through the canvas document', () => {
        insert('payments-api');
        act(() => vi.runAllTimers());
        const changed = posted.find((m) => m.type === 'canvasChanged');
        expect(changed?.json).toBeTruthy();
        const next = JSON.parse(changed!.json!);
        expect(next.nodes.find((node: { 'unique-id': string }) => node['unique-id'] === 'payments-api')).toMatchObject({
            name: 'Payments',
            details: { 'detailed-architecture': 'payments.architecture.json' },
        });
        expect(flow.nodes.map((node) => node.id)).toContain('payments-api');
    });

    it('writes nothing when the unique-id is already on the canvas', () => {
        insert('shop');
        act(() => vi.runAllTimers());
        expect(posted.filter((m) => m.type === 'canvasChanged')).toHaveLength(0);
    });
});
