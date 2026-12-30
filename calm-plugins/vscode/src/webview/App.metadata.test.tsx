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
const schema = {
    $id: $schema,
    type: 'object',
    properties: {
        nodes: {
            type: 'array',
            items: {
                type: 'object',
                properties: {
                    metadata: { type: 'object', properties: { tier: { enum: ['gold', 'silver'] }, owner: { type: 'object', properties: { team: { type: 'string' } } }, _style: { type: 'object' } } },
                },
            },
        },
    },
};

beforeEach(() => {
    vi.useFakeTimers();
    posted.length = 0;
    (window as unknown as { __INITIAL_CALM_JSON__?: string }).__INITIAL_CALM_JSON__ = JSON.stringify({
        $schema,
        nodes: [{ 'unique-id': 'api', 'node-type': 'service', name: 'api', description: 'api', metadata: { tier: 'gold', owner: { team: 'core' }, note: 'keep' } }],
        relationships: [],
    });
    const el = document.body.appendChild(document.createElement('div'));
    act(() => { root = createRoot(el); root.render(<App />); });
    act(() => vi.runAllTimers());
    act(() => useCanvasStore.setState({ schemaOptions: { ref: $schema, localSchemas: [schema] } }));
    act(() => flow.onNodeClick?.({}, flow.nodes.find((n) => n.id === 'api')!));
    posted.length = 0;
});
afterEach(() => {
    act(() => root.unmount());
    document.body.innerHTML = '';
    vi.useRealTimers();
    useCanvasStore.setState({ schemaOptions: { localSchemas: [] }, rejectedEdit: null });
});

const lastSave = () => JSON.parse(posted.filter((m) => m.type === 'canvasChanged').at(-1)!.json!);

describe('App: schema metadata', () => {
    it('saves an enum, keeps an unknown key, and hides the schema key on the custom list', () => {
        expect([...document.querySelectorAll('input')].some((input) => input.value === 'note')).toBe(true);
        expect([...document.querySelectorAll('input')].some((input) => input.value === 'tier')).toBe(false);
        act(() => [...document.querySelectorAll('button')].find((b) => b.textContent === 'Edit metadata')!.click());
        const select = document.querySelector('select[aria-label="tier"]') as HTMLSelectElement;
        act(() => { select.value = 'silver'; select.dispatchEvent(new Event('change', { bubbles: true })); });
        act(() => [...document.querySelectorAll('button')].find((b) => b.textContent === 'Save')!.click());
        act(() => vi.runAllTimers());
        const metadata = lastSave().nodes[0].metadata;
        expect(metadata.tier).toBe('silver');
        expect(metadata.note).toBe('keep');
        expect(document.querySelector('pre')?.textContent).toContain('"team": "core"');
    });

    it('keeps the previous metadata when the schema guard refuses the save', () => {
        act(() => useCanvasStore.setState({
            schemaOptions: {
                ref: $schema,
                localSchemas: [{
                    ...schema,
                    properties: {
                        nodes: {
                            type: 'array',
                            items: { type: 'object', properties: { metadata: { type: 'object', properties: { tier: { enum: ['gold'] } } } } },
                        },
                    },
                }],
            },
        }));
        act(() => [...document.querySelectorAll('button')].find((b) => b.textContent === 'Edit metadata')!.click());
        const select = document.querySelector('select[aria-label="tier"]') as HTMLSelectElement;
        act(() => { select.value = 'silver'; select.dispatchEvent(new Event('change', { bubbles: true })); });
        act(() => [...document.querySelectorAll('button')].find((b) => b.textContent === 'Save')!.click());
        act(() => vi.runAllTimers());
        expect(posted.filter((m) => m.type === 'canvasChanged')).toHaveLength(0);
        expect(useCanvasStore.getState().rejectedEdit?.length).toBeGreaterThan(0);
    });

    it('does not write when the dialog is cancelled', () => {
        act(() => [...document.querySelectorAll('button')].find((b) => b.textContent === 'Edit metadata')!.click());
        const select = document.querySelector('select[aria-label="tier"]') as HTMLSelectElement;
        act(() => { select.value = 'silver'; select.dispatchEvent(new Event('change', { bubbles: true })); });
        act(() => [...document.querySelectorAll('button')].find((b) => b.textContent === 'Cancel')!.click());
        act(() => vi.runAllTimers());
        expect(posted.filter((m) => m.type === 'canvasChanged')).toHaveLength(0);
    });
});
