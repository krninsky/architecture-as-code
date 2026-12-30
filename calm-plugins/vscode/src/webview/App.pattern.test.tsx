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
vi.stubGlobal('acquireVsCodeApi', () => ({ postMessage: () => undefined, getState: () => undefined, setState: () => undefined }));

const { App } = await import('./App');
let root: Root;

beforeEach(() => {
    vi.useFakeTimers();
    (window as unknown as { __INITIAL_CALM_JSON__?: string }).__INITIAL_CALM_JSON__ = JSON.stringify({
        type: 'object',
        properties: {
            nodes: { prefixItems: [{ properties: { 'unique-id': { const: 'api' }, name: { const: 'API' }, 'node-type': { const: 'service' }, description: { const: 'api' } } }] },
            relationships: { prefixItems: [] },
        },
    });
    const el = document.body.appendChild(document.createElement('div'));
    act(() => { root = createRoot(el); root.render(<App />); });
    act(() => vi.runAllTimers());
});
afterEach(() => { act(() => root.unmount()); document.body.innerHTML = ''; vi.useRealTimers(); });

describe('App: pattern document', () => {
    it('shows the nodes of an opened pattern', () => {
        expect(flow.nodes.map((node) => node.id)).toContain('api');
    });
});
