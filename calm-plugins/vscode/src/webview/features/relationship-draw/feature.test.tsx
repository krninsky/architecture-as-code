// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { registerPack, resetRegistry } from '@finos/calm-diagram/packs';
import { NodePalette } from '../../panels/NodePalette';
import { useCanvasStore } from '../../stores/canvas-store';

describe('pack relationships', () => {
    it('keeps each pack relationship section closed until it is opened, then selects a type', () => {
        resetRegistry();
        registerPack({
            id: 'orgpack',
            label: 'Org',
            version: '1.0.0',
            color: { bg: '#fff', border: '#000', stroke: '#123456' },
            nodes: [{ typeId: 'orgpack:widget', label: 'Widget', icon: '<svg></svg>', color: { bg: '#fff', border: '#000', stroke: '#123456' } }],
            relationships: [{ typeId: 'orgpack:link', label: 'Link', calmCoreVariant: 'connects' }],
        });
        const host = document.body.appendChild(document.createElement('div'));
        const root = createRoot(host);
        act(() => root.render(<NodePalette enabledFeatures={new Set(['relationship-draw'])} />));
        const pack = [...host.querySelectorAll('button')].find((item) => item.textContent?.includes('ORG'))!;
        act(() => pack.click());
        expect(host.textContent).toContain('Widget');
        expect(host.textContent).toContain('RELATIONSHIPS');
        expect([...host.querySelectorAll('button')].some((item) => item.getAttribute('aria-label') === 'Link')).toBe(false);
        const section = [...host.querySelectorAll('button')].find((item) => item.textContent?.includes('RELATIONSHIPS'))!;
        act(() => section.click());
        const link = [...host.querySelectorAll('button')].find((item) => item.getAttribute('aria-label') === 'Link')!;
        expect(link.querySelector('svg')).not.toBeNull();
        act(() => link.click());
        expect(useCanvasStore.getState().drawRelationshipTypeId).toBe('orgpack:link');
        act(() => section.click());
        expect([...host.querySelectorAll('button')].some((item) => item.getAttribute('aria-label') === 'Link')).toBe(false);
        act(() => root.unmount());
        host.remove();
        useCanvasStore.getState().setDrawRelationshipTypeId(null);
    });
});
