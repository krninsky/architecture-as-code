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

export const SCAN_CAP = 2000;

function definingPath(start: string, nodeId: string, files: Record<string, string>): string {
    let href = start;
    const seen = new Set<string>();
    for (let hop = 0; hop < 32; hop++) {
        if (seen.has(href)) return href;
        seen.add(href);
        const text = files[href];
        if (!text) return href;
        try {
            const arch = JSON.parse(text) as Arch;
            const node = (arch.nodes ?? []).find((item) => item['unique-id'] === nodeId);
            const next = (node?.details as { 'detailed-architecture'?: string } | undefined)?.['detailed-architecture'];
            if (!next || /^https?:/i.test(next)) return href;
            href = next.startsWith('/') ? next : `${href.slice(0, href.lastIndexOf('/'))}/${next}`.replace(/\/\.\//g, '/');
        } catch { return href; }
    }
    return href;
}

/** Nodes in other files that share a relationship with `focusId`. */
export function findNeighbors(focusId: string, files: Record<string, string>, openFile: string, cap = SCAN_CAP): NeighborHit[] {
    const hits: NeighborHit[] = [];
    let scanned = 0;
    for (const [file, text] of Object.entries(files)) {
        if (scanned >= cap) break;
        scanned++;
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
                    definingPath: definingPath(file, id, files),
                });
            }
        }
    }
    return hits;
}

export function neighborPickItems(focusId: string, files: Record<string, string>, openFile: string): Array<{ label: string; description: string; hit: NeighborHit }> {
    return findNeighbors(focusId, files, openFile).map((hit) => ({ label: hit.name, description: hit.file, hit }));
}

export function findUsage(id: string, files: Record<string, string>, openFile: string): string[] {
    return Object.entries(files)
        .filter(([file, text]) => file !== openFile && !file.includes('node_modules') && text.includes(`"${id}"`))
        .map(([file]) => file);
}
