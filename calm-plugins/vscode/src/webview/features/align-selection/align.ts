export interface AlignBox {
    id: string;
    x: number;
    y: number;
    width: number;
    height: number;
    parentId?: string;
}

export type AlignAction =
    | 'left' | 'right' | 'top' | 'bottom'
    | 'center-h' | 'center-v'
    | 'distribute-h' | 'distribute-v'
    | 'same-width' | 'same-height' | 'same-size';

/** Aligns boxes that share the parent of the first box. */
export function alignBoxes(boxes: AlignBox[], action: AlignAction): AlignBox[] {
    if (boxes.length < 2) return boxes;
    const parent = boxes[0]!.parentId;
    const group = boxes.filter((box) => box.parentId === parent);
    const rest = boxes.filter((box) => box.parentId !== parent);
    if (group.length < 2) return boxes;
    const first = group[0]!;
    const next = group.map((box) => ({ ...box }));
    if (action === 'left') for (const box of next) box.x = Math.min(...group.map((item) => item.x));
    if (action === 'right') {
        const edge = Math.max(...group.map((item) => item.x + item.width));
        for (const box of next) box.x = edge - box.width;
    }
    if (action === 'top') for (const box of next) box.y = Math.min(...group.map((item) => item.y));
    if (action === 'bottom') {
        const edge = Math.max(...group.map((item) => item.y + item.height));
        for (const box of next) box.y = edge - box.height;
    }
    if (action === 'center-h') {
        const center = first.x + first.width / 2;
        for (const box of next) box.x = center - box.width / 2;
    }
    if (action === 'center-v') {
        const center = first.y + first.height / 2;
        for (const box of next) box.y = center - box.height / 2;
    }
    if (action === 'same-width' || action === 'same-size') for (const box of next) box.width = first.width;
    if (action === 'same-height' || action === 'same-size') for (const box of next) box.height = first.height;
    if ((action === 'distribute-h' || action === 'distribute-v') && group.length >= 3) {
        const horizontal = action === 'distribute-h';
        const ordered = [...next].sort((a, b) => horizontal ? a.x - b.x : a.y - b.y);
        const start = horizontal ? ordered[0]!.x : ordered[0]!.y;
        const endBox = ordered[ordered.length - 1]!;
        const end = horizontal ? endBox.x + endBox.width : endBox.y + endBox.height;
        const size = ordered.reduce((sum, box) => sum + (horizontal ? box.width : box.height), 0);
        const gap = (end - start - size) / (ordered.length - 1);
        let cursor = start;
        for (const box of ordered) {
            if (horizontal) box.x = cursor;
            else box.y = cursor;
            cursor += (horizontal ? box.width : box.height) + gap;
        }
    }
    return [...next, ...rest];
}
