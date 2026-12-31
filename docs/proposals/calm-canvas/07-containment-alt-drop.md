# Alt+drag containment and the container relationship

## Problem / motivation

CalmStudio creates and removes `composed-of` and `deployed-in` by Alt+dragging a node, and it can open the hidden relationship from the container header. CALM Canvas already draws those relationships as nesting and already merges members of one container and one type when it writes. The gesture and the header control are missing, so a user who learned the Studio canvas cannot nest a node without dropping it and then using the properties panel.

## Current behavior

### CalmStudio

Backlog V6 and V7. Commit `0039d9335`. V18 fixed Alt+drag so the relationship is actually written.

| Item | Location |
| --- | --- |
| On load, one relationship per variant and container; first `unique-id` kept; `nodes` is the union | `calm-studio/apps/studio/src/lib/stores/mergeContainmentRelationships.ts` |
| Hidden on the canvas; parent is a container | `calm-studio/apps/studio/src/lib/canvas/containment.ts` |
| Header icon lists the relationships and selects one for the properties panel | `canvas/nodes/ContainerRelIcon.svelte` |
| Plain drag does not parent | `CalmCanvas.svelte` reverts Svelte Flow auto-parenting |
| Alt+drag onto a node makes it the container | `handleNodeDragStop`, `eventHasAlt` |
| First containment on that parent asks `composed-of` or `deployed-in`; the choice is remembered per container | `ContainmentTypeDialog.svelte`, `containmentLastUsed.ts` |
| Later Alt+drop adds the node to the existing relationship of that type | `setContainmentMembers` |
| Alt+drag out removes the node from the relationship | `extractChildFromParent` |

### CALM Canvas

| Item | Location |
| --- | --- |
| Parser parents every member of every containment relationship, so two relationships for one container already draw as one container | `calm-parser.ts` (the loop that fills `containments`) |
| Writer keeps each existing relationship and the members that are still in that container. It does not collapse two `composed-of` relationships for the same container into one | `flowToCalm` in `calm-editor-transformer.ts` |
| New members join the first relationship of that type for the container | `src/webview/transforms/containment-membership.ts` and the `byVariant` loop in `flowToCalm` |
| Shift during drag selects the other type | `App.tsx` `showDrop` / `stopDrag`, `planDrop` in `src/webview/utils/drag-drop.ts` |
| A drop onto a plain node makes that node a container | `dropTargetAt` in `src/webview/utils/containment.ts`, `makeContainment` |
| An actor is not a drop target. A member can move to another container. A container can nest inside another container. A drop that would put a container into its own member is refused | `planDrop`, `applyDrop`, `drag-drop.test.ts` |
| Remove from container | `MembershipField.tsx` and `unparentDrawing` in `canvas-edits.ts`. The webview also unparents on `Ctrl+Shift+U` / `Cmd+Shift+U` (`App.tsx`). On Windows and macOS that chord is Show Output. |
| The **Container** checkbox turns an empty node into a container and back. A container with members stays one. An emptied container stays a container | `src/webview/panels/ContainerField.tsx` |
| An empty container is recorded on `_layout.container` | `calm-editor-transformer.ts` `buildLayoutMap` |

Shift is also the multi-select key (`selectionKeyCode="Shift"`). Do not give Shift a third meaning. Do not bind `Ctrl+Shift+U`.

## Proposed behavior

Alt+drag is an extra gesture. Shift+drag keeps today's type flip and today's box select.

- Alt+drag a node onto another node makes the target the container. If that container has no containment relationship yet, a dialog asks `composed-of` or `deployed-in`. The dialog stays open until the user chooses, cancels, or presses Escape. Cancel leaves both nodes unnested. The choice is remembered for that container for the session (`sessionStorage` key `calm-canvas.containment.<containerId>`).
- If that container already has a containment type, Alt+drop adds the node to that relationship. It does not ask again.
- Alt+drag a child out of its parent removes it from that relationship. The parent stays a container, including when it was the last member. Only the **Container** checkbox turns an empty container back into a plain node.
- Unparent stays on Alt+drag out and on the properties Membership field. Remove the webview handler for `Ctrl+Shift+U`. Do not add a default keybinding for that chord.
- A drop without Alt keeps today's parent-on-drop behavior. This proposal does not remove drop-to-nest. Studio disabled plain-drag parenting because Svelte Flow did it by accident. Canvas does it on purpose.
- The palette containment choice ([02-relationship-palette.md](02-relationship-palette.md)) still nests on a normal drag and does not use the Alt dialog.
- The container header shows a control that selects the hidden relationship and opens `EdgeProperties` for it. If both variants exist, the control lists both. Choosing one shows that relationship's id, description, and metadata. The line stays hidden.

