export function insertNeighbor(
    arch: { nodes?: Array<Record<string, unknown>>; relationships?: Array<Record<string, unknown>> },
    hit: {
        nodeId: string;
        name: string;
        description?: string;
        nodeType: string;
        relationshipId: string;
        relationship?: Record<string, unknown>;
        definingPath: string;
        focusId: string;
    },
): typeof arch {
    const nodes = [...(arch.nodes ?? [])];
    if (!nodes.some((node) => node['unique-id'] === hit.nodeId)) {
        nodes.push({
            'unique-id': hit.nodeId,
            name: hit.name,
            'node-type': hit.nodeType,
            description: hit.description || hit.name,
            details: { 'detailed-architecture': hit.definingPath },
        });
    }
    const relationships = [...(arch.relationships ?? [])];
    if (hit.relationshipId && !relationships.some((rel) => rel['unique-id'] === hit.relationshipId)) {
        relationships.push(hit.relationship ?? {
            'unique-id': hit.relationshipId,
            'relationship-type': { connects: { source: { node: hit.focusId }, destination: { node: hit.nodeId } } },
        });
    }
    return { ...arch, nodes, relationships };
}
