import { describe, expect, it } from 'vitest';
import { findNeighbors, findUsage, neighborPickItems, relativeDefiningPath } from './workspace-scan';

const files = {
    '/ws/a.architecture.json': JSON.stringify({
        nodes: [{ 'unique-id': 'api', name: 'API', 'node-type': 'service' }],
        relationships: [],
    }),
    '/ws/b.architecture.json': JSON.stringify({
        nodes: [
            { 'unique-id': 'api', name: 'API', 'node-type': 'service' },
            { 'unique-id': 'db', name: 'DB', 'node-type': 'database' },
        ],
        relationships: [{ 'unique-id': 'r1', 'relationship-type': { connects: { source: { node: 'api' }, destination: { node: 'db' } } } }],
    }),
    '/ws/node_modules/c.architecture.json': JSON.stringify({
        nodes: [{ 'unique-id': 'api' }, { 'unique-id': 'cache' }],
        relationships: [{ 'unique-id': 'r2', 'relationship-type': { connects: { source: { node: 'api' }, destination: { node: 'cache' } } } }],
    }),
};

describe('workspace scan', () => {
    it('returns one neighbor from the other architecture and skips node_modules', () => {
        const hits = findNeighbors('api', files, '/ws/a.architecture.json');
        expect(hits).toHaveLength(1);
        expect(hits[0]).toMatchObject({
            nodeId: 'db',
            file: '/ws/b.architecture.json',
            relationshipId: 'r1',
            relationship: { 'unique-id': 'r1', 'relationship-type': { connects: { source: { node: 'api' }, destination: { node: 'db' } } } },
        });
    });

    it('offers one Quick Pick hit from two architectures', () => {
        const items = neighborPickItems('api', files, '/ws/a.architecture.json');
        expect(items).toHaveLength(1);
        expect(items[0]?.label).toBe('DB');
        expect(items[0]?.description).toBe('/ws/b.architecture.json');
    });

    it('offers one Quick Pick hit from each of two other architectures', () => {
        const two = {
            ...files,
            '/ws/c.architecture.json': JSON.stringify({
                nodes: [
                    { 'unique-id': 'api', name: 'API', 'node-type': 'service' },
                    { 'unique-id': 'cache', name: 'Cache', 'node-type': 'database' },
                ],
                relationships: [{ 'unique-id': 'r3', 'relationship-type': { connects: { source: { node: 'api' }, destination: { node: 'cache' } } } }],
            }),
        };
        const items = neighborPickItems('api', two, '/ws/a.architecture.json');
        expect(items.map((item) => item.label).sort()).toEqual(['Cache', 'DB']);
        expect(items.map((item) => item.description).sort()).toEqual(['/ws/b.architecture.json', '/ws/c.architecture.json']);
    });

    it('lists usage in the other file and not node_modules', () => {
        expect(findUsage('api', files, '/ws/a.architecture.json')).toEqual(['/ws/b.architecture.json']);
    });

    it('stores the defining file of a reference neighbor', () => {
        const chain = {
            ...files,
            '/ws/b.architecture.json': JSON.stringify({
                nodes: [
                    { 'unique-id': 'api' },
                    { 'unique-id': 'db', name: 'DB', 'node-type': 'database', details: { 'detailed-architecture': 'c.architecture.json' } },
                ],
                relationships: [{ 'unique-id': 'r1', 'relationship-type': { connects: { source: { node: 'api' }, destination: { node: 'db' } } } }],
            }),
            '/ws/c.architecture.json': JSON.stringify({ nodes: [{ 'unique-id': 'db', name: 'DB' }], relationships: [] }),
        };
        expect(findNeighbors('api', chain, '/ws/a.architecture.json')[0]?.definingPath).toBe('/ws/c.architecture.json');
    });

    it('stores a defining path relative to the open file', () => {
        expect(relativeDefiningPath('/ws/shop/a.architecture.json', '/ws/shop/ops.architecture.json')).toBe('ops.architecture.json');
        expect(relativeDefiningPath('/ws/shop/a.architecture.json', 'https://calm.finos.org/ops')).toBe('https://calm.finos.org/ops');
    });

    it('stops at the scan cap', () => {
        const many = Object.fromEntries(Array.from({ length: 5 }, (_, i) => [`/ws/${i}.architecture.json`, '{"nodes":[],"relationships":[]}']));
        expect(findNeighbors('api', many, '/ws/open.json', 2)).toEqual([]);
    });
});
