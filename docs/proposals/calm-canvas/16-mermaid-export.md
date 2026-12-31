# Mermaid export

## Problem / motivation

CalmStudio exports the open architecture as a Mermaid flowchart, either a `.mmd` file or a fenced block in a `.md` file, and it can show that text in a read-only pane. CALM Canvas exports SVG and CALM bundles. **Generate Spec** asks Copilot Chat to write Mermaid in another file. The canvas itself does not export Mermaid, so a diagram cannot be pasted into a Markdown design note without a second tool.

## Current behavior

### CalmStudio

Commit `185a79a1b` (backlog V14). `calm-studio/apps/studio/src/lib/io/mermaidExport.ts`:

- `architectureToMermaid` builds a `flowchart`
- `architectureToMermaidMarkdown` wraps it in a fence
- containment (`composed-of` and `deployed-in`) becomes subgraphs, not edges
- there is no Mermaid-to-CALM import
- the disabled calmscript tab was removed from the UI; `calm-studio/packages/calmscript` stays in the repo

Helpers: `sanitizeMermaidId`, `escapeMermaidLabel`, `buildContainmentMap`.

### CALM Canvas

Feature `import-export` posts `exportDiagram` with `format: 'svg'` (`useSvgExport.ts`). `DiagramExportService` can also write PNG; no caller sends PNG. Feature `generate-spec` posts `requestGenerateSpec` and opens Copilot Chat. It does not read a Mermaid string from the canvas. There is no Mermaid message.

## Proposed behavior

The export menu gains **Export Mermaid (.mmd)** and **Export Mermaid (.md)**.

The flowchart:

- one node per CALM node, id sanitized to Mermaid's id rules, label from `name` or else `unique-id`
- `connects` and `interacts` and other drawn source/destination relationships become edges
- `composed-of` and `deployed-in` become subgraphs; they are not also edges
- `options` becomes one edge per drawn pair
- labels escape quotes and newlines

The `.md` export is the same text inside a ` ```mermaid ` fence. The host asks for a path with `window.showSaveDialog` and writes the file. **Copy Mermaid** writes the flowchart to the clipboard with `vscode.env.clipboard`. **Open Mermaid** opens the same text in an untitled editor (`mermaid` or `markdown` for the fenced form) so the user can copy or save with the normal editor commands. There is no canvas overlay and no import.

SVG export, bundle export, and Generate Spec stay as they are.

## Implementation plan

1. Port `mermaidExport.ts` to `src/webview/features/import-export/mermaid.ts`. Take the in-memory architecture from `runtime.editedDocument` / the parsed document, not the SVG. Use the CALM relationship helpers already in the webview (`relationship-type.ts`, containment membership) instead of importing `@calmstudio/calm-core`.
2. Add toolbar or menu actions on the existing `import-export` feature. They build the string in the webview.
3. Extend `exportDiagram` so `format` may be `'mermaid-mmd'` or `'mermaid-md'`, and the payload carries `text` instead of an SVG data URL. `DiagramExportService` asks with `window.showSaveDialog` and writes UTF-8 with the matching default extension. Refuse a path outside the workspace if that service already restricts SVG writes; follow the same rule.
4. Add host commands for copy and for open-untitled. Copy uses `vscode.env.clipboard.writeText`. Open uses `workspace.openTextDocument` with no URI path, then `showTextDocument`. Neither command writes the architecture. Do not add a canvas overlay.
5. Do not add a Mermaid parser. Do not remove `packages/calmscript` (it is outside this extension).

### Edge cases

- An id that becomes empty after sanitizing uses `node` or `n_` plus the sanitized tail, matching `sanitizeMermaidId`.
- A name with `"` or a newline uses the Studio escape (quotes become apostrophes, newlines become spaces).
- A document with no nodes exports a flowchart with no nodes and still saves.
- Read-only drill can export. Export does not push undo.

## Acceptance criteria and tests

- A fixture with two nodes, one `connects`, and one `composed-of` produces a flowchart with one edge and one subgraph, and no edge for the containment.
- The `.md` form is the flowchart wrapped in a mermaid fence.
- `exportDiagram` is posted with the new format and the host writer receives the text.
- Copy Mermaid puts the flowchart on the clipboard. Open Mermaid shows an untitled editor. The canvas does not show an overlay.
- Node ids in the output match `[A-Za-z][A-Za-z0-9_]*`.
- Tests in `mermaid.test.ts` port the cases that matter from Studio's exporter (sanitized id, escaped label, containment map).

## Dependencies

None. Options edges look better after [03-custom-and-options-relationships.md](03-custom-and-options-relationships.md); until then export the `options` node list as edges with the same pair rule so the file does not need the canvas to have drawn them.
