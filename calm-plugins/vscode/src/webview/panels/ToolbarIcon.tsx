import React from 'react';

const paths: Record<string, React.ReactNode> = {
    'layout-down': <><rect x="5" y="1.5" width="6" height="3" rx="0.5" /><rect x="5" y="11.5" width="6" height="3" rx="0.5" /><path d="M8 4.5v7M6 9.5l2 2 2-2" /></>,
    'layout-right': <><rect x="1.5" y="5" width="3" height="6" rx="0.5" /><rect x="11.5" y="5" width="3" height="6" rx="0.5" /><path d="M4.5 8h7M9.5 6l2 2-2 2" /></>,
    grid: <><rect x="2" y="2" width="5" height="5" rx="0.5" /><rect x="9" y="2" width="5" height="5" rx="0.5" /><rect x="2" y="9" width="5" height="5" rx="0.5" /><rect x="9" y="9" width="5" height="5" rx="0.5" /></>,
    left: <><path d="M3 2v12" /><rect x="5" y="3.5" width="8" height="3" rx="0.5" /><rect x="5" y="9.5" width="5" height="3" rx="0.5" /></>,
    right: <><path d="M13 2v12" /><rect x="3" y="3.5" width="8" height="3" rx="0.5" /><rect x="6" y="9.5" width="5" height="3" rx="0.5" /></>,
    top: <><path d="M2 3h12" /><rect x="3.5" y="5" width="3" height="8" rx="0.5" /><rect x="9.5" y="5" width="3" height="5" rx="0.5" /></>,
    bottom: <><path d="M2 13h12" /><rect x="3.5" y="3" width="3" height="8" rx="0.5" /><rect x="9.5" y="6" width="3" height="5" rx="0.5" /></>,
    'center-h': <><path d="M8 2v12" /><rect x="3" y="3.5" width="10" height="3" rx="0.5" /><rect x="5" y="9.5" width="6" height="3" rx="0.5" /></>,
    'center-v': <><path d="M2 8h12" /><rect x="3.5" y="3" width="3" height="10" rx="0.5" /><rect x="9.5" y="5" width="3" height="6" rx="0.5" /></>,
    'distribute-h': <><rect x="2" y="4" width="3" height="8" rx="0.5" /><rect x="6.5" y="4" width="3" height="8" rx="0.5" /><rect x="11" y="4" width="3" height="8" rx="0.5" /></>,
    'distribute-v': <><rect x="4" y="2" width="8" height="3" rx="0.5" /><rect x="4" y="6.5" width="8" height="3" rx="0.5" /><rect x="4" y="11" width="8" height="3" rx="0.5" /></>,
    'same-width': <><rect x="3" y="3" width="10" height="4" rx="0.5" /><rect x="3" y="9" width="10" height="4" rx="0.5" /></>,
    'same-height': <><rect x="3" y="3" width="4" height="10" rx="0.5" /><rect x="9" y="3" width="4" height="10" rx="0.5" /></>,
    'same-size': <><rect x="3" y="3" width="10" height="10" rx="0.5" /><rect x="5.5" y="5.5" width="5" height="5" rx="0.5" /></>,
};

export function ToolbarIcon({ name }: { name: string }) {
    return (
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
            {paths[name]}
        </svg>
    );
}
