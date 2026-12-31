import React from 'react';

export function ViewSwitch({ onShowJson }: { onShowJson: () => void }) {
    return (
        <div className="calm-view-switch" role="group" aria-label="Canvas or JSON">
            <button type="button" className="calm-view-switch-btn" aria-pressed="true">Canvas</button>
            <button type="button" className="calm-view-switch-btn" aria-pressed="false" onClick={onShowJson}>JSON</button>
        </div>
    );
}
