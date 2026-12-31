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
        expect((host.querySelector('input[aria-label="ADR 0"]') as HTMLInputElement).value).toBe('adr.md');
        const input = host.querySelector('input[aria-label="New ADR"]') as HTMLInputElement;
        act(() => {
            const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
            setter.call(input, 'adr.md');
            input.dispatchEvent(new Event('input', { bubbles: true }));
        });
        act(() => [...host.querySelectorAll('button')].find((b) => b.textContent === 'Add')!.click());
        expect(changeDocument).not.toHaveBeenCalled();
        const edit = host.querySelector('input[aria-label="ADR 0"]') as HTMLInputElement;
        act(() => {
            const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
            setter.call(edit, 'docs/adr-001.md');
            edit.dispatchEvent(new Event('focusout', { bubbles: true }));
        });
        act(() => window.dispatchEvent(new CustomEvent('calm-adr-preview', { detail: '| A | B |\n| --- | --- |\n| 1 | 2 |' })));
        expect(host.querySelector('[aria-label="ADR preview"]')).not.toBeNull();
        act(() => (host.querySelector('[data-adr-backdrop]') as HTMLElement).click());
        expect(host.querySelector('[aria-label="ADR preview"]')).not.toBeNull();
        act(() => host.querySelector('[aria-label="ADR preview"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
        expect(host.querySelector('[aria-label="ADR preview"]')).toBeNull();
        act(() => root.unmount());
        host.remove();
    });
});
