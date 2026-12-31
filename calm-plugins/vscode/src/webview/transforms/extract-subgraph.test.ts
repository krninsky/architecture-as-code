import { describe, expect, it } from 'vitest';
import { applyExtractToParent, collectExtractSubgraph, extractedDocument } from './extract-subgraph';

const arch = {
    $schema: 'https://calm.finos.org/release/1.4/meta/calm.json',
    nodes: [
        { 'unique-id': 'platform', name: 'Platform', 'node-type': 'system', description: 'p' },
        { 'unique-id': 'api', name: 'API', 'node-type': 'service', description: 'a' },
        { 'unique-id': 'ledger', name: 'Ledger', 'node-type': 'database', description: 'l' },
    ],
    relationships: [
        { 'unique-id': 'c1', 'relationship-type': { 'composed-of': { container: 'platform', nodes: ['api'] } } },
        { 'unique-id': 'r1', 'relationship-type': { connects: { source: { node: 'api' }, destination: { node: 'ledger' } } } },
    ],
};

describe('extract subgraph', () => {
    it('moves the container and child, and leaves the boundary connects in the parent', () => {
        const part = collectExtractSubgraph(arch, 'platform');
        expect(part.nodes.map((node) => node['unique-id'])).toEqual(['platform', 'api']);
        expect(part.relationships.map((rel) => rel['unique-id'])).toEqual(['c1']);
        const parent = applyExtractToParent(arch, 'platform', 'platform.architecture.json');
        expect(parent.nodes?.map((node) => node['unique-id'])).toEqual(['platform', 'ledger']);
        expect(parent.nodes?.[0]?.details).toEqual({ 'detailed-architecture': 'platform.architecture.json' });
        expect(parent.relationships?.map((rel) => rel['unique-id'])).toEqual(['r1']);
        expect(extractedDocument(arch, 'platform').relationships).toHaveLength(1);
    });
});
