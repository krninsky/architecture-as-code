// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { Node } from 'reactflow';
import { setDiagramFilter } from './features/diagram-filter/state';

type FlowProps = { nodes: Node[]; onNodeClick?: (event: unknown, node: Node) => void };
let flow: FlowProps;
vi.mock('reactflow', async () => {
    const actual = await vi.importActual<typeof import('reactflow')>('reactflow');
    return {
        ...actual,
        __esModule: true,
        default: (props: FlowProps) => { flow = props; return null; },
        Background: () => null, Controls: () => null, MiniMap: () => null,
        useReactFlow: () => ({ getNodes: () => flow?.nodes ?? [], screenToFlowPosition: (p: { x: number; y: number }) => p, fitView: () => undefined }),
    };
});
vi.mock('html-to-image', () => ({ toSvg: vi.fn() }));
const posted: { type: string; json?: string }[] = [];
vi.stubGlobal('acquireVsCodeApi', () => ({ postMessage: (m: { type: string }) => posted.push(m), getState: () => undefined, setState: () => undefined }));

const { App } = await import('./App');
const node = (id: string, type = 'system') => ({ 'unique-id': id, 'node-type': type, name: id, description: id });
let root: Root;
const arch = {
    nodes: [node('api', 'service'), node('db', 'database'), node('other')],
    relationships: [{ 'unique-id': 'r', 'relationship-type': { connects: { source: { node: 'api' }, destination: { node: 'db' } } } }],
};

beforeEach(() => {
    vi.useFakeTimers();
    posted.length = 0;
    setDiagramFilter({ mode: 'off' });
    (window as unknown as { __INITIAL_CALM_JSON__?: string }).__INITIAL_CALM_JSON__ = JSON.stringify(arch);
    const el = document.body.appendChild(document.createElement('div'));
    act(() => { root = createRoot(el); root.render(<App />); });
    act(() => vi.runAllTimers());
    posted.length = 0;
});
afterEach(() => { act(() => root.unmount()); document.body.innerHTML = ''; vi.useRealTimers(); setDiagramFilter({ mode: 'off' }); });

describe('App: diagram filter', () => {
    it('fogs nodes outside the neighbors of the selection and does not write the file', () => {
        act(() => flow.onNodeClick?.({}, flow.nodes.find((n) => n.id === 'api')!));
        act(() => {
            const select = document.querySelector('select[aria-label="Filter mode"]') as HTMLSelectElement;
            select.value = 'neighbors';
            select.dispatchEvent(new Event('change', { bubbles: true }));
        });
        const fogged = flow.nodes.filter((n) => n.className?.includes('calm-fogged')).map((n) => n.id);
        expect(fogged).toEqual(['other']);
        expect(posted.filter((m) => m.type === 'canvasChanged')).toHaveLength(0);
    });
});
