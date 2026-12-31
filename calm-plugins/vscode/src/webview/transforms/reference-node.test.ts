import { describe, expect, it } from 'vitest';
import { definingHref, isReferenceNode } from './reference-node';

describe('reference nodes', () => {
    it('marks a node with a detailed architecture', () => {
        expect(isReferenceNode({ 'detailed-architecture': 'payments.architecture.json' })).toBe(true);
        expect(isReferenceNode({})).toBe(false);
        expect(isReferenceNode({ 'detailed-architecture': '' })).toBe(false);
    });

    it('follows a chain to the defining file and stops a cycle', () => {
        const files: Record<string, { details?: unknown }> = {
            'a.json': { details: { 'detailed-architecture': 'b.json' } },
            'b.json': { details: { 'detailed-architecture': 'c.json' } },
            'c.json': {},
            'loop.json': { details: { 'detailed-architecture': 'loop.json' } },
        };
        expect(definingHref('a.json', (href) => files[href])).toBe('c.json');
        expect(definingHref('loop.json', (href) => files[href])).toBe('loop.json');
    });
});
