import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { describe, expect, it } from 'vitest';
import { listTemplates } from './template-scan';

describe('template scan', () => {
    it('lists architecture JSON in a configured folder', () => {
        const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'calm-templates-'));
        fs.writeFileSync(path.join(folder, 'payments.json'), JSON.stringify({ nodes: [{ 'unique-id': 'api' }], relationships: [] }));
        fs.writeFileSync(path.join(folder, 'notes.json'), JSON.stringify({ hello: true }));
        expect(listTemplates([folder]).map((item) => path.basename(item.path))).toEqual(['payments.json']);
        fs.rmSync(folder, { recursive: true, force: true });
    });
});
