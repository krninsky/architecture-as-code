# CALM Canvas proposals — port CalmStudio fork features

These documents propose how to bring the fork-specific CalmStudio editor features into CALM Canvas (`calm-plugins/vscode/`). Each file is one feature. They describe a later code change. This folder does not change the extension. Document 24 is not a Studio port: it makes Canvas the editor of the file and switches to JSON in the same tab.

The documents live outside the Docusaurus content root (`docs/docs/`). The site uses an explicit sidebar (`docs/sidebars.js`) and fails the build on a broken link (`onBrokenLinks: throw`). Keeping the proposals here leaves the published docs and the docs build unchanged. The same pattern is used for `docs/superpowers/`.

Source of the fork behavior:

- Requirements: `calm-studio/docs/BBR.MD` (V1–V20). Vxx (namespace root mapping) is out of scope there and here.
- Behavior checked against `calm-studio/apps/studio/src/lib/` on this branch.
- Canvas behavior checked against `calm-plugins/vscode/` (extension host, React webview, Zustand, typed messages).

An audit of `calm-plugins/vscode/` on this branch found that none of the 24 proposals is fully implemented. After upstream CALM Canvas changes were merged into this branch, documents 04, 06, 07, and 14 were updated for id rename, the node-style test, the new drag rules, and fit-the-view on drill. The proposals that already had a partial Canvas behavior keep that behavior in their "CALM Canvas" section. The audit corrected documents 02, 06, 07, 19, and 21 where the existing code was understated.

A later implementation follows `calm-plugins/vscode/AGENTS.md`: optional UI goes in `src/webview/features/<id>/feature.ts`, host I/O goes through `src/extension/types/messages.ts` and `src/extension/webview/canvas-panel.ts`, and a document write goes through `changeDocument` so the schema guard and one undo step apply. A dialog closes on OK, Cancel, Close, or Escape. A click on the backdrop does not close it. That is the CalmStudio rule from `2bd93446b`. Where VS Code already has the surface, the proposal uses it: custom editor, Problems, References, Tree View, Quick Pick, and the open or save dialog. A new default keybinding must not take a chord that VS Code already uses.

## Recommended order

Do the relationship documents first. Later documents name the one they need.

