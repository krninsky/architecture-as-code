import React from 'react';
import { useCanvasStore } from '../../stores/canvas-store';
import type { CanvasFeatureRuntime } from '../types';
import { metadataKeys, metadataValues, type FilterMode } from './match';
import { diagramFilter, setDiagramFilter } from './state';

export function FilterBar({ runtime }: { runtime: CanvasFeatureRuntime }) {
    const nodes = runtime.nodes;
    const update = (patch: Partial<typeof diagramFilter>) => {
        setDiagramFilter({ ...diagramFilter, ...patch });
        useCanvasStore.setState({ packRevision: Date.now() });
    };
    return (
        <div className="calm-filter" aria-label="Diagram filter">
            <select className="calm-select" aria-label="Filter mode" value={diagramFilter.mode} onChange={(e) => update({ mode: e.target.value as FilterMode })}>
                <option value="off">Off</option>
                <option value="neighbors">Neighbors</option>
                <option value="metadata">Metadata</option>
                <option value="type">Node type</option>
            </select>
            {diagramFilter.mode === 'neighbors' && !runtime.selectedNode && <span>Select a node</span>}
            {diagramFilter.mode === 'metadata' && (
                <>
                    <select className="calm-select" aria-label="Metadata key" value={diagramFilter.key ?? ''} onChange={(e) => update({ key: e.target.value, value: undefined })}>
                        <option value="">Key</option>
                        {metadataKeys(nodes).map((key) => <option key={key} value={key}>{key}</option>)}
                    </select>
                    <select className="calm-select" aria-label="Metadata value" value={diagramFilter.value ?? ''} onChange={(e) => update({ value: e.target.value })}>
                        <option value="">Value</option>
                        {metadataValues(nodes, diagramFilter.key ?? '').map((value) => <option key={value} value={value}>{value}</option>)}
                        {diagramFilter.value && !metadataValues(nodes, diagramFilter.key ?? '').includes(diagramFilter.value) && (
                            <option value={diagramFilter.value}>{diagramFilter.value}</option>
                        )}
                    </select>
                </>
            )}
            {diagramFilter.mode === 'type' && (
                <select className="calm-select" aria-label="Node type" value={diagramFilter.nodeType ?? ''} onChange={(e) => update({ nodeType: e.target.value })}>
                    <option value="">Type</option>
                    {[...new Set(nodes.map((node) => String((node.data as { nodeType?: string }).nodeType ?? '')))].filter(Boolean).map((type) => (
                        <option key={type} value={type}>{type}</option>
                    ))}
                </select>
            )}
        </div>
    );
}
