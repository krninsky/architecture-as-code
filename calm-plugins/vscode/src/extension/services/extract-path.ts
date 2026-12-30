import * as path from 'path';

export function extractPathError(target: string, roots: string[], exists: boolean): string | undefined {
    const inside = roots.some((root) => target === root || target.startsWith(root + path.sep));
    if (!inside) return 'Path is outside the workspace';
    if (exists) return 'File already exists';
    return undefined;
}