| Order | Document | Summary | phase |
| --- | --- | --- | --- |
| 1 | [01-relationship-appearance.md](01-relationship-appearance.md) | Paint line style, routing, colors, and description placement from stored metadata, then from the pack, without writing pack defaults. | F1 |
| 2 | [02-relationship-palette.md](02-relationship-palette.md) | Choose a relationship type in the palette and draw that type on the next drag. | F1 |
| 3 | [03-custom-and-options-relationships.md](03-custom-and-options-relationships.md) | Draw pack relationship types and `options` decisions, and keep a custom type across save. | F1 |
| 4 | [04-relationship-identity-and-type-change.md](04-relationship-identity-and-type-change.md) | Give a new relationship a stable slug id, and rewrite type-bound metadata when the type changes. | F1 |
| 5 | [05-relationship-hover.md](05-relationship-hover.md) | Highlight the line under the pointer and both of its nodes. | F1 |
| 6 | [06-node-style-round-trip.md](06-node-style-round-trip.md) | Show a node color that CalmStudio stored as `building-block-style`. | F5 |
| 7 | [07-containment-alt-drop.md](07-containment-alt-drop.md) | Nest or remove a node with Alt+drag, and open the hidden containment relationship from the container. Drop the `Ctrl+Shift+U` unparent binding. | F1 |
| 8 | [08-schema-metadata-editor.md](08-schema-metadata-editor.md) | Edit enum, array, and nested metadata from the schema. | F1 |
| 9 | [09-diagram-filter.md](09-diagram-filter.md) | Dim nodes that do not match the focus, a metadata value, or a node type. | F1 |
| 10 | [10-multi-select-align.md](10-multi-select-align.md) | Align, distribute, and size a multi-selection. | F1 |
| 11 | [11-radial-and-grid-layout.md](11-radial-and-grid-layout.md) | Add a radial layout and a square grid inside a container. | F1 |
| 12 | [12-container-aware-edge-routing.md](12-container-aware-edge-routing.md) | Route a line around nodes, and keep it inside a container that holds an end. | F2| 
| 13 | [13-duplicate-node-with-relationships.md](13-duplicate-node-with-relationships.md) | Copy a node with Ctrl+drag or Cmd+drag, and optionally copy its relationships. | F1 |
| 14 | [14-reference-nodes.md](14-reference-nodes.md) | Mark a reference node, keep its properties read-only, open the target with F12, and keep the parent undo. | F1 |
| 15 | [15-adr-preview.md](15-adr-preview.md) | List architecture ADRs. Open a local Markdown ADR in the VS Code Markdown editor. Preview Hub ADRs on the canvas. | F1 |
| 16 | [16-mermaid-export.md](16-mermaid-export.md) | Export the open architecture as a Mermaid flowchart. Copy uses the clipboard; show the text in an untitled editor. | F1 |
| 17 | [17-url-mapping.md](17-url-mapping.md) | Resolve a canonical URL through a CLI `url-mapping.json` before any network read. | F1 | 
| 18 | [18-find-neighbors-and-usage.md](18-find-neighbors-and-usage.md) | Find neighbors in a Quick Pick and insert the chosen references. Find usage with Find All References. | F1 |
| 19 | [19-hub-architecture-references.md](19-hub-architecture-references.md) | Browse Hub architectures in a Side Bar Tree View and drop a node in as a reference. Open a Hub architecture read-only. | F2 |
| 20 | [20-extract-node-to-diagram.md](20-extract-node-to-diagram.md) | Move a node and its contents into a new file chosen with the save dialog, and leave a reference behind. | F1 |
| 21 | [21-workspace-templates-and-patterns.md](21-workspace-templates-and-patterns.md) | Load architecture templates from workspace folders. Keep CALM native patterns from the local scan and from Hub. Edit a pattern on the canvas. | F1 |
| 22 | [22-spectral-rulesets.md](22-spectral-rulesets.md) | Run workspace Spectral rulesets in the Problems panel beside schema validation. | F3 |
| 23 | [23-workspace-node-reference.md](23-workspace-node-reference.md) | Insert a node from a Side Bar Tree View of workspace architectures onto the canvas as a reference stub. | F1 |
| 24 | [24-canvas-json-editor-toggle.md](24-canvas-json-editor-toggle.md) | Open Canvas as the file editor and switch to JSON in the same tab with `Ctrl+Shift+V`, without splitting the window. Keep the focused node or relationship across the switch. Use `TextDocument` undo. | F1 |

## Already in CALM Canvas

These CalmStudio behaviors already exist in `calm-plugins/vscode/`. The proposals do not rebuild them. They extend them where a later document says so.

