import type { CanvasFeatureDefinition, CanvasFeatureRuntime } from '../types';
import { alignBoxes, type AlignAction } from './align';

const selected = (runtime: CanvasFeatureRuntime) => runtime.nodes.filter((node) => node.selected);

function apply(runtime: CanvasFeatureRuntime, action: AlignAction): void {
    if (runtime.readonlyMode) return;
    const nodes = selected(runtime);
    if (nodes.length < 2) return;
    const aligned = alignBoxes(nodes.map((node) => ({
        id: node.id,
        x: node.position.x,
        y: node.position.y,
        width: node.width ?? 160,
        height: node.height ?? 60,
        parentId: node.parentId,
    })), action);
    const byId = new Map(aligned.map((box) => [box.id, box]));
    runtime.setNodes((current) => current.map((node) => {
        const box = byId.get(node.id);
        if (!box) return node;
        return { ...node, position: { x: box.x, y: box.y }, width: box.width, height: box.height, style: { ...node.style, width: box.width, height: box.height } };
    }));
    runtime.emitChange(true);
}

const actions: Array<[AlignAction, string, number]> = [
    ['left', 'Align left', 10],
    ['right', 'Align right', 11],
    ['top', 'Align top', 12],
    ['bottom', 'Align bottom', 13],
    ['center-h', 'Center horizontally', 14],
    ['center-v', 'Center vertically', 15],
    ['distribute-h', 'Distribute horizontally', 16],
    ['distribute-v', 'Distribute vertically', 17],
    ['same-width', 'Same width', 18],
    ['same-height', 'Same height', 19],
    ['same-size', 'Same size', 20],
];

export const alignSelectionFeature: CanvasFeatureDefinition = {
    id: 'align-selection',
    toolbarActions: actions.map(([action, label, order]) => ({
        id: `align-${action}`,
        label,
        icon: action,
        group: 'layout',
        order,
        visibleWhen: (runtime) => selected(runtime).length >= 2 && (action.startsWith('distribute') ? selected(runtime).length >= 3 : true),
        disabledWhen: (runtime) => runtime.readonlyMode,
        execute: (runtime) => apply(runtime, action),
    })),
};
