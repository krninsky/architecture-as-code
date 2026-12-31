import { describe, expect, it } from 'vitest';
import { packChildrenInSquareGrid, squareGridDimensions } from './container-grid';

describe('container grid', () => {
    it('uses three columns for five children', () => {
        expect(squareGridDimensions(5).columns).toBe(3);
        const packed = packChildrenInSquareGrid(Array.from({ length: 5 }, (_, i) => ({ id: `n${i}`, width: 100, height: 40 })));
        expect(packed.positions.n3?.y).toBeGreaterThan(packed.positions.n0!.y);
        expect(packed.width).toBeGreaterThanOrEqual(3 * 100);
    });

    it('uses the column count the user set', () => {
        expect(squareGridDimensions(5, 2).columns).toBe(2);
        const packed = packChildrenInSquareGrid(Array.from({ length: 5 }, (_, i) => ({ id: `n${i}`, width: 100, height: 40 })), 2);
        expect(packed.positions.n1?.y).toBe(packed.positions.n0?.y);
        expect(packed.positions.n2?.x).toBe(packed.positions.n0?.x);
        expect(packed.positions.n2?.y).toBeGreaterThan(packed.positions.n0!.y);
    });
});
