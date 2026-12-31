// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { Node } from 'reactflow';

type FlowProps = { nodes: Node[]; onNodesChange?: (changes: unknown[]) => void };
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
const posted: { type: string; json?: string; base?: string; requestId?: string }[] = [];
vi.stubGlobal('acquireVsCodeApi', () => ({ postMessage: (m: { type: string }) => posted.push(m), getState: () => undefined, setState: () => undefined }));

const { App } = await import('./App');
let root: Root;
const node = (id: string) => ({ 'unique-id': id, 'node-type': 'system', name: id, description: id });

beforeEach(() => {
    vi.useFakeTimers();
    posted.length = 0;
    (window as unknown as { __INITIAL_CALM_JSON__?: string }).__INITIAL_CALM_JSON__ = JSON.stringify({
        nodes: [node('a'), node('b'), node('c')],
        relationships: [],
        metadata: { _layout: { a: { x: 10, y: 5 }, b: { x: 40, y: 30 }, c: { x: 80, y: 12 } } },
    });
    const el = document.body.appendChild(document.createElement('div'));
    act(() => { root = createRoot(el); root.render(<App />); });
    act(() => vi.runAllTimers());
    const request = posted.find((m) => m.type === 'requestSchemas');
    act(() => { window.dispatchEvent(new MessageEvent('message', { data: { type: 'schemasResult', requestId: request?.requestId, localSchemas: [] } })); });
    act(() => vi.runAllTimers());
    posted.length = 0;
});
afterEach(() => { act(() => root.unmount()); document.body.innerHTML = ''; vi.useRealTimers(); });

describe('App: align selection', () => {
    it('aligns left and one undo restores every position', () => {
        const before = Object.fromEntries(flow.nodes.map((n) => [n.id, { ...n.position }]));
        act(() => flow.onNodesChange?.([
            { id: 'a', type: 'select', selected: true },
            { id: 'b', type: 'select', selected: true },
            { id: 'c', type: 'select', selected: true },
        ]));
        expect(flow.nodes.filter((n) => n.selected).map((n) => n.id)).toEqual(['a', 'b', 'c']);
        expect([...document.querySelectorAll('button')].map((b) => b.getAttribute('aria-label'))).toContain('Align left');
        act(() => document.querySelector<HTMLButtonElement>('button[aria-label="Align left"]')!.click());
        act(() => vi.runAllTimers());
        expect(flow.nodes.map((n) => n.position.x)).toEqual([10, 10, 10]);
        const changes = posted.filter((m) => m.type === 'canvasChanged');
        const change = changes[0]!;
        const layout = JSON.parse(change.json!).metadata._layout;
        expect([layout.a.x, layout.b.x, layout.c.x]).toEqual([10, 10, 10]);
        act(() => { window.dispatchEvent(new MessageEvent('message', { data: { type: 'modelUpdated', json: change.base, source: 'text-editor' } })); });
        act(() => vi.runAllTimers());
        expect(Object.fromEntries(flow.nodes.map((n) => [n.id, n.position]))).toEqual(before);
    });
});
