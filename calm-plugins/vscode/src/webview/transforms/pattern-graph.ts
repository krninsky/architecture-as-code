function built(entry: unknown): Record<string, unknown> | null {
    const schema = entry as { properties?: Record<string, { const?: unknown }>; oneOf?: unknown[] };
    const source = schema?.oneOf?.[0] ?? schema;
    const properties = (source as { properties?: Record<string, { const?: unknown }> })?.properties;
    if (!properties) return null;
    const item: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(properties)) {
        if (value && typeof value === 'object' && 'const' in value) item[key] = value.const;
    }
    return Object.keys(item).length ? item : null;
}

export function isPatternDocument(value: unknown): boolean {
    const schema = value as { properties?: { nodes?: { prefixItems?: unknown } } };
    return Array.isArray(schema?.properties?.nodes?.prefixItems);
}

export function patternSchemaToArchitecture(schema: unknown): { nodes: unknown[]; relationships: unknown[] } {
    const properties = (schema as { properties?: { nodes?: { prefixItems?: unknown[] }; relationships?: { prefixItems?: unknown[] } } }).properties;
    return {
        nodes: (properties?.nodes?.prefixItems ?? []).map(built).filter(Boolean),
        relationships: (properties?.relationships?.prefixItems ?? []).map(built).filter(Boolean),
    };
}

export function architectureToPatternSchema(arch: { nodes?: unknown[]; relationships?: unknown[] }, previous: unknown): unknown {
    const schema = JSON.parse(JSON.stringify(previous ?? { type: 'object', properties: {} })) as { properties?: Record<string, unknown> };
    schema.properties ??= {};
    const item = (value: Record<string, unknown>) => ({
        type: 'object',
        properties: Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, { const: entry }])),
    });
    schema.properties.nodes = { type: 'array', prefixItems: (arch.nodes ?? []).map((node) => item(node as Record<string, unknown>)) };
    schema.properties.relationships = { type: 'array', prefixItems: (arch.relationships ?? []).map((rel) => item(rel as Record<string, unknown>)) };
    return schema;
}

export function patternChoices(schema: unknown): Array<{ index: number; labels: string[] }> {
    const items = (schema as { properties?: { nodes?: { prefixItems?: Array<{ oneOf?: Array<{ properties?: { name?: { const?: string } } }> }> } } }).properties?.nodes?.prefixItems ?? [];
    return items.flatMap((item, index) => item.oneOf?.length
        ? [{ index, labels: item.oneOf.map((option, at) => option.properties?.name?.const ?? `Choice ${at + 1}`) }]
        : []);
}
