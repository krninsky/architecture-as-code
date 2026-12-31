import React, { useState } from 'react';

export function DuplicateDialog({ defaultName, onCancel, onOk }: {
    defaultName: string;
    onCancel: () => void;
    onOk: (name: string, copyRelationships: boolean) => void;
}) {
    const [name, setName] = useState(defaultName);
    const [copy, setCopy] = useState(() => {
        try { return sessionStorage.getItem('calm-canvas.duplicateRelationships') === 'true'; } catch { return false; }
    });
    return (
        <div className="calm-dialog-overlay">
        <div className="calm-dialog" role="dialog" aria-label="Duplicate node" onKeyDown={(e) => { if (e.key === 'Escape') onCancel(); }}>
            <input className="calm-input" aria-label="Name" value={name} onChange={(e) => setName(e.target.value)} />
            <label>
                <input type="checkbox" checked={copy} onChange={(e) => setCopy(e.target.checked)} />
                Duplicate relationships
            </label>
            <div className="calm-dialog-actions">
            <button type="button" className="calm-btn calm-btn-primary" disabled={!name.trim()} onClick={() => {
                try { sessionStorage.setItem('calm-canvas.duplicateRelationships', String(copy)); } catch { /* storage can throw */ }
                onOk(name.trim(), copy);
            }}>OK</button>
            <button type="button" className="calm-btn" onClick={onCancel}>Cancel</button>
            </div>
        </div>
        </div>
    );
}
