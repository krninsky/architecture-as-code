import { describe, expect, it } from 'vitest';
import { resolveRelationshipAppearance } from './relationship-appearance';
import { joinEdgeMetadata, splitEdgeMetadata } from './edge-metadata';

describe('relationship appearance', () => {
    it('paints a pack line color and does not store it', () => {
        const painted = resolveRelationshipAppearance({}, { typeId: 'connects', label: 'Connects', lineColor: '#a9e22c' });
        expect(painted.lineColor).toBe('#a9e22c');
        expect(painted.source.lineColor).toBe('pack');
        const written = joinEdgeMetadata({ lineStyle: 'solid', routing: 'bezier', edgeMetadata: {} }, undefined);
        expect(JSON.stringify(written ?? {})).not.toContain('line-color');
    });

    it('stores a color the user set under _style', () => {
        const written = joinEdgeMetadata({ lineStyle: 'solid', routing: 'bezier', lineColor: '#a9e22c', edgeMetadata: {} }, {});
        expect(written).toEqual({ _style: { 'line-color': '#a9e22c' } });
        expect(splitEdgeMetadata(written).lineColor).toBe('#a9e22c');
    });

    it('reads CalmStudio top-level keys and moves them into _style after a routing edit', () => {
        const original = { 'line-style': 'dotted', 'line-color': '#112233' };
        const split = splitEdgeMetadata(original);
        expect(split.lineStyle).toBe('dotted');
        expect(split.lineColor).toBe('#112233');
        const written = joinEdgeMetadata({ ...split, routing: 'straight' }, original);
        expect(written).toMatchObject({ _style: { 'line-style': 'dotted', routing: 'straight', 'line-color': '#112233' } });
        expect(written).not.toHaveProperty('line-style');
        expect(written).not.toHaveProperty('routing');
    });

    it('ignores an invalid stored color and keeps the pack color', () => {
        const painted = resolveRelationshipAppearance({ lineColor: 'red' }, { typeId: 'connects', label: 'Connects', lineColor: '#a9e22c' });
        expect(painted.lineColor).toBe('#a9e22c');
    });
});
