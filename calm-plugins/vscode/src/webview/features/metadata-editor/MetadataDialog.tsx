import React, { useState } from 'react';
import { metadataFieldsFromSchema, metadataSchemaFromLocals, type MetadataField } from '../../panels/metadata/metadata-fields';
import { useCanvasStore } from '../../stores/canvas-store';
import type { CanvasFeatureRuntime } from '../types';

function emptyItem(schema: Record<string, unknown> | undefined): unknown {
    if (schema?.type === 'number' || schema?.type === 'integer') return 0;
    if (schema?.type === 'boolean') return false;
    if (schema?.type === 'object') return {};
    return '';
}

export function MetadataDialog({ runtime, onClose }: { runtime: CanvasFeatureRuntime; onClose: () => void }) {
    const node = runtime.selectedNode;
    const schemas = useCanvasStore((state) => state.schemaOptions.localSchemas) as Array<Record<string, unknown>>;
    const schema = metadataSchemaFromLocals(schemas);
    const original = (node?.data as { metadata?: unknown } | undefined)?.metadata;
    const [draft, setDraft] = useState<Record<string, unknown>>(() =>
        original && typeof original === 'object' && !Array.isArray(original) ? { ...(original as Record<string, unknown>) } : {},
    );
    const fields = metadataFieldsFromSchema(schema, draft);
    const readOnly = runtime.readonlyMode;

    const setPath = (path: string, value: unknown) => setDraft((current) => ({ ...current, [path]: value }));

    const renderField = (field: MetadataField, value: unknown, onChange: (next: unknown) => void) => {
        if (field.kind === 'enum') {
            return (
                <select className="calm-select" aria-label={field.path} value={String(value ?? '')} disabled={readOnly} onChange={(e) => onChange(e.target.value)}>
                    {(field.enumValues ?? []).map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
            );
        }
        if (field.kind === 'array') {
            const items = Array.isArray(value) ? value : [];
            return (
                <div>
                    {items.map((item, index) => (
                        <div key={index}>
                            <input className="calm-input" aria-label={`${field.path}-${index}`} value={String(item ?? '')} disabled={readOnly} onChange={(e) => {
                                const next = [...items];
                                next[index] = e.target.value;
                                onChange(next);
                            }} />
                            <button type="button" className="calm-btn" disabled={readOnly} onClick={() => onChange(items.filter((_, i) => i !== index))}>Remove</button>
                        </div>
                    ))}
                    <button type="button" className="calm-btn" disabled={readOnly} onClick={() => onChange([...items, emptyItem(field.itemSchema)])}>Add</button>
                </div>
            );
        }
        if (field.kind === 'object') {
            const object = value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
            return (
                <div>
                    {(field.properties ?? []).map((child) => (
                        <label key={child.path}>{child.path}{renderField(child, object[child.path], (next) => onChange({ ...object, [child.path]: next }))}</label>
                    ))}
                </div>
            );
        }
        return <input className="calm-input" aria-label={field.path} value={String(value ?? '')} disabled={readOnly} onChange={(e) => onChange(e.target.value)} />;
    };

    const save = () => {
        if (!node || readOnly) return;
        const kept = original && typeof original === 'object' && !Array.isArray(original) ? { ...(original as Record<string, unknown>) } : {};
        for (const field of fields) kept[field.path] = draft[field.path];
        runtime.updateNode(node.id, 'metadata', kept);
        onClose();
    };

    return (
        <div className="calm-dialog-overlay">
        <div className="calm-dialog" role="dialog" aria-label="Metadata" onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}>
            {!schema && <p>The schema does not describe metadata.</p>}
            {fields.map((field) => (
                <label key={field.path}>{field.path}{renderField(field, draft[field.path], (next) => setPath(field.path, next))}</label>
            ))}
            <pre>{JSON.stringify(Object.fromEntries(fields.map((field) => [field.path, draft[field.path]])), null, 2)}</pre>
            <div className="calm-dialog-actions">
            <button type="button" className="calm-btn calm-btn-primary" onClick={save} disabled={readOnly}>Save</button>
            <button type="button" className="calm-btn" onClick={onClose}>Cancel</button>
            </div>
        </div>
        </div>
    );
}
