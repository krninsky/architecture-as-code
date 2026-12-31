// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { ViewSwitch } from './ViewSwitch';

describe('ViewSwitch', () => {
    it('marks Canvas as the current view and asks to show JSON', () => {
        const onShowJson = vi.fn();
        const host = document.body.appendChild(document.createElement('div'));
        const root = createRoot(host);
        act(() => root.render(<ViewSwitch onShowJson={onShowJson} />));
        const canvas = [...host.querySelectorAll('button')].find((button) => button.textContent === 'Canvas')!;
        const json = [...host.querySelectorAll('button')].find((button) => button.textContent === 'JSON')!;
        expect(canvas.getAttribute('aria-pressed')).toBe('true');
        expect(json.getAttribute('aria-pressed')).toBe('false');
        act(() => json.click());
        expect(onShowJson).toHaveBeenCalledOnce();
        act(() => root.unmount());
        host.remove();
    });
});
