import { describe, expect, it } from 'vitest';
import { radialPositions, resolveRadialCenterId } from './radial';

describe('radial layout', () => {
    it('uses the top container of the selected node as the center', () => {
        expect(resolveRadialCenterId([
            { id: 'system' },
            { id: 'inner', parentId: 'system' },
            { id: 'leaf', parentId: 'inner' },
        ], 'leaf')).toBe('system');
    });

    it('places the center at the origin', () => {
        const positions = radialPositions(['a', 'b', 'c'], 'b');
        expect(positions.b).toEqual({ x: 0, y: 0 });
        expect(positions.a).not.toEqual(positions.c);
    });
});
