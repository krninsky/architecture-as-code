import React from 'react';
import type { CanvasFeatureRuntime } from '../types';

export function AdrList({ runtime }: { runtime: CanvasFeatureRuntime }) {
    if (runtime.selectedNode || runtime.selectedEdge) return null;
    let adrs: string[] = [];
    try { adrs = (JSON.parse(runtime.documentText() || '{}') as { adrs?: string[] }).adrs ?? []; } catch { adrs = []; }
    const write = (next: string[]) => {
        const arch = JSON.parse(runtime.documentText() || '{}') as { adrs?: string[] };
        arch.adrs = next;
        runtime.changeDocument(runtime.editedDocument(arch));
    };
    return (
        <div aria-label="ADRs" style={{ padding: 12 }}>
            <strong>ADRs</strong>
            {adrs.map((adr) => (
                <div key={adr}>
                    <span>{adr}</span>
                    <button type="button" onClick={() => runtime.postMessage({ type: 'openAdr', ref: adr })}>View</button>
                    {!runtime.readonlyMode && <button type="button" onClick={() => write(adrs.filter((item) => item !== adr))}>Remove</button>}
                </div>
            ))}
            {!runtime.readonlyMode && <button type="button" onClick={() => {
                const value = 'adr.md';
                if (adrs.includes(value)) return;
                write([...adrs, value]);
            }}>Add</button>}
        </div>
    );
}
