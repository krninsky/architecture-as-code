import React from 'react';

const paths: Record<string, React.ReactNode> = {
    connects: <><path d="M2 8h9" /><path d="M9 5.5 12.5 8 9 10.5" /><circle cx="13.5" cy="8" r="1.2" /></>,
    'composed-of': <><rect x="2" y="2" width="12" height="12" rx="1" /><rect x="5" y="5" width="6" height="6" rx="0.5" /></>,
    'deployed-in': <><rect x="2" y="4" width="12" height="10" rx="1" /><path d="M8 2v6M6 6l2 2 2-2" /></>,
    interacts: <><circle cx="4" cy="8" r="2" /><circle cx="12" cy="8" r="2" /><path d="M6 8h4" /></>,
    options: <><path d="M3 4h4v8H3z" /><path d="M9 4h4v8H9z" /><path d="M7 8h2" /></>,
};

export function RelationshipIcon({ variant }: { variant?: string }) {
    return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
            {paths[variant ?? ''] ?? <><path d="M2 8h12" /><path d="M10 5.5 13.5 8 10 10.5" /></>}
        </svg>
    );
}
