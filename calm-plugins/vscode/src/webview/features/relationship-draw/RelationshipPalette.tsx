import React from 'react';
import type { PackDefinition, RelationshipTypeEntry } from '@finos/calm-diagram/packs';
import { useCanvasStore } from '../../stores/canvas-store';
import { Section } from '../../panels/PalettePrimitives';
import { RelationshipIcon } from './RelationshipIcon';

export function PackRelationships({ pack, relationships, collapsed, onToggle }: {
    pack: PackDefinition;
    relationships: RelationshipTypeEntry[];
    collapsed: boolean;
    onToggle: () => void;
}) {
    const selected = useCanvasStore((state) => state.drawRelationshipTypeId);
    const readonly = useCanvasStore((state) => state.readonlyMode);
    if (relationships.length === 0) return null;
    return (
        <Section title={`RELATIONSHIPS (${relationships.length})`} collapsed={collapsed} onToggle={onToggle} borderColor={pack.color.stroke}>
            {relationships.map((rel) => (
                <button
                    key={rel.typeId}
                    type="button"
                    className="calm-palette-btn"
                    aria-pressed={selected === rel.typeId}
                    aria-label={rel.label}
                    title={rel.description ?? rel.label}
                    disabled={readonly}
                    onClick={() => useCanvasStore.getState().setDrawRelationshipTypeId(rel.typeId)}
                    style={{ borderLeftColor: pack.color.stroke }}
                >
                    <RelationshipIcon variant={rel.calmCoreVariant ?? rel.typeId} />
                    <span>{rel.label}</span>
                </button>
            ))}
        </Section>
    );
}
