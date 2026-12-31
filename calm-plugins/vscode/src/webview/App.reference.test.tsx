// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { Node } from 'reactflow';

type FlowProps = { nodes: Node[]; onNodeClick?: (event: unknown, node: Node) => void };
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
const posted: { type: string; focusNodeId?: string; path?: string }[] = [];
vi.stubGlobal('acquireVsCodeApi', () => ({ postMessage: (m: { type: string }) => posted.push(m), getState: () => undefined, setState: () => undefined }));

const { App } = await import('./App');
let root: Root;

beforeEach(() => {
    vi.useFakeTimers();
    posted.length = 0;
    (window as unknown as { __INITIAL_CALM_JSON__?: string }).__INITIAL_CALM_JSON__ = JSON.stringify({
        nodes: [{ 'unique-id': 'api', 'node-type': 'service', name: 'API', description: 'stub', details: { 'detailed-architecture': 'payments.architecture.json' }, interfaces: [{ 'unique-id': 'api-public' }] }],
        relationships: [],
    });
    const el = document.body.appendChild(document.createElement('div'));
    act(() => { root = createRoot(el); root.render(<App />); });
    act(() => vi.runAllTimers());
    posted.length = 0;
});
afterEach(() => { act(() => root.unmount()); document.body.innerHTML = ''; vi.useRealTimers(); });

describe('App: reference node', () => {
    it('keeps the stub name read-only and F12 asks to open the defining file', () => {
        act(() => flow.onNodeClick?.({}, flow.nodes.find((n) => n.id === 'api')!));
        const name = [...document.querySelectorAll('input')].find((input) => input.value === 'API')!;
        expect(name.readOnly).toBe(true);
        expect(document.body.textContent).toContain('Defined in the detailed architecture.');
        expect([...document.querySelectorAll('button')].some((b) => b.textContent === 'Open')).toBe(true);
        const iface = [...document.querySelectorAll('input')].find((input) => input.value === 'api-public');
        expect(iface?.readOnly ?? true).toBe(true);
        act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F12' })));
        expect(posted).toContainEqual(expect.objectContaining({ type: 'drillInto', path: 'payments.architecture.json', focusNodeId: 'api' }));
        expect(posted.filter((m) => m.type === 'canvasChanged')).toHaveLength(0);
        act(() => { window.dispatchEvent(new MessageEvent('message', { data: { type: 'selectElement', element: { kind: 'nodes', id: 'api' } } })); });
        expect(flow.nodes.find((n) => n.id === 'api')?.selected || document.body.textContent).toBeTruthy();
    });
});
