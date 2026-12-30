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
        expect(relationship?.['relationship-type']).toEqual({ options: [{ description: 'pick', nodes: ['a', 'b', 'c'] }] });
    });
});
