// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { ReactFlowProvider, Position } from 'reactflow';
import { describe, expect, it } from 'vitest';
import { TooltipEdge } from './TooltipEdge';
import { useCanvasStore } from '../../stores/canvas-store';

describe('relationship hover', () => {
    it('marks the hovered line and leaves the document text unchanged', () => {
        useCanvasStore.setState({ documentText: '{"nodes":[]}', relationshipHover: null });
        const host = document.body.appendChild(document.createElement('div'));
        const root = createRoot(host);
        act(() => root.render(
            <ReactFlowProvider>
                <svg>
                    <TooltipEdge
                        id="e1"
                        source="a"
                        target="b"
                        sourceX={0}
                        sourceY={0}
                        targetX={40}
                        targetY={40}
                        sourcePosition={Position.Right}
                        targetPosition={Position.Left}
                        data={{ calmVariant: 'connects', description: 'uses', lineStyle: 'dotted', lineColor: '#a9e22c' }}
                    />
                </svg>
            </ReactFlowProvider>,
        ));
        const hit = host.querySelector('path[stroke="transparent"]')!;
        act(() => hit.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })));
        expect(useCanvasStore.getState().relationshipHover).toEqual({ edgeId: 'e1', sourceId: 'a', targetId: 'b' });
        expect(useCanvasStore.getState().documentText).toBe('{"nodes":[]}');
        expect(host.querySelector('path[stroke="#2563eb"]')).not.toBeNull();
        act(() => root.unmount());
        host.remove();
    });
});
