/** Square grid for the children of one container. */
export function squareGridDimensions(count: number, columns?: number): { columns: number; rows: number } {
    const cols = columns && columns > 0 ? columns : Math.max(1, Math.ceil(Math.sqrt(count)));
    return { columns: cols, rows: Math.max(1, Math.ceil(count / cols)) };
}

export function packChildrenInSquareGrid(
    children: Array<{ id: string; width: number; height: number }>,
    columns?: number,
    gap = 24,
    padding = 40,
): { positions: Record<string, { x: number; y: number }>; width: number; height: number } {
    const { columns: cols } = squareGridDimensions(children.length, columns);
    const cellW = Math.max(0, ...children.map((child) => child.width));
    const cellH = Math.max(0, ...children.map((child) => child.height));
    const positions: Record<string, { x: number; y: number }> = {};
    children.forEach((child, index) => {
        const col = index % cols;
        const row = Math.floor(index / cols);
        positions[child.id] = { x: padding + col * (cellW + gap), y: padding + row * (cellH + gap) };
    });
    const rows = Math.max(1, Math.ceil(children.length / cols));
    return {
        positions,
        width: padding * 2 + cols * cellW + Math.max(0, cols - 1) * gap,
        height: padding * 2 + rows * cellH + Math.max(0, rows - 1) * gap,
    };
}
