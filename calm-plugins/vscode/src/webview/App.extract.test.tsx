// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { Node } from 'reactflow';
import { useCanvasStore } from './stores/canvas-store';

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
const posted: { type: string; json?: string }[] = [];
vi.stubGlobal('acquireVsCodeApi', () => ({ postMessage: (m: { type: string }) => posted.push(m), getState: () => undefined, setState: () => undefined }));

const { App } = await import('./App');
let root: Root;
const $schema = 'https://calm.finos.org/release/1.4/meta/calm.json';
const arch = {
    $schema,
    nodes: [
        { 'unique-id': 'platform', 'node-type': 'system', name: 'Platform', description: 'Platform' },
        { 'unique-id': 'ledger', 'node-type': 'database', name: 'Ledger', description: 'Ledger' },
    ],
    relationships: [],
};

beforeEach(() => {
    vi.useFakeTimers();
    posted.length = 0;
    (window as unknown as { __INITIAL_CALM_JSON__?: string }).__INITIAL_CALM_JSON__ = JSON.stringify(arch);
    const el = document.body.appendChild(document.createElement('div'));
    act(() => { root = createRoot(el); root.render(<App />); });
    act(() => vi.runAllTimers());
    act(() => flow.onNodeClick?.({}, flow.nodes.find((n) => n.id === 'platform')!));
    posted.length = 0;
});
afterEach(() => {
    act(() => root.unmount());
    document.body.innerHTML = '';
    vi.useRealTimers();
    useCanvasStore.setState({ schemaOptions: { localSchemas: [] }, rejectedEdit: null });
});

const sendExtract = () => act(() => {
    window.dispatchEvent(new MessageEvent('message', { data: { type: 'extractDiagramResult', ok: true, relativePath: 'platform.architecture.json' } }));
});

describe('App: extract', () => {
    it('writes the parent stub and then asks the host to create the file', () => {
        sendExtract();
        act(() => vi.runAllTimers());
        expect(posted.some((m) => m.type === 'canvasChanged')).toBe(true);
        expect(posted.some((m) => m.type === 'writeExtractFile')).toBe(true);
        expect(JSON.parse(posted.find((m) => m.type === 'canvasChanged')!.json!).nodes[0].details).toEqual({ 'detailed-architecture': 'platform.architecture.json' });
    });

    it('creates no file when the schema guard refuses the parent edit', () => {
        act(() => useCanvasStore.setState({
            schemaOptions: {
                ref: $schema,
                localSchemas: [{ $id: $schema, type: 'object', properties: { nodes: { type: 'array', items: { not: { required: ['details'] } } } } }],
            },
        }));
        sendExtract();
        act(() => vi.runAllTimers());
        expect(posted.filter((m) => m.type === 'canvasChanged')).toHaveLength(0);
        expect(posted.filter((m) => m.type === 'writeExtractFile')).toHaveLength(0);
        expect(useCanvasStore.getState().rejectedEdit?.length).toBeGreaterThan(0);
    });
});
