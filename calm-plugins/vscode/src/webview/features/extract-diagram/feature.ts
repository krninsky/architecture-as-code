import type { CanvasFeatureDefinition } from '../types';

export const extractDiagramFeature: CanvasFeatureDefinition = {
    id: 'extract-diagram',
    menuActions: [{
        id: 'extract-diagram',
        label: 'Extract to diagram',
        order: 20,
        visibleWhen: (runtime) => !runtime.readonlyMode && !!runtime.selectedNode,
        execute: (runtime) => {
            if (!runtime.selectedNode) return;
            runtime.postMessage({ type: 'requestExtractDiagram', rootId: runtime.selectedNode.id, document: runtime.documentText() });
        },
    }],
};
