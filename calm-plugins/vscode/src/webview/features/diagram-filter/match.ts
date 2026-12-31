import type { Edge, Node } from 'reactflow';

export type FilterMode = 'off' | 'neighbors' | 'metadata' | 'type';

export interface DiagramFilter {
    mode: FilterMode;
    key?: string;
    value?: string;
    nodeType?: string;
}

const HIDDEN_KEYS = new Set(['_layout', '_style', 'standard-node-style', 'building-block-style']);

function metadataOf(node: Node): Record<string, unknown> {
    const metadata = (node.data as { metadata?: unknown } | undefined)?.metadata;
    return metadata && typeof metadata === 'object' && !Array.isArray(metadata) ? metadata as Record<string, unknown> : {};
}

function neighborsOf(focus: string, nodes: Node[], edges: Edge[]): Set<string> {
    const matched = new Set<string>([focus]);
    for (const edge of edges) {
        if (edge.source === focus) matched.add(edge.target);
        if (edge.target === focus) matched.add(edge.source);
    }
    for (const node of nodes) {
        if (node.id === focus && node.parentId) matched.add(node.parentId);
        if (node.parentId === focus) matched.add(node.id);
    }
    return matched;
}

/** Node ids that stay clear. `null` means the filter is off. */
export function computeFogMatchSet(
    filter: DiagramFilter,
    nodes: Node[],
    edges: Edge[],
    focusId: string | null,
): Set<string> | null {
    if (filter.mode === 'off') return null;
    if (filter.mode === 'neighbors') {
        if (!focusId) return new Set();
        return neighborsOf(focusId, nodes, edges);
    }
    if (filter.mode === 'type') {
        return new Set(nodes.filter((node) => (node.data as { nodeType?: string })?.nodeType === filter.nodeType || (node.data as { 'node-type'?: string })?.['node-type'] === filter.nodeType).map((node) => node.id));
    }
    return new Set(nodes.filter((node) => String(metadataOf(node)[filter.key ?? '']) === filter.value).map((node) => node.id));
}

export function metadataKeys(nodes: Node[]): string[] {
    const keys = new Set<string>();
    for (const node of nodes) {
        for (const [key, value] of Object.entries(metadataOf(node))) {
            if (!HIDDEN_KEYS.has(key) && (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean')) keys.add(key);
        }
    }
    return [...keys].sort();
}

export function metadataValues(nodes: Node[], key: string): string[] {
    const values = new Set<string>();
    for (const node of nodes) {
        const value = metadataOf(node)[key];
        if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') values.add(String(value));
    }
    return [...values].sort();
}
