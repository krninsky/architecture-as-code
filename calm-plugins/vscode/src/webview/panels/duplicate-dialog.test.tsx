// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { DuplicateDialog } from './DuplicateDialog';


describe('duplicate dialog', () => {
    it('keeps the typed name', () => {
        const host = document.body.appendChild(document.createElement('div'));
        const root = createRoot(host);
        act(() => root.render(<DuplicateDialog defaultName="api" onCancel={() => undefined} onOk={() => undefined} />));
        const input = host.querySelector('input[aria-label="Name"]') as HTMLInputElement;
        act(() => {
            const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
            setter.call(input, 'api two');
            input.dispatchEvent(new Event('input', { bubbles: true }));
        });
        expect((host.querySelector('input[aria-label="Name"]') as HTMLInputElement).value).toBe('api two');
        act(() => root.unmount());
        host.remove();
    });
});
