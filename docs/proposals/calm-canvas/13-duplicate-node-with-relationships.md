# Duplicate a node with its relationships

## Problem / motivation

CalmStudio copies a node when the user Ctrl+drags or Cmd+drags it. A dialog asks for the name and whether to copy relationships inside the current file. CALM Canvas copies one node through the clipboard and assigns a new id. It does not offer the drag gesture or the relationship choice, so copying a node and its lines means several manual steps.

## Current behavior

### CalmStudio

Backlog V3. The dialog-freeze fix is covered by `calm-studio/apps/studio/src/tests/canvas/ctrlDuplicateFreeze.test.ts`.

| Item | Location |
| --- | --- |
| Ctrl/Cmd+drag restores the original and opens the dialog | `CalmCanvas.svelte` |
| Name field and checkbox "duplicate relationships" | `canvas/DuplicateNodeDialog.svelte` |
| Checkbox defaults off and is remembered | `sessionStorage` key `calm-studio.duplicateRelationships` |
| Relationships are copied only inside the current file; the other end is not cloned | `canvas/duplicateRelationships.ts` |
| The copy gets a new id | same helper |

### CALM Canvas

`pastedNode` in `src/webview/transforms/canvas-edits.ts` copies one selected node, assigns a new id, and offsets it. Paste is Ctrl+V or Cmd+V. There is no Ctrl+drag handler. New relationship ids will follow [04-relationship-identity-and-type-change.md](04-relationship-identity-and-type-change.md) once that lands; until then they use `newRelationshipId`.

## Proposed behavior

Ctrl+drag or Cmd+drag on a node:

- leaves the original where the drag started
- opens a dialog for the copy's name and a checkbox **Duplicate relationships**
- the checkbox defaults to off and remembers the last choice in `sessionStorage` (`calm-canvas.duplicateRelationships`)
- OK places the copy at the drop point with a new `unique-id` and the given name
- when the checkbox is on, each relationship in this document that touches the original is copied onto the new id; the other end stays the original other end; the copied relationship gets a new id
- Cancel leaves the document unchanged

The dialog closes on OK, Cancel, or Escape. A backdrop click does not close it. The name field stays editable for the whole time the dialog is open.

Clipboard paste stays as it is and does not copy relationships.

Relationships in other files are not copied. Containment is included: if the original is a child, the copy becomes a member of the same container; if the original is a container, its member list is not cloned unless those members were part of the drag (they are not). Copying a container does not copy its children.

## Implementation plan

1. In `handleNodeDragStart`, if `event.ctrlKey` or `event.metaKey` is set, record the start position and set a flag. In `handleNodeDragStop`, move the original node back, then open the dialog. Do not `emitChange` for the temporary move.
2. Feature `src/webview/features/duplicate-node/feature.ts` owns the `modal`. The drag handler in `App.tsx` sets store state `{ sourceId, position, defaultName }` that the feature reads. A feature cannot replace `handleNodeDragStop`; the core handler detects the modifier and delegates. Document that exception in the feature comment, the same way `onConnect` stays in `App.tsx` for document 02.
3. Port `duplicateRelationships` into `src/webview/transforms/duplicate-node.ts`. It returns the next nodes and edges. Relationship ids go through `newRelationshipId`. Node ids go through the existing id helper in `src/core/ids.ts`.
4. OK calls `setNodes` / `setEdges` and `emitChange(true)` once. The schema guard runs on that write. A refusal closes nothing and shows `rejectedEdit`; the original is still at the start position.
5. Remember the checkbox in `sessionStorage`. If storage throws, the default stays off.

### Edge cases

- Ctrl+drag in read-only drill does nothing.
- The name is empty. OK is disabled. The id is still generated from the name when OK becomes available; an empty name never reaches the allocator.
- The original has a `detailed-architecture` reference. The copy keeps that href. The user is duplicating the stub, not the other file.
- Ctrl+drag while Alt is also held. Alt wins only when Ctrl is absent. When both are held, duplicate wins and containment does not change. Document this so [07-containment-alt-drop.md](07-containment-alt-drop.md) and this gesture do not both run.
- The dialog must accept typing immediately (the Studio freeze). Do not rebuild the dialog on each canvas store tick. Keep the draft in the dialog's own state.

## Acceptance criteria and tests

- Ctrl+drag shows the dialog and the original node is back at its start. Cancel does not change the file.
- OK with the checkbox off adds one node, no new relationships, and a new id.
- OK with the checkbox on copies each in-document relationship and leaves the far node in place. A connects from `a` to `b`, duplicated from `a`, writes a connects from `a-copy` to `b`.
- The second duplicate remembers a checked box.
- Paste still copies one node and no relationships.
- Tests in `duplicate-node.test.ts` and a dialog render test that types a name and asserts the field keeps the text.

## Dependencies

Document 04 for relationship ids. The duplicate can call `newRelationshipId` before that change. Document 07: Ctrl and Alt must not both mutate.
