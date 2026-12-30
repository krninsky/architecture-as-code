export interface NeighborHit {
    file: string;
    nodeId: string;
    name: string;
    nodeType: string;
    relationshipId: string;
    relationshipType: string;
    definingPath: string;
}

interface Arch {
    nodes?: Array<Record<string, unknown>>;
    relationships?: Array<Record<string, unknown>>;
}

function ends(rel: Record<string, unknown>): string[] {
    const type = rel['relationship-type'] as Record<string, Record<string, unknown>> | undefined;
    if (!type) return [];
    const link = (type.connects ?? type.interacts) as { source?: { node?: string }; destination?: { node?: string } } | undefined;
    if (link?.source?.node && link.destination?.node) return [link.source.node, link.destination.node];
    const containment = (type['composed-of'] ?? type['deployed-in']) as { container?: string; nodes?: string[] } | undefined;
    if (containment?.container) return [containment.container, ...(containment.nodes ?? [])];
    return [];
}

/** Nodes in other files that share a relationship with `focusId`. */
export function findNeighbors(focusId: string, files: Record<string, string>, openFile: string): NeighborHit[] {
    const hits: NeighborHit[] = [];
    for (const [file, text] of Object.entries(files)) {
        if (file === openFile || file.includes('node_modules')) continue;
        let arch: Arch;
        try { arch = JSON.parse(text); } catch { continue; }
        for (const rel of arch.relationships ?? []) {
            const ids = ends(rel);
            if (!ids.includes(focusId)) continue;
            for (const id of ids) {
                if (id === focusId) continue;
                const node = (arch.nodes ?? []).find((item) => item['unique-id'] === id);
                if (!node) continue;
                hits.push({
                    file,
                    nodeId: id,
                    name: String(node.name ?? id),
                    nodeType: String(node['node-type'] ?? 'system'),
                    relationshipId: String(rel['unique-id'] ?? ''),
                    relationshipType: Object.keys((rel['relationship-type'] as object) ?? {})[0] ?? '',
                    definingPath: file,
                });
            }
        }
    }
    return hits;
}

export function findUsage(id: string, files: Record<string, string>, openFile: string): string[] {
    return Object.entries(files)
        .filter(([file, text]) => file !== openFile && !file.includes('node_modules') && text.includes(`"${id}"`))
        .map(([file]) => file);
}
