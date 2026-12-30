import { describe, expect, it } from 'vitest';
import { extractPathError } from './extract-path';

describe('extract path', () => {
    it('refuses a path outside the workspace and an existing file', () => {
        expect(extractPathError('/tmp/out.json', ['/ws'], false)).toBe('Path is outside the workspace');
        expect(extractPathError('/ws/platform.architecture.json', ['/ws'], true)).toBe('File already exists');
        expect(extractPathError('/ws/platform.architecture.json', ['/ws'], false)).toBeUndefined();
    });
});
