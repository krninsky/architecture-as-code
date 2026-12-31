import type { CanvasFeatureDefinition } from '../types';
import { FilterBar } from './FilterBar';
import { computeFogMatchSet } from './match';
import { diagramFilter } from './state';
import { useCanvasStore } from '../../stores/canvas-store';

export const diagramFilterFeature: CanvasFeatureDefinition = {
    id: 'diagram-filter',
    surfaces: { overlay: FilterBar },
    transformCanvas: (view) => {
        const focus = useCanvasStore.getState().selectedNodeId;
        const matched = computeFogMatchSet(diagramFilter, view.nodes, view.edges, focus);
        if (!matched) return view;
        const fog = (id: string, className?: string) => matched.has(id) ? className : [className, 'calm-fogged'].filter(Boolean).join(' ');
        return {
            nodes: view.nodes.map((node) => ({ ...node, className: fog(node.id, node.className) })),
            edges: view.edges.map((edge) => ({
                ...edge,
                className: matched.has(edge.source) && matched.has(edge.target) ? edge.className : [edge.className, 'calm-fogged'].filter(Boolean).join(' '),
            })),
        };
    },
};
