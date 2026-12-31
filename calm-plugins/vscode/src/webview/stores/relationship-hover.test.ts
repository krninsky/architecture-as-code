import { describe, expect, it } from 'vitest';
import { useCanvasStore } from './canvas-store';

describe('relationship hover', () => {
    it('records the hovered line and clears it', () => {
        useCanvasStore.getState().setRelationshipHover({ edgeId: 'e1', sourceId: 'a', targetId: 'b' });
        expect(useCanvasStore.getState().relationshipHover?.edgeId).toBe('e1');
        useCanvasStore.getState().setRelationshipHover(null);
        expect(useCanvasStore.getState().relationshipHover).toBeNull();
        expect(useCanvasStore.getState().documentText).toBe('');
    });
});
