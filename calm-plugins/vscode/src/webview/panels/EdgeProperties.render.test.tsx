import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Edge } from 'reactflow';
import { describe, expect, it } from 'vitest';
import { EdgeProperties } from './EdgeProperties';

const edge = (id: string, source: string, target: string, data: Record<string, unknown> = {}): Edge =>
    ({ id, source, target, data: { calmVariant: 'connects', calmRelId: id, ...data } });

describe('EdgeProperties', () => {
    const render = (e: Edge) => renderToStaticMarkup(<EdgeProperties edge={e} />);

    it('offers each direction that one relationship can have', () => {
        const values = [...render(edge('r1', 'a', 'b')).matchAll(/value="(source-to-target|target-to-source|bidirectional|none)"/g)];
        expect(values.map((match) => match[1])).toEqual(['source-to-target', 'target-to-source', 'none']);
    });

    it('shows a relationship whose protocol is not text', () => {
        expect(render(edge('r1', 'a', 'b', { protocol: { toString: null } }))).toContain('Protocol');
    });

    it('offers options and containment types, and no free custom entry', () => {
        const html = render(edge('r1', 'a', 'b'));
        expect(html).toContain('value="options"');
        expect(html).toContain('value="deployed-in"');
        expect(html).toContain('value="composed-of"');
        expect(html).not.toContain('Custom...');
    });

    it('shows line color, text color, and description display', () => {
        const html = render(edge('r1', 'a', 'b', { lineColor: '#a9e22c', textColor: '#112233', descriptionDisplay: 'label' }));
        expect(html).toContain('Line Color');
        expect(html).toContain('#a9e22c');
        expect(html).toContain('Text Color');
        expect(html).toContain('Description Display');
        expect(html).toContain('value="label"');
    });

    it('keeps an existing type that it does not offer', () => {
        expect(render(edge('r1', 'a', 'b', { calmVariant: 'bespoke' }))).toContain('value="bespoke"');
    });
});

describe('EdgeProperties interfaces and recommendation', () => {
    const ends = [
        { end: 'source' as const, node: 'a', available: ['out'], used: ['gone'] },
        { end: 'destination' as const, node: 'b', available: [], used: [] },
    ];

    it('lists the interfaces of a connects directly under the type, and marks an unknown one', () => {
        const html = renderToStaticMarkup(<EdgeProperties edge={edge('r1', 'a', 'b')} ends={ends} />);
        expect(html).toContain('out');
        expect(html).toContain('(missing)');
        expect(html).toContain('The node has no interfaces');
        expect(html.indexOf('Source interfaces')).toBeGreaterThan(html.indexOf('Relationship Type'));
        expect(html.indexOf('Destination interfaces')).toBeLessThan(html.indexOf('Direction'));
    });

    it('hides the interfaces for interacts', () => {
        const html = renderToStaticMarkup(<EdgeProperties edge={edge('r1', 'a', 'b', { calmVariant: 'interacts' })} ends={ends} />);
        expect(html).not.toContain('Source interfaces');
    });

    it('recommends interacts only when the source is an actor', () => {
        expect(renderToStaticMarkup(<EdgeProperties edge={edge('r1', 'a', 'b')} sourceIsActor />)).toContain('Interacts (recommended)');
        expect(renderToStaticMarkup(<EdgeProperties edge={edge('r1', 'a', 'b')} />)).not.toContain('(recommended)');
    });
});
