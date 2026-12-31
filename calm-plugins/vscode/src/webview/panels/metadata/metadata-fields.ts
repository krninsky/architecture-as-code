export interface MetadataField {
    path: string;
    kind: 'string' | 'number' | 'boolean' | 'enum' | 'array' | 'object' | 'json';
    enumValues?: string[];
    itemSchema?: Record<string, unknown>;
    properties?: MetadataField[];
}

const TOOL_KEYS = new Set(['_style', '_layout', 'building-block-style', 'source-standard-node', 'standard-node-type', 'standard-node-behaviour', 'standard-node-style']);

function kindOf(schema: Record<string, unknown>, value: unknown): MetadataField['kind'] {
    const enums = (schema.enum ?? schema.allowedValues) as unknown;
    if (Array.isArray(enums)) return 'enum';
    const type = schema.type;
    if (type === 'array' || Array.isArray(value)) return 'array';
    if (type === 'object' || (value && typeof value === 'object' && !Array.isArray(value) && schema.properties)) return 'object';
    if (type === 'number' || type === 'integer') return 'number';
    if (type === 'boolean') return 'boolean';
    if (type === 'string' || typeof value === 'string') return 'string';
    return 'json';
}

/** Field tree for the metadata properties a schema lists. Tool keys are omitted. */
export function metadataFieldsFromSchema(schema: Record<string, unknown> | undefined, value: unknown): MetadataField[] {
    const properties = schema?.properties as Record<string, Record<string, unknown>> | undefined;
    if (!properties) return [];
    const current = value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
    return Object.entries(properties)
        .filter(([key]) => !TOOL_KEYS.has(key))
        .map(([key, fieldSchema]) => {
            const fieldValue = current[key];
            const kind = kindOf(fieldSchema ?? {}, fieldValue);
            const enums = (fieldSchema?.enum ?? fieldSchema?.allowedValues) as unknown;
            return {
                path: key,
                kind,
                ...(Array.isArray(enums) ? { enumValues: enums.map(String) } : {}),
                ...(fieldSchema?.items && typeof fieldSchema.items === 'object' ? { itemSchema: fieldSchema.items as Record<string, unknown> } : {}),
                ...(kind === 'object' ? { properties: metadataFieldsFromSchema(fieldSchema, fieldValue) } : {}),
            };
        });
}

function findMetadataSchema(value: unknown): Record<string, unknown> | undefined {
    if (!value || typeof value !== 'object') return undefined;
    const record = value as Record<string, unknown>;
    const metadata = record.metadata as Record<string, unknown> | undefined;
    if (metadata?.properties) return metadata;
    for (const child of Object.values(record)) {
        const found = findMetadataSchema(child);
        if (found) return found;
    }
    return undefined;
}

export function metadataSchemaFromLocals(schemas: Array<Record<string, unknown>>): Record<string, unknown> | undefined {
    for (const schema of schemas) {
        const found = findMetadataSchema(schema.properties ?? schema);
        if (found) return found;
    }
    return undefined;
}
