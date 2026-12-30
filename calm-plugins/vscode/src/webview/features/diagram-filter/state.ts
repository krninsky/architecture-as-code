import type { DiagramFilter } from './match';

export let diagramFilter: DiagramFilter = { mode: 'off' };

export function setDiagramFilter(next: DiagramFilter): void {
    diagramFilter = next;
}
