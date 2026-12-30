// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { AdrList } from './AdrList';

describe('ADR list', () => {
    it('lists adrs and refuses a duplicate add', () => {
        const changeDocument = vi.fn();
        const host = document.body.appendChild(document.createElement('div'));
        const root = createRoot(host);
        act(() => root.render(<AdrList runtime={{
            selectedNode: null, selectedEdge: null, readonlyMode: false,
            documentText: () => JSON.stringify({ adrs: ['adr.md'] }),
            editedDocument: (arch: unknown) => JSON.stringify(arch),
            changeDocument,
            postMessage: () => undefined,
        } as never} />));
        expect(host.textContent).toContain('adr.md');
        act(() => [...host.querySelectorAll('button')].find((b) => b.textContent === 'Add')!.click());
        expect(changeDocument).not.toHaveBeenCalled();
        act(() => root.unmount());
        host.remove();
    });
});
