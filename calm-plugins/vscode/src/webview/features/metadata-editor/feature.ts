import type { CanvasFeatureDefinition } from '../types';
import { MetadataEditorSurface } from './MetadataEditorSurface';

export const metadataEditorFeature: CanvasFeatureDefinition = {
    id: 'metadata-editor',
    surfaces: { properties: MetadataEditorSurface },
};
