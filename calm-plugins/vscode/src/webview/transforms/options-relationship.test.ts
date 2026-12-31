import { describe, expect, it } from 'vitest';
import { parseCALMData } from './calm-parser';
import { flowToCalm, setLastParsedArch } from './calm-editor-transformer';

describe('options relationships', () => {
    it('draws one line per later node and writes the same ids back', () => {
        const arch = {
            nodes: [
                { 'unique-id': 'a', 'node-type': 'system', name: 'A', description: 'A' },
                { 'unique-id': 'b', 'node-type': 'system', name: 'B', description: 'B' },
                { 'unique-id': 'c', 'node-type': 'system', name: 'C', description: 'C' },
            ],
            relationships: [{
                'unique-id': 'choice',
                'relationship-type': { options: [{ description: 'pick', nodes: ['a', 'b', 'c'] }] },
            }],
        };
        setLastParsedArch(arch);
        const { nodes, edges } = parseCALMData(arch);
        expect(edges.map((edge) => [edge.source, edge.target])).toEqual([['a', 'b'], ['a', 'c']]);
        const written = flowToCalm(nodes, edges);
        const relationship = written.relationships?.find((item) => item['unique-id'] === 'choice');
        expect(relationship?.['relationship-type']).toEqual({ options: [{ description: 'pick', relationships: [], nodes: ['a', 'b', 'c'] }] });
    });

    it('does not rename an existing xy-edge id when another node moves', () => {
        const arch = {
            nodes: [
                { 'unique-id': 'a', 'node-type': 'system', name: 'A', description: 'A' },
                { 'unique-id': 'b', 'node-type': 'system', name: 'B', description: 'B' },
            ],
            relationships: [{
                'unique-id': 'xy-edge__ab',
                'relationship-type': { connects: { source: { node: 'a' }, destination: { node: 'b' } } },
            }],
        };
        setLastParsedArch(arch);
        const parsed = parseCALMData(arch);
        const moved = parsed.nodes.map((node) => node.id === 'a' ? { ...node, position: { x: 12, y: 8 } } : node);
        expect(flowToCalm(moved, parsed.edges).relationships?.[0]?.['unique-id']).toBe('xy-edge__ab');
    });

    it('writes a pack connects marker and keeps a custom relationship after an unrelated move', () => {
        const arch = {
            nodes: [
                { 'unique-id': 'a', 'node-type': 'system', name: 'A', description: 'A' },
                { 'unique-id': 'b', 'node-type': 'system', name: 'B', description: 'B' },
            ],
            relationships: [{
                'unique-id': 'custom',
                'relationship-type': { 'org:link': { source: { node: 'a' }, destination: { node: 'b' } } },
            }],
        };
        setLastParsedArch(arch);
        const parsed = parseCALMData(arch);
        const moved = parsed.nodes.map((node) => node.id === 'a' ? { ...node, position: { x: 40, y: 40 } } : node);
        const written = flowToCalm(moved, parsed.edges);
        expect(written.relationships?.find((item) => item['unique-id'] === 'custom')?.['relationship-type']).toEqual(arch.relationships[0]['relationship-type']);

        const marked = flowToCalm(parsed.nodes, parsed.edges.map((edge) => ({
            ...edge,
            data: { ...(edge.data ?? {}), packId: 'archimate', packRelationship: 'archimate:flow' },
        })));
        expect(marked.relationships?.[0]?.metadata).toMatchObject({ archimate: { relationship: 'archimate:flow' } });
    });
});
