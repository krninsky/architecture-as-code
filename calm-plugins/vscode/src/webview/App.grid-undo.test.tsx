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
const posted: { type: string; json?: string; base?: string }[] = [];
vi.stubGlobal('acquireVsCodeApi', () => ({ postMessage: (m: { type: string }) => posted.push(m), getState: () => undefined, setState: () => undefined }));

const { App } = await import('./App');
const node = (id: string) => ({ 'unique-id': id, 'node-type': 'system', name: id, description: id });
let root: Root;

beforeEach(() => {
    vi.useFakeTimers();
    posted.length = 0;
    const arch = {
        nodes: [node('box'), node('a'), node('b'), node('c'), node('d'), node('e')],
        relationships: [{ 'unique-id': 'r', 'relationship-type': { 'composed-of': { container: 'box', nodes: ['a', 'b', 'c', 'd', 'e'] } } }],
        metadata: { _layout: { box: { x: 0, y: 0, w: 200, h: 120 }, a: { x: 10, y: 10 }, b: { x: 20, y: 40 }, c: { x: 30, y: 70 }, d: { x: 40, y: 10 }, e: { x: 50, y: 40 } } },
    };
    (window as unknown as { __INITIAL_CALM_JSON__?: string }).__INITIAL_CALM_JSON__ = JSON.stringify(arch);
    const el = document.body.appendChild(document.createElement('div'));
    act(() => { root = createRoot(el); root.render(<App />); });
    act(() => vi.runAllTimers());
    posted.length = 0;
});
afterEach(() => { act(() => root.unmount()); document.body.innerHTML = ''; vi.useRealTimers(); });

describe('App: container grid undo', () => {
    it('writes a square grid and one undo restores the previous layout', () => {
        act(() => flow.onNodeClick?.({}, flow.nodes.find((n) => n.id === 'box')!));
        const before = flow.nodes.find((n) => n.id === 'a')!.position;
        act(() => [...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === 'Arrange in grid')!.click());
        act(() => [...document.querySelectorAll('button')].find((b) => b.textContent === 'Apply')!.click());
        act(() => vi.runAllTimers());
        expect(posted.map((m) => m.type)).toContain('canvasChanged');
        const saved = JSON.parse(posted.filter((m) => m.type === 'canvasChanged').at(-1)!.json!);
        const layout = saved.metadata._layout;
        expect(flow.nodes.find((n) => n.id === 'a')!.position.x).not.toBe(before.x);
        expect(layout.a.x).toBe(flow.nodes.find((n) => n.id === 'a')!.position.x);
        const change = posted.filter((m) => m.type === 'canvasChanged').at(-1)!;
        act(() => { window.dispatchEvent(new MessageEvent('message', { data: { type: 'modelUpdated', json: change.base, source: 'text-editor' } })); });
        act(() => vi.runAllTimers());
        expect(flow.nodes.find((n) => n.id === 'a')!.position.x).toBe(before.x);
    });

    it('uses two columns when the popover sets them, and cancel writes nothing', () => {
        act(() => flow.onNodeClick?.({}, flow.nodes.find((n) => n.id === 'box')!));
        act(() => [...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === 'Arrange in grid')!.click());
        act(() => [...document.querySelectorAll('button')].find((b) => b.textContent === 'Cancel')!.click());
        expect(posted.filter((m) => m.type === 'canvasChanged')).toHaveLength(0);
        act(() => [...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === 'Arrange in grid')!.click());
        const input = document.querySelector('input[aria-label="Columns"]') as HTMLInputElement;
        act(() => {
            const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
            setter.call(input, '2');
            input.dispatchEvent(new Event('input', { bubbles: true }));
        });
        act(() => [...document.querySelectorAll('button')].find((b) => b.textContent === 'Apply')!.click());
        act(() => vi.runAllTimers());
        const child = (id: string) => flow.nodes.find((n) => n.id === id)!;
        expect(child('b').position.y).toBe(child('a').position.y);
        expect(child('c').position.x).toBe(child('a').position.x);
        expect(child('c').position.y).toBeGreaterThan(child('a').position.y);
    });
});
