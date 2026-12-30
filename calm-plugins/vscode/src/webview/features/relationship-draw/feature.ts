import type { CanvasFeatureDefinition } from '../types';
import { RelationshipPalette } from './RelationshipPalette';

export const relationshipDrawFeature: CanvasFeatureDefinition = {
    id: 'relationship-draw',
    surfaces: { palette: RelationshipPalette },
};
