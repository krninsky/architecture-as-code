import React from 'react';
import { getAllPacks } from '@finos/calm-diagram/packs';
import { useCanvasStore } from '../../stores/canvas-store';
import type { CanvasFeatureRuntime } from '../types';

export function RelationshipPalette({ runtime }: { runtime: CanvasFeatureRuntime }) {
    const searchQuery = runtime.paletteSearchQuery ?? '';
    const selected = useCanvasStore((state) => state.drawRelationshipTypeId);
    const readonly = useCanvasStore((state) => state.readonlyMode);
    useCanvasStore((state) => state.packRevision);
    const query = searchQuery.trim().toLowerCase();
    const packs = getAllPacks().filter((pack) => pack.id !== 'internal' && (pack.relationships?.length ?? 0) > 0);
    const selectedLabel = packs.flatMap((pack) => pack.relationships ?? []).find((rel) => rel.typeId === selected)?.label;
    return (
        <section>
            <h3 style={{ fontSize: 12, margin: '8px 0' }}>Relationships{selectedLabel ? ` — ${selectedLabel}` : ''}</h3>
            {packs.map((pack) => (
                <div key={pack.id}>
                    <div style={{ fontSize: 11, color: pack.color.stroke }}>{pack.label}</div>
                    {(pack.relationships ?? []).filter((rel) => !query || rel.label.toLowerCase().includes(query) || rel.typeId.toLowerCase().includes(query)).map((rel) => (
                        <button
                            key={rel.typeId}
                            type="button"
                            className="calm-palette-btn"
                            aria-pressed={selected === rel.typeId}
                            disabled={readonly}
                            onClick={() => useCanvasStore.getState().setDrawRelationshipTypeId(rel.typeId)}
                            style={{ borderLeftColor: pack.color.stroke }}
                        >
                            {rel.label}
                        </button>
                    ))}
                </div>
            ))}
        </section>
    );
}
