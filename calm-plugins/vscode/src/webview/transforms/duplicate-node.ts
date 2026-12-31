import type { Edge, Node } from 'reactflow';
import { pastedNode } from './canvas-edits';
import { newRelationshipId } from './relationship-type';

export function duplicateId(name: string, used: Iterable<string>): string {
    const base = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'node';
    const taken = new Set(used);
    let id = base;
    for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
    return id;
}

export function duplicateNode(
    nodes: Node[],
    edges: Edge[],
    sourceId: string,
    name: string,
    position: { x: number; y: number },
    copyRelationships: boolean,
    documentText: string,
): { nodes: Node[]; edges: Edge[] } {
    const source = nodes.find((node) => node.id === sourceId);
    if (!source) return { nodes, edges };
    const id = duplicateId(name, nodes.map((node) => node.id));
    const copy = pastedNode(source, id, nodes.map((node) => node.id));
    copy.position = position;
    copy.parentId = source.parentId;
    copy.data = { ...(copy.data as object), label: name, calmId: id };
    const nextEdges = [...edges];
    if (copyRelationships) {
        for (const edge of edges) {
            if (edge.source !== sourceId && edge.target !== sourceId) continue;
            const sourceEnd = edge.source === sourceId ? id : edge.source;
            const targetEnd = edge.target === sourceId ? id : edge.target;
            const relId = newRelationshipId(nextEdges, documentText, { source: sourceEnd, type: String((edge.data as { calmVariant?: string } | undefined)?.calmVariant ?? 'connects'), target: targetEnd });
            nextEdges.push({ ...edge, id: relId, source: sourceEnd, target: targetEnd, data: { ...(edge.data ?? {}), calmRelId: relId } });
        }
    }
    return { nodes: [...nodes, copy], edges: nextEdges };
}
