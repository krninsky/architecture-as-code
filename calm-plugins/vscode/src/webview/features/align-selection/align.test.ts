import { describe, expect, it } from 'vitest';
import { alignBoxes, type AlignBox } from './align';

const box = (id: string, x: number, y: number, parentId?: string): AlignBox => ({ id, x, y, width: 40, height: 20, parentId });

describe('alignBoxes', () => {
    it('aligns left and keeps y', () => {
        const next = alignBoxes([box('a', 10, 5), box('b', 40, 30), box('c', 80, 12)], 'left');
        expect(next.map((item) => [item.x, item.y])).toEqual([[10, 5], [10, 30], [10, 12]]);
    });

    it('distributes horizontally and keeps the outer edges', () => {
        const next = alignBoxes([box('a', 0, 0), box('b', 30, 0), box('c', 100, 0)], 'distribute-h');
        expect(next[0]!.x).toBe(0);
        expect(next[2]!.x).toBe(100);
        expect(next[1]!.x - (next[0]!.x + 40)).toBe(next[2]!.x - (next[1]!.x + 40));
    });

    it('copies the first size', () => {
        const next = alignBoxes([{ ...box('a', 0, 0), width: 80, height: 50 }, box('b', 10, 10)], 'same-size');
        expect(next[1]).toMatchObject({ width: 80, height: 50 });
    });

    it('leaves a node with another parent unmoved', () => {
        const next = alignBoxes([box('a', 10, 0, 'p'), box('b', 40, 0, 'p'), box('c', 90, 0)], 'left');
        expect(next.find((item) => item.id === 'b')!.x).toBe(10);
        expect(next.find((item) => item.id === 'c')!.x).toBe(90);
    });
});
