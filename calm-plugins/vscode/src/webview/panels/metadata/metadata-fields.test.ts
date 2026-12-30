import { describe, expect, it } from 'vitest';
import { metadataFieldsFromSchema } from './metadata-fields';

describe('metadataFieldsFromSchema', () => {
    const schema = {
        properties: {
            tier: { enum: ['gold', 'silver'] },
            tags: { type: 'array', items: { type: 'string' } },
            owner: { type: 'object', properties: { team: { type: 'string' } } },
            _style: { type: 'object' },
        },
    };

    it('builds enum, array, and nested object fields and skips _style', () => {
        const fields = metadataFieldsFromSchema(schema, { tier: 'gold', tags: ['a'], owner: { team: 'core' } });
        expect(fields.map((field) => [field.path, field.kind])).toEqual([
            ['tier', 'enum'],
            ['tags', 'array'],
            ['owner', 'object'],
        ]);
        expect(fields[0]?.enumValues).toEqual(['gold', 'silver']);
        expect(fields[2]?.properties?.[0]?.path).toBe('team');
    });
});
