/** A node is a reference when details.detailed-architecture is a non-empty string. */
export function isReferenceNode(details: unknown): boolean {
    const href = details && typeof details === 'object' ? (details as Record<string, unknown>)['detailed-architecture'] : undefined;
    return typeof href === 'string' && href.length > 0;
}

/** Follow detailed-architecture up to 32 hops. `load` returns the node in the next file, or undefined. */
export function definingHref(
    start: string,
    load: (href: string) => { details?: unknown } | undefined,
): string {
    let href = start;
    const seen = new Set<string>();
    for (let hop = 0; hop < 32; hop++) {
        if (seen.has(href)) return href;
        seen.add(href);
        const node = load(href);
        const next = node?.details && typeof node.details === 'object'
            ? (node.details as Record<string, unknown>)['detailed-architecture']
            : undefined;
        if (typeof next !== 'string' || !next) return href;
        href = next;
    }
    return href;
}
