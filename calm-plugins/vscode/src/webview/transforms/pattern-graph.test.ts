import { describe, expect, it } from 'vitest';
import { architectureToPatternSchema, patternChoices, patternSchemaToArchitecture } from './pattern-graph';
import { instantiateFromPattern } from '../panels/pattern-instantiation';

const pattern = {
    type: 'object',
    properties: {
        nodes: {
            prefixItems: [{
                oneOf: [
                    { properties: { 'unique-id': { const: 'api' }, name: { const: 'API' }, 'node-type': { const: 'service' }, description: { const: 'a' } } },
                    { properties: { 'unique-id': { const: 'worker' }, name: { const: 'Worker' }, 'node-type': { const: 'service' }, description: { const: 'w' } } },
                ],
            }],
        },
        relationships: { prefixItems: [] },
    },
};

describe('pattern graph', () => {
    it('round-trips a pattern node and lists a choice', () => {
        const arch = patternSchemaToArchitecture({
            properties: { nodes: { prefixItems: [{ properties: { 'unique-id': { const: 'api' }, name: { const: 'API' } } }] }, relationships: { prefixItems: [] } },
        });
        expect(arch.nodes).toEqual([{ 'unique-id': 'api', name: 'API' }]);
        const back = architectureToPatternSchema(arch, {}) as { properties: { nodes: { prefixItems: unknown[] } } };
        expect(patternSchemaToArchitecture(back).nodes).toEqual(arch.nodes);
        expect(patternChoices(pattern)[0]?.labels).toEqual(['API', 'Worker']);
    });

    it('merges the chosen node', () => {
        const chosen = {
            ...pattern,
            properties: {
                ...pattern.properties,
                nodes: { prefixItems: [pattern.properties.nodes.prefixItems[0]!.oneOf![1]] },
            },
        };
        expect(instantiateFromPattern(chosen).nodes[0].name).toBe('Worker');
    });
});
