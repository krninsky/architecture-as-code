import React, { useState } from 'react';
import type { CanvasFeatureRuntime } from '../types';
import { MetadataDialog } from './MetadataDialog';
import { metadataFieldsFromSchema, metadataSchemaFromLocals } from '../../panels/metadata/metadata-fields';
import { schemaMetadataKeys } from '../../panels/CustomMetadata';
import { useCanvasStore } from '../../stores/canvas-store';

export function MetadataEditorSurface({ runtime }: { runtime: CanvasFeatureRuntime }) {
    const [open, setOpen] = useState(false);
    const schemas = useCanvasStore((state) => state.schemaOptions.localSchemas) as Array<Record<string, unknown>>;
    const fields = metadataFieldsFromSchema(metadataSchemaFromLocals(schemas), (runtime.selectedNode?.data as { metadata?: unknown } | undefined)?.metadata);
    schemaMetadataKeys.clear();
    for (const field of fields) schemaMetadataKeys.add(field.path);
    if (!runtime.selectedNode) return null;
    return (
        <div style={{ padding: '0 12px 12px' }}>
            <button type="button" onClick={() => setOpen(true)}>Edit metadata</button>
            {open && <MetadataDialog runtime={runtime} onClose={() => setOpen(false)} />}
        </div>
    );
}
