import type { CanvasFeatureDefinition } from '../types';

// The drag handler stays in App.tsx. It detects Ctrl or Cmd and opens this dialog.
export const duplicateNodeFeature: CanvasFeatureDefinition = {
    id: 'duplicate-node',
};
