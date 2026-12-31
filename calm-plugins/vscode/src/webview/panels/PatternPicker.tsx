import React, { useState } from 'react';
import type { StandardNodeDef } from '../../core/asset-types';
import { useCanvasStore } from '../stores/canvas-store';
import { instantiateFromPattern } from './pattern-instantiation';
import { patternChoices } from '../transforms/pattern-graph';

interface PatternEntry { id: string; name: string; description: string; category: string; schema: unknown }

interface PatternPickerProps {
    visible: boolean;
    mode?: 'new' | 'apply';
    patterns: PatternEntry[];
    onApply: (arch: any, patternId: string) => void;
    onClose: () => void;
}

export function PatternPicker({ visible, mode = 'apply', patterns, onApply, onClose }: PatternPickerProps) {
    const [search, setSearch] = useState('');
    const [pending, setPending] = useState<PatternEntry | null>(null);
    const [choice, setChoice] = useState(0);
    if (!visible) return null;

    const filtered = patterns.filter((p) =>
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.description.toLowerCase().includes(search.toLowerCase())
    );

    const categoryGroups = new Map<string, PatternEntry[]>();
    for (const p of filtered) {
        const cat = p.category || 'General';
        if (!categoryGroups.has(cat)) categoryGroups.set(cat, []);
        categoryGroups.get(cat)!.push(p);
    }

    const applySchema = (entry: PatternEntry, schema: unknown) => {
        const standardNodes = useCanvasStore.getState().standardNodes as StandardNodeDef[];
        const arch = instantiateFromPattern(schema, standardNodes, entry.id);
        onApply(arch, entry.id);
        onClose();
    };
    const handleApply = (entry: PatternEntry) => {
        if (patternChoices(entry.schema).length > 0) { setPending(entry); return; }
        applySchema(entry, entry.schema);
    };

    return (
        <div style={overlayStyle} role="dialog" aria-label={mode === 'new' ? 'New from Pattern' : 'Apply Pattern'}>
            <div style={modalStyle}>
                <div style={headerStyle}>
                    <h3 style={{ margin: 0, fontSize: '14px', fontWeight: 600 }}>{mode === 'new' ? 'New from Pattern' : 'Apply Pattern'}</h3>
                    <button onClick={onClose} style={closeBtnStyle}>&times;</button>
                </div>
                <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search patterns..." style={searchStyle} />
                <div style={{ flex: 1, overflowY: 'auto', padding: '12px' }}>
                    {[...categoryGroups.entries()].map(([cat, items]) => (
                        <div key={cat} style={{ marginBottom: '16px' }}>
                            <div style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--calm-fg-muted)', marginBottom: '8px' }}>{cat}</div>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '8px' }}>
                                {items.map((p) => (
                                    <button key={p.id} onClick={() => handleApply(p)} style={cardStyle}>
                                        <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--calm-fg)' }}>{p.name}</div>
                                        <div style={{ fontSize: '10px', color: 'var(--calm-fg-muted)', marginTop: '4px', lineHeight: 1.3 }}>{p.description}</div>
                                    </button>
                                ))}
                            </div>
                        </div>
                    ))}
                    {filtered.length === 0 && <div style={{ textAlign: 'center', color: 'var(--calm-fg-muted)', fontSize: '12px', padding: '40px' }}>No patterns found</div>}
                </div>
            </div>
            {pending && (
                <div className="calm-dialog-overlay">
                <div className="calm-dialog" role="dialog" aria-label="Pattern choices" onKeyDown={(e) => { if (e.key === 'Escape') setPending(null); }}>
                    {patternChoices(pending.schema).map((group) => (
                        <select className="calm-select" key={group.index} aria-label="Choice" value={choice} onChange={(e) => setChoice(Number(e.target.value))}>
                            {group.labels.map((label, index) => <option key={label} value={index}>{label}</option>)}
                        </select>
                    ))}
                    <div className="calm-dialog-actions">
                    <button type="button" className="calm-btn calm-btn-primary" onClick={() => {
                        const schema = JSON.parse(JSON.stringify(pending.schema));
                        const items = schema.properties.nodes.prefixItems;
                        for (const group of patternChoices(pending.schema)) items[group.index] = items[group.index].oneOf[choice];
                        applySchema(pending, schema);
                        setPending(null);
                    }}>OK</button>
                    <button type="button" className="calm-btn" onClick={() => setPending(null)}>Cancel</button>
                    </div>
                </div>
                </div>
            )}
        </div>
    );
}

const overlayStyle: React.CSSProperties = { position: 'fixed', inset: 0, background: 'var(--calm-overlay)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 };
const modalStyle: React.CSSProperties = { width: '600px', maxWidth: '90vw', maxHeight: '80vh', background: 'var(--calm-bg)', borderRadius: '12px', border: '1px solid var(--calm-border-heavy)', display: 'flex', flexDirection: 'column', overflow: 'hidden' };
const headerStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 16px', borderBottom: '1px solid var(--calm-border)' };
const closeBtnStyle: React.CSSProperties = { border: 'none', background: 'transparent', color: 'var(--calm-fg)', cursor: 'pointer', fontSize: '18px' };
const searchStyle: React.CSSProperties = { margin: '12px 16px 0', padding: '8px 12px', fontSize: '12px', color: 'var(--calm-fg)', background: 'var(--calm-bg-input)', border: '1px solid var(--calm-border-input)', borderRadius: '6px', outline: 'none' };
const cardStyle: React.CSSProperties = { padding: '12px', background: 'var(--calm-bg-secondary)', border: '1px solid var(--calm-border)', borderRadius: '8px', cursor: 'pointer', textAlign: 'left' };
