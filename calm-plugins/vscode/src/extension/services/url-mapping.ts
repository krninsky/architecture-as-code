import * as fs from 'fs';
import * as path from 'path';

export function parseUrlMapping(text: string): Record<string, string> {
    try {
        const value = JSON.parse(text) as unknown;
        if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
        const map: Record<string, string> = {};
        for (const [key, mapped] of Object.entries(value as Record<string, unknown>)) {
            if (typeof mapped === 'string') map[key] = mapped;
        }
        return map;
    } catch {
        return {};
    }
}

/** Resolves a mapped path and rejects one that leaves the workspace. */
export function resolveInsideWorkspace(mappingFile: string, mapped: string, workspaceRoots: string[]): string | null {
    if (path.isAbsolute(mapped)) return null;
    const resolved = path.resolve(path.dirname(mappingFile), mapped);
    const normalized = path.normalize(resolved);
    if (normalized.split(path.sep).includes('..')) return null;
    const inside = workspaceRoots.some((root) => {
        const base = path.resolve(root);
        return normalized === base || normalized.startsWith(base + path.sep);
    });
    return inside ? normalized : null;
}

export function lookupMappedFile(
    url: string,
    mappingFile: string | undefined,
    workspaceRoots: string[],
): string | null {
    if (!mappingFile || !fs.existsSync(mappingFile)) return null;
    const mapped = parseUrlMapping(fs.readFileSync(mappingFile, 'utf8'))[url];
    if (!mapped) return null;
    const resolved = resolveInsideWorkspace(mappingFile, mapped, workspaceRoots);
    if (!resolved || !fs.existsSync(resolved)) return null;
    return resolved;
}

export function mappingFileFor(documentPath: string | undefined, workspaceRoots: string[], setting?: string): string | undefined {
    if (setting) {
        const root = workspaceRoots.find((item) => documentPath?.startsWith(item)) ?? workspaceRoots[0];
        return root ? path.resolve(root, setting) : undefined;
    }
    const root = workspaceRoots.find((item) => documentPath?.startsWith(item + path.sep) || documentPath === item) ?? workspaceRoots[0];
    return root ? path.join(root, 'url-mapping.json') : undefined;
}
