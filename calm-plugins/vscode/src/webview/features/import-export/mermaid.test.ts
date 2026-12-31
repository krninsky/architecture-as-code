import { describe, expect, it } from 'vitest';
import { architectureToMermaid, mermaidMarkdown, sanitizeMermaidId } from './mermaid';

describe('mermaid export', () => {
    it('draws connects as an edge and containment as a subgraph', () => {
        const text = architectureToMermaid({
            nodes: [{ 'unique-id': 'api', name: 'API' }, { 'unique-id': 'db', name: 'DB' }, { 'unique-id': 'box', name: 'Box' }],
            relationships: [
                { 'relationship-type': { connects: { source: { node: 'api' }, destination: { node: 'db' } } } },
                { 'relationship-type': { 'composed-of': { container: 'box', nodes: ['api'] } } },
            ],
        });
        expect(text).toContain('api --> db');
        expect(text).toContain('subgraph box');
        expect(text).not.toContain('box --> api');
    });

    it('sanitizes ids and wraps markdown', () => {
        expect(sanitizeMermaidId('9-api')).toBe('n_9_api');
        expect(architectureToMermaid({ nodes: [{ 'unique-id': 'a b', name: 'Say "hi"\nnow' }] })).toContain('["Say \'hi\' now"]');
        expect(mermaidMarkdown('flowchart TD')).toContain('```mermaid');
    });
});
