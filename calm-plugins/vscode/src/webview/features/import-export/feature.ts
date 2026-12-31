import type { CanvasFeatureDefinition } from '../types';
import {
    notifyRequestExportBundle,
    notifyRequestImportBundle,
    notifyRequestImportSvg,
} from '../../stores/sync-bridge';
import { ImportExportFeatureSurface } from './ImportExportFeatureSurface';
import { requestSvgExport } from './commands';
import { architectureToMermaid, mermaidMarkdown } from './mermaid';

export const importExportFeature: CanvasFeatureDefinition = {
    id: 'import-export',
    toolbarActions: [
        { id: 'exportSvg', label: 'Export SVG', title: 'Export the canvas as an SVG', group: 'import-export', order: 10, execute: () => requestSvgExport.emit() },
        { id: 'importSvg', label: 'Import SVG', title: 'Import an SVG diagram as CALM architecture', group: 'import-export', order: 20, visibleWhen: 'editable', execute: notifyRequestImportSvg },
        { id: 'exportBundle', label: 'Export Bundle', title: 'Export CALM bundle (ZIP with dependencies)', group: 'import-export', order: 30, execute: notifyRequestExportBundle },
        { id: 'importBundle', label: 'Import Bundle', title: 'Import CALM bundle (ZIP archive)', group: 'import-export', order: 40, execute: notifyRequestImportBundle },
        { id: 'exportMermaid', label: 'Export Mermaid', title: 'Export the architecture as Mermaid', group: 'import-export', order: 50, execute: (runtime) => {
            const text = architectureToMermaid(JSON.parse(runtime.documentText()));
            runtime.postMessage({ type: 'exportDiagram', format: 'mermaid-mmd', data: text });
        } },
        { id: 'exportMermaidMd', label: 'Export Mermaid MD', title: 'Export the architecture as Mermaid Markdown', group: 'import-export', order: 50, execute: (runtime) => {
            const text = mermaidMarkdown(architectureToMermaid(JSON.parse(runtime.documentText())));
            runtime.postMessage({ type: 'exportDiagram', format: 'mermaid-md', data: text });
        } },
        { id: 'copyMermaid', label: 'Copy Mermaid', title: 'Copy the Mermaid flowchart', group: 'import-export', order: 51, execute: (runtime) => {
            runtime.postMessage({ type: 'copyMermaid', text: architectureToMermaid(JSON.parse(runtime.documentText())) });
        } },
        { id: 'openMermaid', label: 'Open Mermaid', title: 'Open the Mermaid flowchart', group: 'import-export', order: 52, execute: (runtime) => {
            runtime.postMessage({ type: 'openMermaid', text: architectureToMermaid(JSON.parse(runtime.documentText())) });
        } },
    ],
    surfaces: { overlay: ImportExportFeatureSurface },
};