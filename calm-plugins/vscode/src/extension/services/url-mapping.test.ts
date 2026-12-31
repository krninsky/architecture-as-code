import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import { lookupMappedFile, parseUrlMapping, resolveInsideWorkspace } from './url-mapping';

const roots: string[] = [];
afterEach(() => { for (const root of roots) fs.rmSync(root, { recursive: true, force: true }); roots.length = 0; });

describe('url mapping', () => {
    it('parses an object and treats invalid JSON as empty', () => {
        expect(parseUrlMapping('{"https://example.com/a":"models/a.json"}')).toEqual({ 'https://example.com/a': 'models/a.json' });
        expect(parseUrlMapping('[]')).toEqual({});
        expect(parseUrlMapping('{')).toEqual({});
    });

    it('rejects a path that leaves the workspace', () => {
        const root = fs.mkdtempSync(path.join(os.tmpdir(), 'url-map-'));
        roots.push(root);
        const mapping = path.join(root, 'url-mapping.json');
        expect(resolveInsideWorkspace(mapping, '../secrets.json', [root])).toBeNull();
        expect(resolveInsideWorkspace(mapping, 'models/a.json', [root])).toBe(path.join(root, 'models/a.json'));
    });

    it('looks up a mapped file and does not fetch', () => {
        const root = fs.mkdtempSync(path.join(os.tmpdir(), 'url-map-'));
        roots.push(root);
        fs.mkdirSync(path.join(root, 'models'));
        fs.writeFileSync(path.join(root, 'models/payments.architecture.json'), '{}');
        fs.writeFileSync(path.join(root, 'url-mapping.json'), JSON.stringify({
            'https://example.com/arch/payments.json': 'models/payments.architecture.json',
        }));
        expect(lookupMappedFile('https://example.com/arch/payments.json', path.join(root, 'url-mapping.json'), [root]))
            .toBe(path.join(root, 'models/payments.architecture.json'));
        expect(lookupMappedFile('https://example.com/missing.json', path.join(root, 'url-mapping.json'), [root])).toBeNull();
    });
});
