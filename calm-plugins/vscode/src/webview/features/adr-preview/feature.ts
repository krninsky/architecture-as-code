import type { CanvasFeatureDefinition } from '../types';
import { AdrList } from './AdrList';

export const adrPreviewFeature: CanvasFeatureDefinition = {
    id: 'adr-preview',
    surfaces: { properties: AdrList },
};
