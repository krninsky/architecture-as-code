import type { CanvasFeatureDefinition } from '../types';
import { radialPositions, resolveRadialCenterId } from './radial';

export const layoutExtraFeature: CanvasFeatureDefinition = {
    id: 'layout-extra',
    toolbarActions: [{
        id: 'radial-layout',
        label: 'Radial',
        group: 'layout',
        order: 5,
        visibleWhen: 'editable',
        execute: (runtime) => {
            const top = runtime.nodes.filter((node) => !node.parentId);
            const center = resolveRadialCenterId(runtime.nodes, runtime.selectedNode?.id ?? null);
            if (!center) return;
            const positions = radialPositions(top.map((node) => node.id), center);
            runtime.setNodes((current) => current.map((node) => positions[node.id] ? { ...node, position: positions[node.id]! } : node));
            runtime.emitChange(true);
        },
    }],
};
