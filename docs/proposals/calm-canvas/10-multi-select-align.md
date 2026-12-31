# Align a multi-selection

## Problem / motivation

CalmStudio can line up several selected nodes, give them the same size, and space them evenly. CALM Canvas can select several nodes with Shift and can move them. It has no align tools, so a hand-arranged diagram stays uneven unless the user runs the full auto-layout, which moves every node.

## Current behavior

### CalmStudio

Backlog V10 and V11. `calm-studio/apps/studio/src/lib/canvas/selectionAlign.ts` (`alignBoxes`) and the toolbar in `CalmCanvas.svelte`.

With two or more nodes selected the user can align left, right, center horizontally, top, bottom, or center vertically; distribute horizontally or vertically; and set the same width, the same height, or both. A selected container can also be arranged as a table. That action is specified in [11-radial-and-grid-layout.md](11-radial-and-grid-layout.md).

Selection itself: empty-canvas drag pans; drag on a selected node moves the group; Shift+click and Shift+marquee toggle membership. There is no Select/Pan switch.

### CALM Canvas

`App.tsx` sets `selectionKeyCode="Shift"`. The properties panel follows one node or one edge. Copy and paste copy one node (`pastedNode` in `canvas-edits.ts`). Positions persist through `metadata._layout` when any node moves (`applyCanvasEdit`).

Shift during a node drag is also the containment-type flip ([07-containment-alt-drop.md](07-containment-alt-drop.md)). Align must not take Shift.

## Proposed behavior

When two or more nodes are selected, the toolbar shows align actions:

| Action | Result |
| --- | --- |
| Align left, right, top, bottom | Shared edge |
| Center horizontally, center vertically | Shared center |
| Distribute horizontally, distribute vertically | Equal gaps between the outer pair; needs three or more nodes |
| Same width, same height, same size | Use the size of the first selected node |

The user can also align from the selection. One undo step updates positions and sizes and therefore `_layout`. Nodes inside a container move in parent coordinates so they stay inside that parent. A selection that mixes a container and a node outside it aligns the top-level boxes only; children move with their parent.

Distribute is disabled for fewer than three nodes. Same-size is disabled in read-only drill. A single selection does not show the actions.

Arrange-to-table stays in document 11 so layout algorithms live in one place.

## Implementation plan

1. Feature `src/webview/features/align-selection/feature.ts` with toolbar actions (`group: 'layout'`, `order` after the existing layout buttons). `visibleWhen` checks `selectedNodeIds.length >= 2`. React Flow stores a multi-selection on the nodes (`node.selected`). The feature reads `runtime.nodes`, not `runtime.selectedNode`, because that field is a single node.
2. Put `alignBoxes` in `src/webview/features/align-selection/align.ts`, a pure function of `{ id, x, y, width, height }`. Port the cases from `selectionAlign.ts`.
3. Apply the result with `runtime.setNodes`, then `runtime.emitChange(true)` so one `canvasChanged` writes `_layout`. Do not call `handleLayout`.
4. If the selection includes nodes with different parents, align only the nodes that share the parent of the first selected node, and leave the others unmoved. Show that in the button title.
5. Same width and height update the node `style.width` and `style.height` that the canvas already persists into `_layout.w` and `_layout.h`.

### Edge cases

- A pinned or locked node is not a Canvas concept. All selected nodes move.
- Distribution with overlapping nodes still runs; it does not refuse.
- Schema that rejects `_layout` uses the existing `unchecked-layout.ts` path. The align still changes the in-memory positions and sets `layoutNotSaved`.
- Read-only drill hides the actions.

## Acceptance criteria and tests

- Three nodes at different x positions align to the left x of the first and keep their y.
- Distribute horizontally on three nodes puts equal gaps and keeps the outer edges.
- Same size copies width and height from the first node.
- The written `_layout` matches the new boxes, and one undo restores the previous boxes.
- A selection of one node does not show the actions.
- Tests in `align.test.ts` for each action, including mixed parents.

## Dependencies

None. Document 11 adds the table action beside these buttons. Document 07 must keep Shift+drag as the containment flip; align does not use a modifier.
