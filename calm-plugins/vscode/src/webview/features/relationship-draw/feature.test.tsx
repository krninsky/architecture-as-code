// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { registerPack, resetRegistry } from '@finos/calm-diagram/packs';
import { RelationshipPalette } from './RelationshipPalette';
import { useCanvasStore } from '../../stores/canvas-store';

describe('relationship palette', () => {
    it('selects a pack relationship for the session', () => {
        resetRegistry();
        registerPack({
            id: 'orgpack',
            label: 'Org',
            version: '1.0.0',
            color: { bg: '#fff', border: '#000', stroke: '#123456' },
            nodes: [],
            relationships: [{ typeId: 'orgpack:link', label: 'Link', calmCoreVariant: 'connects' }],
        });
        const host = document.body.appendChild(document.createElement('div'));
        const root = createRoot(host);
        act(() => root.render(<RelationshipPalette runtime={{ paletteSearchQuery: '' } as never} />));
        const button = [...host.querySelectorAll('button')].find((item) => item.textContent === 'Link')!;
        act(() => button.click());
        expect(useCanvasStore.getState().drawRelationshipTypeId).toBe('orgpack:link');
        expect(host.textContent).toContain('Relationships — Link');
        act(() => root.unmount());
        host.remove();
        useCanvasStore.getState().setDrawRelationshipTypeId(null);
    });
});
