interface CalmNode { 'unique-id': string; name?: string }
interface CalmRel { 'relationship-type'?: Record<string, Record<string, unknown>> }

export function sanitizeMermaidId(id: string): string {
    const cleaned = id.replace(/[^A-Za-z0-9_]/g, '_');
    return /^[A-Za-z]/.test(cleaned) ? cleaned : `n_${cleaned || 'node'}`;
}

function label(value: string): string {
    return value.replace(/"/g, "'").replace(/\n/g, ' ');
}

export function architectureToMermaid(arch: { nodes?: CalmNode[]; relationships?: CalmRel[] }): string {
    const lines = ['flowchart TD'];
    const nodes = arch.nodes ?? [];
    for (const node of nodes) {
        lines.push(`  ${sanitizeMermaidId(node['unique-id'])}["${label(node.name || node['unique-id'])}"]`);
    }
    for (const rel of arch.relationships ?? []) {
        const type = rel['relationship-type'] ?? {};
        const containment = (type['composed-of'] ?? type['deployed-in']) as { container?: string; nodes?: string[] } | undefined;
        if (containment?.container) {
            lines.push(`  subgraph ${sanitizeMermaidId(containment.container)}`);
            for (const id of containment.nodes ?? []) lines.push(`    ${sanitizeMermaidId(id)}`);
            lines.push('  end');
            continue;
        }
        const link = (type.connects ?? type.interacts) as { source?: { node?: string }; destination?: { node?: string } } | undefined;
        if (link?.source?.node && link.destination?.node) {
            lines.push(`  ${sanitizeMermaidId(link.source.node)} --> ${sanitizeMermaidId(link.destination.node)}`);
        }
        const options = type.options as { nodes?: string[] } | undefined;
        const ids = options?.nodes ?? [];
        for (let i = 0; i < ids.length - 1; i++) {
            lines.push(`  ${sanitizeMermaidId(ids[i]!)} --> ${sanitizeMermaidId(ids[i + 1]!)}`);
        }
    }
    return lines.join('\n');
}

export function mermaidMarkdown(flowchart: string): string {
    return '```mermaid\n' + flowchart + '\n```\n';
}
