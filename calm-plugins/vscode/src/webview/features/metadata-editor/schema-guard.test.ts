import { describe, expect, it } from 'vitest';
import { acceptEdit } from '../../stores/schema-guard';
import { useCanvasStore } from '../../stores/canvas-store';

describe('metadata schema guard', () => {
    it('refuses a metadata value the schema does not allow', () => {
        const $schema = 'https://calm.finos.org/release/1.4/meta/calm.json';
        useCanvasStore.setState({
            schemaOptions: {
                ref: $schema,
                localSchemas: [{
                    $id: $schema,
                    type: 'object',
                    properties: {
                        nodes: {
                            type: 'array',
                            items: { type: 'object', properties: { metadata: { type: 'object', properties: { tier: { enum: ['gold'] } } } } },
                        },
                    },
                }],
            },
        });
        const before = JSON.stringify({ $schema, nodes: [{ 'unique-id': 'a', metadata: { tier: 'gold' } }] });
        const after = JSON.stringify({ $schema, nodes: [{ 'unique-id': 'a', metadata: { tier: 'bronze' } }] });
        expect(acceptEdit(before, after)).toBe(false);
        expect(useCanvasStore.getState().rejectedEdit?.length).toBeGreaterThan(0);
        useCanvasStore.setState({ schemaOptions: { localSchemas: [] }, rejectedEdit: null });
    });
});
