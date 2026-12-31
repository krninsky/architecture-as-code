import React, { useEffect, useState } from 'react';
import type { CanvasFeatureRuntime } from '../types';
import { renderSafeMarkdown } from './safe-markdown';

export function AdrList({ runtime }: { runtime: CanvasFeatureRuntime }) {
    const [draft, setDraft] = useState('');
    const [preview, setPreview] = useState<string | null>(null);
    useEffect(() => {
        const show = (event: Event) => setPreview((event as CustomEvent<string>).detail);
        window.addEventListener('calm-adr-preview', show);
        return () => window.removeEventListener('calm-adr-preview', show);
    }, []);
    if (runtime.selectedNode || runtime.selectedEdge) return null;
    let raw: unknown;
    try { raw = (JSON.parse(runtime.documentText() || '{}') as { adrs?: unknown }).adrs; } catch { raw = undefined; }
    if (raw !== undefined && !Array.isArray(raw)) return <pre>{JSON.stringify(raw, null, 2)}</pre>;
    const adrs = (raw as string[] | undefined) ?? [];
    const write = (next: string[]) => {
        const arch = JSON.parse(runtime.documentText() || '{}') as { adrs?: string[] };
        arch.adrs = next;
        runtime.changeDocument(runtime.editedDocument(arch));
    };
    return (
        <div className="calm-adr" aria-label="ADRs">
            <strong>ADRs</strong>
            {adrs.map((adr, index) => (
                <div className="calm-adr-row" key={`${adr}-${index}`}>
                    {runtime.readonlyMode ? <span>{adr}</span> : (
                        <input className="calm-input" aria-label={`ADR ${index}`} defaultValue={adr} onBlur={(e) => {
                            const value = e.target.value.trim();
                            if (!value || (value !== adr && adrs.includes(value))) { e.target.value = adr; return; }
                            write(adrs.map((item, at) => at === index ? value : item));
                        }} />
                    )}
                    <button type="button" className="calm-btn" onClick={() => runtime.postMessage({ type: 'openAdr', ref: adr })}>View</button>
                    {!runtime.readonlyMode && <button type="button" className="calm-btn" onClick={() => write(adrs.filter((_, at) => at !== index))}>Remove</button>}
                    {!runtime.readonlyMode && index > 0 && <button type="button" className="calm-btn" onClick={() => {
                        const next = [...adrs];
                        [next[index - 1], next[index]] = [next[index]!, next[index - 1]!];
                        write(next);
                    }}>Up</button>}
                </div>
            ))}
            {!runtime.readonlyMode && (
                <>
                    <div className="calm-adr-row">
                    <input className="calm-input" aria-label="New ADR" value={draft} onChange={(e) => setDraft(e.target.value)} />
                    <button type="button" className="calm-btn calm-btn-primary" onClick={() => {
                        const value = draft.trim();
                        if (!value || adrs.includes(value)) return;
                        write([...adrs, value]);
                        setDraft('');
                    }}>Add</button>
                    </div>
                </>
            )}
            {preview && (
                <div className="calm-dialog-overlay" data-adr-backdrop="" onClick={(e) => e.stopPropagation()}>
                <div className="calm-dialog" role="dialog" aria-label="ADR preview" onKeyDown={(e) => { if (e.key === 'Escape') setPreview(null); }}>
                    {renderSafeMarkdown(preview).map((node, index) => {
                        if (node.kind === 'table') return <table key={index}><tbody>{node.rows.map((row, r) => <tr key={r}>{row.map((cell) => <td key={cell}>{cell}</td>)}</tr>)}</tbody></table>;
                        if (node.kind === 'heading') return <h3 key={index}>{node.text}</h3>;
                        if (node.kind === 'list') return <ul key={index}>{node.items.map((item) => <li key={item}>{item}</li>)}</ul>;
                        return <p key={index}>{node.kind === 'text' ? node.text : node.text}</p>;
                    })}
                    <button type="button" className="calm-btn" onClick={() => setPreview(null)}>Close</button>
                </div>
                </div>
            )}
        </div>
    );
}

export function showAdrPreview(text: string): void {
    window.dispatchEvent(new CustomEvent('calm-adr-preview', { detail: text }));
}
