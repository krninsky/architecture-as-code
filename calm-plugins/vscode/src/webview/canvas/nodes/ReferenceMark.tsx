import React from 'react';
import { isReferenceNode } from '../../transforms/reference-node';

/** Glasses mark for a node whose details name a detailed architecture. */
export function ReferenceMark({ details }: { details: unknown }) {
    if (!isReferenceNode(details)) return null;
    return <span title="Reference" aria-label="Reference" style={{ position: 'absolute', top: 2, right: 4, fontSize: 12 }}>👓</span>;
}
