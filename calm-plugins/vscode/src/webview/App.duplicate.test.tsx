// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { Node } from 'reactflow';

type FlowProps = {
    nodes: Node[];
    onNodeDragStart: (event: unknown, node: Node, dragged: Node[]) => void;
    onNodeDragStop: (event: unknown, node: Node, dragged: Node[]) => void;
};
let flow: FlowProps;
const dragging = (callback: FlowProps['onNodeDragStop']) => (event: unknown, node: Node) => callback(event, node, [node]);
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
const node = (id: string) => ({ 'unique-id': id, 'node-type': 'system', name: id, description: id });

beforeEach(() => {
    vi.useFakeTimers();
    posted.length = 0;
    sessionStorage.clear();
    (window as unknown as { __INITIAL_CALM_JSON__?: string }).__INITIAL_CALM_JSON__ = JSON.stringify({
        nodes: [node('a'), node('b')],
        relationships: [{ 'unique-id': 'r', 'relationship-type': { connects: { source: { node: 'a' }, destination: { node: 'b' } } } }],
    });
    const el = document.body.appendChild(document.createElement('div'));
    act(() => { root = createRoot(el); root.render(<App />); });
    act(() => vi.runAllTimers());
    posted.length = 0;
});
afterEach(() => { act(() => root.unmount()); document.body.innerHTML = ''; vi.useRealTimers(); });

describe('App: duplicate node', () => {
    const ctrlDrag = () => {
        const source = flow.nodes.find((n) => n.id === 'a')!;
        const start = { clientX: source.position.x, clientY: source.position.y };
        act(() => dragging(flow.onNodeDragStart)(start, source));
        const moved = { ...source, position: { x: source.position.x + 80, y: source.position.y + 20 } };
        act(() => dragging(flow.onNodeDragStop)({ ...start, ctrlKey: true }, moved));
        act(() => vi.runAllTimers());
    };

    it('opens the dialog, restores the original, and cancel writes nothing', () => {
        const start = { ...flow.nodes.find((n) => n.id === 'a')!.position };
        ctrlDrag();
        expect(document.querySelector('[aria-label="Duplicate node"]')).not.toBeNull();
        expect(flow.nodes.find((n) => n.id === 'a')!.position).toEqual(start);
        act(() => [...document.querySelectorAll('button')].find((b) => b.textContent === 'Cancel')!.click());
        expect(posted.filter((m) => m.type === 'canvasChanged')).toHaveLength(0);
    });

    it('adds one node and copies the relationship when asked', () => {
        ctrlDrag();
        const box = document.querySelector('input[type="checkbox"]') as HTMLInputElement;
        act(() => box.click());
        act(() => [...document.querySelectorAll('button')].find((b) => b.textContent === 'OK')!.click());
        act(() => vi.runAllTimers());
        const saved = JSON.parse(posted.filter((m) => m.type === 'canvasChanged').at(-1)!.json!);
        expect(saved.nodes).toHaveLength(3);
        expect(saved.relationships.length).toBeGreaterThan(1);
    });
});
