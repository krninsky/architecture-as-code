// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { Node } from 'reactflow';

type FlowProps = {
    nodes: Node[];
    className?: string;
    onNodeDragStart: (event: unknown, node: Node, dragged: Node[]) => void;
    onNodeDrag: (event: unknown, node: Node, dragged: Node[]) => void;
    onNodeDragStop: (event: unknown, node: Node, dragged: Node[]) => void;
};
let flow: FlowProps;
const dragging = (callback: FlowProps['onNodeDragStop']) => (event: unknown, node: Node) => callback(event, node, [node]);
vi.mock('reactflow', async () => {
    const actual = await vi.importActual<typeof import('reactflow')>('reactflow');
    return {
        ...actual,
        __esModule: true,
        default: (props: FlowProps) => { flow = props; return null; },
        Background: () => null,
        Controls: () => null,
        MiniMap: () => null,
        useReactFlow: () => ({
            getNodes: () => flow?.nodes ?? [],
            screenToFlowPosition: (p: { x: number; y: number }) => p,
            fitView: () => undefined,
        }),
    };
});
vi.mock('html-to-image', () => ({ toSvg: vi.fn() }));

const posted: { type: string; json?: string }[] = [];
vi.stubGlobal('acquireVsCodeApi', () => ({
    postMessage: (m: { type: string }) => posted.push(m),
    getState: () => undefined,
    setState: () => undefined,
}));

const { App } = await import('./App');

const node = (id: string) => ({ 'unique-id': id, 'node-type': 'system', name: id, description: id });
let root: Root;
const open = (arch: object) => {
    (window as unknown as { __INITIAL_CALM_JSON__?: string }).__INITIAL_CALM_JSON__ = JSON.stringify(arch);
    const el = document.body.appendChild(document.createElement('div'));
    act(() => { root = createRoot(el); root.render(<App />); });
    act(() => vi.runAllTimers());
    posted.length = 0;
};
const at = (id: string, extra: object = {}) => {
    const n = flow.nodes.find((m) => m.id === id)!;
    return { clientX: n.position.x + 10, clientY: n.position.y + 10, ...extra };
};
const dropOn = (id: string, target: string, extra: object = {}) => {
    const moving = { ...flow.nodes.find((n) => n.id === id)!, position: { ...flow.nodes.find((n) => n.id === target)!.position } };
    act(() => dragging(flow.onNodeDragStart)(at(id), flow.nodes.find((n) => n.id === id)!));
    act(() => dragging(flow.onNodeDrag)(at(target, extra), moving));
    act(() => dragging(flow.onNodeDragStop)(at(target, extra), moving));
    act(() => vi.runAllTimers());
};
const lastSave = () => JSON.parse(posted.filter((m) => m.type === 'canvasChanged').at(-1)!.json!);

beforeEach(() => { vi.useFakeTimers(); posted.length = 0; sessionStorage.clear(); });
afterEach(() => { act(() => root.unmount()); document.body.innerHTML = ''; vi.useRealTimers(); });

describe('App: Alt drag containment', () => {
    it('asks for the type, writes composed-of, and does not ask again', () => {
        open({ nodes: [node('platform'), node('worker'), node('api')], relationships: [] });
        dropOn('worker', 'platform', { altKey: true });
        expect(document.querySelector('[aria-label="Containment type"]')).not.toBeNull();
        act(() => [...document.querySelectorAll('button')].find((b) => b.textContent === 'composed-of')!.click());
        act(() => vi.runAllTimers());
        const first = lastSave().relationships.find((r: { 'relationship-type': Record<string, { nodes: string[] }> }) => r['relationship-type']['composed-of']);
        expect(first['relationship-type']['composed-of'].nodes).toEqual(['worker']);

        dropOn('api', 'platform', { altKey: true });
        expect(document.querySelector('[aria-label="Containment type"]')).toBeNull();
        const again = lastSave().relationships.find((r: { 'relationship-type': Record<string, { nodes: string[] }> }) => r['relationship-type']['composed-of']);
        expect(again['relationship-type']['composed-of'].nodes).toEqual(['worker', 'api']);
    });

    it('removes the last child on Alt drag out and leaves the container', () => {
        open({
            nodes: [node('platform'), node('worker')],
            relationships: [{ 'unique-id': 'r1', 'relationship-type': { 'composed-of': { container: 'platform', nodes: ['worker'] } } }],
        });
        const worker = flow.nodes.find((n) => n.id === 'worker')!;
        const moved = { ...worker, position: { x: 2000, y: 2000 } };
        act(() => dragging(flow.onNodeDragStart)(at('worker'), worker));
        act(() => dragging(flow.onNodeDragStop)({ clientX: 2000, clientY: 2000, altKey: true }, moved));
        act(() => vi.runAllTimers());
        expect(lastSave().relationships ?? []).toEqual([]);
        expect(flow.nodes.find((n) => n.id === 'platform')?.type).toBe('container');
    });

    it('does not unparent on Ctrl+Shift+U', () => {
        open({
            nodes: [node('platform'), node('worker')],
            relationships: [{ 'unique-id': 'r1', 'relationship-type': { 'composed-of': { container: 'platform', nodes: ['worker'] } } }],
        });
        act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'U', ctrlKey: true, shiftKey: true })));
        act(() => vi.runAllTimers());
        expect(posted.filter((m) => m.type === 'canvasChanged')).toHaveLength(0);
        expect(flow.nodes.find((n) => n.id === 'worker')?.parentId).toBe('platform');
    });

    it('opens the hidden containment relationship and saves its description', () => {
        open({
            nodes: [node('platform'), node('worker')],
            relationships: [{ 'unique-id': 'r1', description: 'old', 'relationship-type': { 'composed-of': { container: 'platform', nodes: ['worker'] } } }],
        });
        act(() => window.dispatchEvent(new CustomEvent('calm-select-containment', { detail: { containerId: 'platform' } })));
        const area = document.querySelector('textarea')!;
        act(() => {
            const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
            setter.call(area, 'holds worker');
            area.dispatchEvent(new Event('input', { bubbles: true }));
        });
        act(() => vi.runAllTimers());
        expect(posted.map((m) => m.type)).toContain('canvasChanged');
        expect(lastSave().relationships[0].description).toBe('holds worker');
    });

    it('keeps the Shift type flip without Alt', () => {
        open({
            nodes: [node('K'), node('c'), node('b')],
            relationships: [{ 'unique-id': 'r1', 'relationship-type': { 'deployed-in': { container: 'K', nodes: ['c'] } } }],
        });
        act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift', shiftKey: true })));
        act(() => dragging(flow.onNodeDrag)(at('K'), flow.nodes.find((n) => n.id === 'b')!));
        expect(flow.className).toBe('calm-drop-composed-of');
        act(() => window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Shift', shiftKey: false })));
    });
});
