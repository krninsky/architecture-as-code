import React, { useState } from 'react';
import type { CanvasFeatureRuntime } from '../types';
import { MetadataDialog } from './MetadataDialog';
import { metadataFieldsFromSchema, metadataSchemaFromLocals } from '../../panels/metadata/metadata-fields';
import { useCanvasStore } from '../../stores/canvas-store';

export function MetadataEditorSurface({ runtime }: { runtime: CanvasFeatureRuntime }) {
    const [open, setOpen] = useState(false);
    const schemas = useCanvasStore((state) => state.schemaOptions.localSchemas) as Array<Record<string, unknown>>;
    const metadata = (runtime.selectedNode?.data as { metadata?: unknown } | undefined)?.metadata;
    const fields = metadataFieldsFromSchema(metadataSchemaFromLocals(schemas), metadata);
    if (!runtime.selectedNode) return null;
    const preview = metadata && typeof metadata === 'object' && !Array.isArray(metadata)
        ? Object.fromEntries(fields.map((field) => [field.path, (metadata as Record<string, unknown>)[field.path]]))
        : {};
    return (
        <div style={{ padding: '0 12px 12px' }}>
            <button type="button" className="calm-btn" onClick={() => setOpen(true)}>Edit metadata</button>
            {fields.length > 0 && <pre>{JSON.stringify(preview, null, 2)}</pre>}
            {open && <MetadataDialog runtime={runtime} onClose={() => setOpen(false)} />}
        </div>
    );
}
