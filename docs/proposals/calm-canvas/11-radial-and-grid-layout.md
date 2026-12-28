# Radial layout and container grid

## Problem / motivation

CalmStudio can lay a diagram out around a chosen center, and it can pack the children of a container into a near-square grid. CALM Canvas lays the whole diagram out with Dagre, top to bottom or left to right. A container's children stay where the user or Dagre put them. There is no radial layout and no "arrange this container" action.

## Current behavior

### CalmStudio

Backlog V6, V8, and V10. Commits `ed031f2a9` and `0039d9335`.

| Item | Location |
| --- | --- |
| Layout menu includes Radial | `calm-studio/apps/studio/src/lib/layout/elkLayout.ts` |
| ELK `elk.algorithm: radial`; a selected node becomes `elk.radial.centerId`, lifted to its top-level container | `layoutCalm`, `resolveRadialCenterId` |
| Other directions stay layered (`DOWN`, `RIGHT`, `UP`) | same file |
| Children packed with ELK `rectpacking` and `elk.aspectRatio: 1` | `elkLayout.ts` |
| Arrange to table uses `ceil(sqrt(n))` columns unless the user sets rows or columns | `layout/containerGrid.ts` (`squareGridDimensions`, `packChildrenInSquareGrid`, `containerSizeForChildren`) |
| The container grows to fit | `containerSizeForChildren` |

### CALM Canvas

`applyDagreLayout` in `src/webview/transforms/calm-parser.ts` uses `@dagrejs/dagre`. Rank separation is 120, node separation 80, edge separation 40. Toolbar buttons call `handleLayout` in `App.tsx` with `DOWN` or `RIGHT`. Containers are compound nodes. Positions are written to `metadata._layout`. There is no ELK dependency in the extension.

## Proposed behavior

The layout control keeps **↓ Layout** and **→ Layout** on Dagre, with the same spacing as today.

It adds **Radial**. If a node is selected, that node is the center. If the node sits inside a container, the center is the top-level container that holds it, matching Studio, so the ring is drawn around the system and not around an inner box. If nothing is selected, the implementation may pick the node with the most relationships. The user can run radial again after selecting a center.

It adds **Arrange in grid** when a container is selected. Children move into a square grid. Column count defaults to `ceil(sqrt(n))`. A small popover accepts an optional row count or column count. The container's width and height grow so the children fit, including the current padding. Child order is the order of `nodes` on the containment relationship, then any child that has no entry. One undo step writes `_layout` for the container and the children.

Radial and grid do not change relationship JSON except through `_layout`. They do not add or remove nodes.

## Implementation plan

1. Add ELK (`elkjs`) as a dependency of `calm-plugins/vscode` only if a small radial function is not enough. Prefer ELK for radial so the result matches Studio, and keep Dagre for the two existing buttons. Load ELK from the webview bundle. Do not send the graph to the extension host.
2. Feature `src/webview/features/layout-extra/feature.ts` adds the toolbar actions. They call a shared `relayout(nodes, edges, mode)` that returns the next nodes. `App.tsx` `handleLayout` stays the Dagre path. The feature then `setNodes` and `emitChange(true)`.
3. Port `resolveRadialCenterId` and `packChildrenInSquareGrid` into the feature folder. Grid math does not need ELK.
4. After radial, run the existing parent-size logic so a container still encloses its children. If ELK returns a position for a child, keep it.
5. The grid popover is a `modal` or a menu that closes on Apply, Cancel, or Escape. Backdrop click does not apply.
6. A pattern schema that rejects `_layout` uses `unchecked-layout.ts`. The canvas still shows the new positions and sets `layoutNotSaved`.

### Edge cases

- One child: the grid is one cell and the container grows to that child plus padding.
- A container with no children: Arrange in grid is disabled.
- Radial on a graph ELK rejects: leave positions unchanged and surface the error on the existing rejected-edit or a toolbar status. Do not write a partial layout.
- Read-only drill hides both actions.
- Down and right layout tests that already snapshot Dagre positions must stay green. Do not route those buttons through ELK.

## Acceptance criteria and tests

- ↓ Layout and → Layout still call Dagre. A fixture test compares positions to the current algorithm.
- Radial with a selected node places that node (or its top container) at the center and places the others off that point. The test can assert the center node's coordinates equal the average of the others within a tolerance, or assert `centerId` was passed into a mocked ELK.
- Arrange in grid on 5 children uses 3 columns (`ceil(sqrt(5))`). With columns set to 2, it uses 2 columns. The container width is at least the grid width.
- One undo restores the previous `_layout`.
- Tests in `container-grid.test.ts` and a radial center-id test. Mock ELK in the webview test.

## Dependencies

None. The toolbar sits with the align actions from [10-multi-select-align.md](10-multi-select-align.md). Either order is fine.
