export function freeCanvasPosition(
    nodes: Array<{ position: { x: number; y: number } }>,
    center: { x: number; y: number },
    step = 40,
): { x: number; y: number } {
    let pos = { x: Math.round(center.x), y: Math.round(center.y) };
    const taken = (point: { x: number; y: number }) =>
        nodes.some((node) => Math.abs(node.position.x - point.x) < step && Math.abs(node.position.y - point.y) < step);
    while (taken(pos)) pos = { x: pos.x + step, y: pos.y + step };
    return pos;
}

export function dropWorkspaceNode(
    arch: { nodes?: Array<Record<string, unknown>> },
    stub: { uniqueId: string; name: string; nodeType: string; description: string; definingPath: string },
): { arch: typeof arch; refused?: string } {
    if ((arch.nodes ?? []).some((node) => node['unique-id'] === stub.uniqueId)) return { arch, refused: 'unique-id already in the file' };
    return {
        arch: {
            ...arch,
            nodes: [...(arch.nodes ?? []), {
                'unique-id': stub.uniqueId,
                name: stub.name,
                'node-type': stub.nodeType,
                description: stub.description,
                details: { 'detailed-architecture': stub.definingPath.replace(/\\/g, '/') },
            }],
        },
    };
}