| CalmStudio behavior | Where Canvas already does it |
| --- | --- |
| JSON extension packs (`*.extension.json`), including workspace, `calm.packs.folders`, and `calm.packs.enabled` | `src/extension/services/pack-loader-service.ts`, `src/packs/json/parsePack.ts`, message `packsLoaded` |
| Line style (solid, dashed, dotted) and routing (curve, elbow, straight), stored under `metadata._style` | `src/webview/transforms/edge-metadata.ts`, `src/webview/panels/EdgeProperties.tsx`, `src/webview/canvas/edges/TooltipEdge.tsx` |
| Relationship description field enabled for a string value | `EdgeProperties.tsx` (`7943dc975` fixed a CalmStudio callback bug; Canvas does not have that bug) |
| Direction, including reversing a line | `EdgeProperties.tsx` direction select; `changeType` in `src/webview/transforms/relationship-type.ts` |
| `composed-of` and `deployed-in` drawn as containers, members joined onto one relationship per container and type when the canvas writes | `src/webview/transforms/calm-parser.ts`, `calm-editor-transformer.ts`, `containment-membership.ts` |
| Shift while dragging flips the containment type | `App.tsx` `showDrop` / `stopDrag`, `src/webview/utils/drag-drop.ts` |
| A node or relationship `unique-id` can be renamed in the properties panel | `src/webview/panels/IdField.tsx`, `src/webview/transforms/rename-id.ts` |
| The view fits the diagram after a drill, a layout, or an import | `App.tsx` `fitView` |
| Saved positions in `metadata._layout` | `calm-editor-transformer.ts` `buildLayoutMap` |
| Node background and text color | `src/webview/features/appearance/` (writes `metadata._style`, reads old `standard-node-style`) |
| Minimap, pan, zoom, multi-select with Shift | React Flow in `App.tsx` |
| Undo and redo for the open document (50 steps) | `src/webview/stores/canvas-document.ts` |
| Drill into `detailed-architecture` and read-only standard nodes | `CanvasPanel.handleDrillInto` |
| Model search | `src/webview/panels/ModelPane.tsx` |
| Hub connect for standards, patterns, and controls | `src/extension/services/hub-client.ts`, `hub-asset-service.ts` |
| Patterns from `patterns/**/*.pattern.json` and from Hub | `src/webview/features/patterns/` |
| SVG and CALM bundle import and export | `src/webview/features/import-export/` |
| Schema, semantic, and control validation in the Problems panel | `src/core/validation.ts`, `src/extension/services/validation-diagnostics.ts` |
| The open file stays in sync with the text editor | `SyncCoordinator` in the extension host |

`parsePack.ts` reads `relationships[]` and then the canvas ignores those entries for drawing. Documents 01–04 use that parsed list.

## Intentionally excluded

| CalmStudio change | Reason |
| --- | --- |
| File tree, tabs, splitters, column resize, and the 3s file poll (`FileExplorerPanel.svelte`, `tabManager.ts`, `ColumnGrid.svelte`) | VS Code already provides the explorer, editor tabs, and the text editor. Canvas edits the active document. |
| Move file or folder and rewrite relative paths (`folderMove.ts`) | The explorer owns moves. A port would duplicate VS Code. |
| `.calmrj` project file, user-defaults overlay, naming profile, demo gate (`projectStore.svelte.ts`, `demoUi.ts`) | Canvas has no project file. `ui.demo` hides a Studio toolbar and two template tabs that Canvas does not have. Pack visibility is already `calm.packs.enabled`. Where a folder setting is required, the proposal uses a VS Code setting instead of `.calmrj`. |
| Docker image and Hub gateway HTTPS for Studio (`calm-studio/Dockerfile`, `calm-hub/deploy/nginx/local-https.conf` in `86c38cc6c`) | Deploy of the Studio SPA. Canvas is a VS Code extension. |
| Select/Pan toggle and Space-to-pan | Removed in Studio by V11. Canvas already pans on the background and selects with Shift. |
| Rename of existing `xy-edge` or `rel-<timestamp>` ids on open | Studio V18 leaves stored ids unchanged. Document 04 allocates new ids only. |
| Vxx namespace-root mapping | Marked "do not implement" in `calm-studio/docs/BBR.MD`. Document 17 covers the implemented `url-mapping.json` behavior. |
| Watching Hub or remote files | Studio refreshes Hub only from a button. Document 19 keeps that rule. |
| Confirm dialog when a node moves on the canvas | Studio explicitly does not ask. |
| Replacing the per-group metadata editors with a free JSON editor for keys outside the schema | Studio V18 keeps the group editors. Document 08 adds the schema dialog beside them. |
| Mermaid import, and deleting `calm-studio/packages/calmscript` | Studio V14 has no Mermaid import and keeps the calmscript package. |
| C4 breadcrumb filter and the animated flow overlay | Those came with upstream CalmStudio (`calm-suite`), not from the fork backlog in `BBR.MD`. Canvas is not required to copy them for this port. |
| Studio MCP server, GitHub Action, web component, and Docusaurus plugin | Separate packages. The diagram embed already lives in `@finos/calm-docusaurus-plugin`. |
