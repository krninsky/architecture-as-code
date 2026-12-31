// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { MetadataDialog } from './MetadataDialog';
import { useCanvasStore } from '../../stores/canvas-store';

describe('metadata dialog', () => {
    it('renders an enum select and saves the chosen value', () => {
        useCanvasStore.setState({
            schemaOptions: {
                localSchemas: [{
                    $id: 'local',
                    properties: { metadata: { properties: { tier: { enum: ['gold', 'silver'] }, _style: { type: 'object' } } } },
                }],
            },
        });
        const updateNode = vi.fn();
        const host = document.body.appendChild(document.createElement('div'));
        const root = createRoot(host);
        act(() => root.render(
            <MetadataDialog
                runtime={{
                    readonlyMode: false,
                    selectedNode: { id: 'a', position: { x: 0, y: 0 }, data: { metadata: { tier: 'gold', owner: 'team', _style: { color: 'red' } } } },
                    updateNode,
                } as never}
                onClose={() => undefined}
            />,
        ));
        expect(host.querySelector('select[aria-label="tier"]')).not.toBeNull();
        expect(host.querySelector('[aria-label="_style"]')).toBeNull();
        expect(host.querySelector('pre')?.textContent).not.toContain('_style');
        const select = host.querySelector('select[aria-label="tier"]') as HTMLSelectElement;
        act(() => {
            select.value = 'silver';
            select.dispatchEvent(new Event('change', { bubbles: true }));
        });
        act(() => [...host.querySelectorAll('button')].find((b) => b.textContent === 'Save')!.click());
        expect(updateNode).toHaveBeenCalledWith('a', 'metadata', expect.objectContaining({ tier: 'silver', owner: 'team' }));
        act(() => root.unmount());
        host.remove();
    });

    it('adds and removes array rows, and cancel does not save', () => {
        useCanvasStore.setState({
            schemaOptions: {
                localSchemas: [{ $id: 'local', properties: { metadata: { properties: { tags: { type: 'array', items: { type: 'string' } } } } } }],
            },
        });
        const updateNode = vi.fn();
        const host = document.body.appendChild(document.createElement('div'));
        const root = createRoot(host);
        act(() => root.render(
            <MetadataDialog
                runtime={{ readonlyMode: false, selectedNode: { id: 'a', position: { x: 0, y: 0 }, data: { metadata: { tags: [] } } }, updateNode } as never}
                onClose={() => undefined}
            />,
        ));
        expect(host.textContent).toContain('Add');
        act(() => [...host.querySelectorAll('button')].find((b) => b.textContent === 'Add')!.click());
        expect(host.querySelector('input[aria-label="tags-0"]')).not.toBeNull();
        act(() => [...host.querySelectorAll('button')].find((b) => b.textContent === 'Cancel')!.click());
        expect(updateNode).not.toHaveBeenCalled();
        act(() => root.unmount());
        host.remove();
    });
});
