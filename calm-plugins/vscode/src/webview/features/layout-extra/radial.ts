export interface RadialNode {
    id: string;
    parentId?: string;
}

/** The selected node, or the top container that holds it. */
export function resolveRadialCenterId(nodes: RadialNode[], selectedId: string | null): string | null {
    if (!selectedId) return nodes[0]?.id ?? null;
    let current = nodes.find((node) => node.id === selectedId);
    while (current?.parentId) current = nodes.find((node) => node.id === current!.parentId);
    return current?.id ?? selectedId;
}

export function radialPositions(
    ids: string[],
    centerId: string,
    radius = 220,
): Record<string, { x: number; y: number }> {
    const others = ids.filter((id) => id !== centerId);
    const positions: Record<string, { x: number; y: number }> = { [centerId]: { x: 0, y: 0 } };
    others.forEach((id, index) => {
        const angle = (Math.PI * 2 * index) / Math.max(1, others.length) - Math.PI / 2;
        positions[id] = { x: Math.round(Math.cos(angle) * radius), y: Math.round(Math.sin(angle) * radius) };
    });
    return positions;
}