Opening a file that has two `composed-of` relationships for the same container already shows every member (the parser parents each listed child). The file still holds both relationships. The file is not rewritten until the user changes membership of that container. That edit writes one relationship, keeps the first `unique-id`, unions `nodes`, and keeps description, metadata, and controls from the first relationship. A move of an unrelated node leaves both relationships in the file.

## Implementation plan

1. In `stopDrag` (`App.tsx`), if `event.altKey` is set, skip the Shift type flip and pass the Alt choice into `planDrop`. `applyDrop` already leaves, joins, and calls `makeContainment`. Do not add a second drop path.
2. Add `ContainmentTypeDialog` as a `modal` surface on feature `containment-gestures`, or as a small component rendered from `App.tsx` next to `RelationshipPrompt`. Prefer the feature. The dialog has two buttons and Cancel. Backdrop clicks do nothing.
3. Remember the last type per container id in `sessionStorage`. If a relationship already exists, skip the dialog and use that type.
4. Add a header button on the container node component (the React Flow container renderer under `src/webview/canvas/nodes/`). It sets `selectedEdgeId` to a synthetic selection `{ calmRelId, variant }` stored on the canvas store, and clears `selectedNodeId`. `EdgeProperties` already keys off the selected edge; build a transient edge from the relationship when no React Flow edge exists. Edits go through `onEdgeUpdate` and `flowToCalm`.
5. The parser already parents every member. Do not add a second view merge. In `flowToCalm`, when the user edits that container's membership, write the merged relationship (first id, union of nodes, first relationship's other fields) and omit the later ids. Until that edit, leave both relationships in the file. Add a regression test that moving an unrelated node does not merge and does not change the file's relationship array.
6. Reuse `containment-membership.ts` for "which relationship receives this member".
7. Remove the `Ctrl+Shift+U` unparent handler in `App.tsx`. Membership and Alt+drag out remain.

### Edge cases

- Alt+drag onto an actor, onto a descendant, or onto a second drawing of the same node: refuse, as `planDrop` does today.
- Alt+drag of a container into another container follows today's drop rule: the container nests, unless that would put it into its own member.
- The dialog opens and the user presses Ctrl+Z. The drag has not been committed yet, so undo is unchanged.
- Both variants already list the node (`both` in `containment-membership.ts`). Alt+drag out removes it from the variant that is drawn. The properties membership field remains the way to leave the other variant.
- Read-only drill ignores Alt.

## Acceptance criteria and tests

- Alt+drag of `worker` onto `platform` with no existing containment opens the dialog. Choosing `composed-of` writes one relationship whose `nodes` is `["worker"]`.
- A second Alt+drag onto that container adds the node and does not open the dialog.
- Alt+drag of the last child out removes the relationship.
- `Ctrl+Shift+U` on the canvas does not unparent. Show Output stays available.
- Shift+drag still flips the type and still box-selects. A test holds Shift without Alt and asserts the old class `calm-drop-composed-of` / `calm-drop-deployed-in`.
- Two stored `composed-of` relationships for one container render every member. Saving after a membership change writes one relationship and the first id. Saving after a move of a different node leaves both relationships in the file.
- The header control opens properties for the hidden relationship, and editing its description round-trips.
- Tests in `containment-membership.test.ts`, an `App` drag test, and `canvas-output-schema.test.ts`.

## Dependencies

None for the gesture. The header properties editor is more useful after [08-schema-metadata-editor.md](08-schema-metadata-editor.md). Document 02's palette nesting must not open this dialog.
