# Diagram filter

## Problem / motivation

On a large architecture the user needs to see the nodes tied to the selection, or the nodes that share a metadata value or a type, without deleting anything. CalmStudio dims the rest of the diagram for the session. CALM Canvas can search the model tree and fit the view to a match. It does not dim the other nodes.

## Current behavior

### CalmStudio

Backlog V5 and V6. Commit `6f867869b` added the filter. The mode is session-only and is not written to `.calmrj`.

| Item | Location |
| --- | --- |
| Modes: off, neighbors of the focused node, metadata key and value, node type | `calm-studio/apps/studio/src/lib/filter/diagramFilter.ts` |
| Match set | `computeFogMatchSet`, `computeFocusNeighborMatch`, `computeMetadataMatch`, `computeNodeTypeMatch` |
| Non-matches get class `diagram-fogged` | `applyFogClasses`, `DiagramFilterBar.svelte` |

Metadata keys come from the schemas in the document header. Values and node types are those present on the diagram, not the full schema enum.

### CALM Canvas

`ModelPane.tsx` filters the tree by text and calls `fitView`. Nothing sets an opacity on non-matching nodes. `transformCanvas` on a feature can decorate nodes without writing CALM (`src/webview/features/types.ts`).

## Proposed behavior

A filter bar on the canvas offers:

- **Off**
- **Neighbors** of the focused node (the selected node, or the selected edge's two ends)
- **Metadata**: a key select and a value select
- **Node type**: a type select

Matches stay at full opacity, including the edges between two matches. Everything else gets class `calm-fogged` (reduced opacity, no pointer change to the data). The user can still select a fogged node. Selecting it does not clear the filter.

The filter is session state. It is not written to the file, not undone, and not restored after the panel closes. Reload of the same file in the same panel keeps it.

Metadata keys are the keys present on nodes in the open document, excluding `_layout`, `_style`, `standard-node-style`, and `building-block-style`. Values are the distinct primitive values of the chosen key on this diagram. Node types are the distinct `node-type` values on this diagram. If a schema is loaded, the key select also includes schema property names that appear at least once; it does not list unused schema keys.

Neighbors mean a node that shares a drawn relationship or a containment relationship with the focus. The focus itself stays clear. When nothing is selected, Neighbors mode fogs every node and the bar says to select a node.

## Implementation plan

1. Feature `src/webview/features/diagram-filter/feature.ts` with an `overlay` surface for the bar and `transformCanvas` that adds `calm-fogged` to nodes and edges outside the match set.
2. Store the mode and the chosen key, value, and type on the feature's own state or on `canvas-store` as view state. Do not pass them to `changeDocument`.
3. Port `computeFogMatchSet` into `src/webview/features/diagram-filter/match.ts`. Containment counts as a relationship: a child matches a focused container and the container matches a focused child.
4. CSS in the webview: `.calm-fogged { opacity: 0.2 }`. Selected fogged nodes stay selectable (React Flow selection ring remains).
5. No host message.

### Edge cases

- A metadata value that is an object or array is omitted from the value select.
- The chosen value disappears because the user edited metadata. The filter stays on and the match set becomes empty; the bar keeps the missing value visible so the user can switch to Off.
- Options relationships (document 03) count their node ids as neighbors when those edges exist. Until then, only parsed relationships count.
- Read-only drill can use the filter.

## Acceptance criteria and tests

- Neighbors mode with `api` selected leaves `api` and its connected nodes clear and fogs the others. The document text is identical.
- Metadata mode `tier = 1` clears only nodes whose metadata contains that pair.
- Node-type mode `database` clears only databases.
- Off removes `calm-fogged` from every node.
- Undo after a move does not clear the filter.
- Tests in `match.test.ts` for each mode, including containment and an empty selection.

## Dependencies

None. Document 03 makes options neighbors visible. Document 14 does not block the filter on reference nodes.
