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
        <div role="dialog" aria-label="Duplicate node" onKeyDown={(e) => { if (e.key === 'Escape') onCancel(); }}>
            <input aria-label="Name" value={name} onChange={(e) => setName(e.target.value)} />
            <label>
                <input type="checkbox" checked={copy} onChange={(e) => setCopy(e.target.checked)} />
                Duplicate relationships
            </label>
            <button type="button" disabled={!name.trim()} onClick={() => {
                try { sessionStorage.setItem('calm-canvas.duplicateRelationships', String(copy)); } catch { /* storage can throw */ }
                onOk(name.trim(), copy);
            }}>OK</button>
            <button type="button" onClick={onCancel}>Cancel</button>
        </div>
    );
}
