interface Arch {
    $schema?: string;
    nodes?: Array<Record<string, unknown>>;
    relationships?: Array<Record<string, unknown>>;
    metadata?: unknown;
}

function containment(rel: Record<string, unknown>): { container?: string; nodes?: string[] } | undefined {
    const type = rel['relationship-type'] as Record<string, { container?: string; nodes?: string[] }> | undefined;
    return type?.['composed-of'] ?? type?.['deployed-in'];
}

function ends(rel: Record<string, unknown>): string[] {
    const type = rel['relationship-type'] as Record<string, Record<string, unknown>> | undefined;
    const link = (type?.connects ?? type?.interacts) as { source?: { node?: string }; destination?: { node?: string } } | undefined;
    if (link?.source?.node && link.destination?.node) return [link.source.node, link.destination.node];
    const box = containment(rel);
    return box?.container ? [box.container, ...(box.nodes ?? [])] : [];
}

export function collectExtractSubgraph(arch: Arch, rootId: string): { nodes: Array<Record<string, unknown>>; relationships: Array<Record<string, unknown>> } {
    const ids = new Set([rootId]);
    let grew = true;
    while (grew) {
        grew = false;
        for (const rel of arch.relationships ?? []) {
            const box = containment(rel);
            if (box?.container && ids.has(box.container)) {
                for (const id of box.nodes ?? []) if (!ids.has(id)) { ids.add(id); grew = true; }
            }
        }
    }
    return {
        nodes: (arch.nodes ?? []).filter((node) => ids.has(String(node['unique-id']))),
        relationships: (arch.relationships ?? []).filter((rel) => {
            const idsOfRel = ends(rel);
            return idsOfRel.length > 0 && idsOfRel.every((id) => ids.has(id));
        }),
    };
}

export function applyExtractToParent(arch: Arch, rootId: string, relativePath: string): Arch {
    const moved = new Set(collectExtractSubgraph(arch, rootId).nodes.map((node) => String(node['unique-id'])));
    const root = (arch.nodes ?? []).find((node) => node['unique-id'] === rootId);
    const stub = root ? {
        'unique-id': root['unique-id'],
        name: root.name,
        'node-type': root['node-type'],
        description: root.description,
        details: { 'detailed-architecture': relativePath.replace(/\\/g, '/') },
    } : undefined;
    return {
        ...arch,
        nodes: (arch.nodes ?? []).flatMap((node) => {
            const id = String(node['unique-id']);
            if (id === rootId && stub) return [stub];
            if (moved.has(id)) return [];
            return [node];
        }),
        relationships: (arch.relationships ?? []).filter((rel) => {
            const ids = ends(rel);
            return !(ids.length > 0 && ids.every((id) => moved.has(id)));
        }),
    };
}

export function extractedDocument(arch: Arch, rootId: string): Arch {
    const part = collectExtractSubgraph(arch, rootId);
    return { $schema: arch.$schema, nodes: part.nodes, relationships: part.relationships };
}
