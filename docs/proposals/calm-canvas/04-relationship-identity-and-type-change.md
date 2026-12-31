# Relationship ids and type changes

## Problem / motivation

CalmStudio assigns a new relationship an id from its ends and its type, and it refuses to store a canvas-generated id. Changing the type updates `relationship-type`, the drawing, and the metadata that belongs to the type, in one step. The description stays.

CALM Canvas assigns `rel-<timestamp>`. The type select only switches between `connects` and `interacts`, and it does not replace type-bound metadata. A line that started as a Svelte Flow `xy-edge` id in an older Studio file stays as it is, which is also what Studio does on open.

## Current behavior

### CalmStudio

Backlog V18. Id helper added with the relationship work in `86c38cc6c`. Type-bound metadata replacement is `replaceTypeBoundMetadata` in `calm-studio/apps/studio/src/lib/relationships/relationshipTypeChoice.ts`.

| Item | Location |
| --- | --- |
| Base id `{source}-{type}-{target}` slug, then `-2`, `-3`, … | `calm-studio/apps/studio/src/lib/relationships/relationshipId.ts` (`allocateRelationshipId`) |
| Slug rule | `calm-studio/apps/studio/src/lib/project/naming.ts` (`normalizeSlug`) |
| `xy-edge…` is not stored; existing ids are not renamed on open | `storedRelationshipIdFromEdge`, `isFlowGeneratedEdgeId` |
| `naming.patterns` is a file path template, not an id template | comment in `relationshipId.ts` |
| Type change rewrites the type, the drawing (line or container), and type-bound metadata | `EdgeProperties.svelte` type handler and `CalmCanvas.svelte` `changeEdgeType` |
| Description and unrelated metadata stay | `replaceTypeBoundMetadata` |

Type-bound keys are `defaults.metadata` of the previous and next pack types, the appearance keys when they equal the previous type's visual default, and the pack marker (`metadata.<packId>.relationship`, `calm-core-variant`). A key that only the previous type had is removed. A stored appearance value that differs from the previous default stays, so the user's color survives the type change.

### CALM Canvas

| Item | Location |
| --- | --- |
| New id `rel-${Date.now()}`, then `-2`, … while the id occurs in the edges or the file text | `newRelationshipId` in `src/webview/transforms/relationship-type.ts` |
| The properties panel can rename a node or relationship `unique-id`. The rename updates each place in the file that has that id | `IdField.tsx`, `rename-id.ts`, `App.tsx` `renameElement` |
| New ids must match `a-z`, `0-9`, and `-`, and must be unique in the file | `calm-plugins/vscode/AGENTS.md`, `src/core/ids.ts` |
| Type change | `changeType` in `relationship-type.ts`; `onEdgeUpdate` in `App.tsx` when `field === 'calmVariant'` |
| Interacts join / swap dialog | `RelationshipPrompt.tsx`, `combineCandidates` |
| Containment ids | `containment-<containerId>` in `calm-editor-transformer.ts` |

## Proposed behavior

A relationship created by a drag uses `allocateRelationshipId`: slug of `{source}-{type}-{target}` in lower case, with characters outside `a-z`, `0-9`, and `-` removed. An empty slug becomes `relationship`. If that id is already in the document or on an edge, append `-2`, `-3`, and so on.

Opening a file does not rename an id. These ids stay as stored until the user edits them in the properties panel:

- any id already in the file, including `rel-<timestamp>` and `xy-edge…`
- a containment id that the transformer already minted (`containment-…`)

A rename the user types still goes through `renameId`. This proposal changes only the id given to a new relationship.

`naming.patterns` from a CalmStudio project is not read.

Changing the type in the properties select or from a canvas context menu does all of the following in one undo step:

- writes the `relationship-type` from [03-custom-and-options-relationships.md](03-custom-and-options-relationships.md)
- switches the drawing between a line and a container when the core variant changes to or from `composed-of` or `deployed-in`
- replaces type-bound metadata as CalmStudio does
- keeps `description`
- drops `protocol` when the new type is not `connects` or `interacts`
- does not write appearance keys that were only pack defaults

The existing interacts prompt still runs when the new type is `interacts` and a join or a swap is possible. After the user confirms, the metadata replacement runs on the relationship that remains.

## Implementation plan

1. Replace the body of `newRelationshipId` with the slug allocator. Take source id, target id, and type id. Keep the uniqueness check against edges and `documentText`. Add `relationship-id.test.ts`.
2. Call it from `onConnect` and from any create path in documents 02 and 03. Do not call it from the parser, so open does not rename.
3. Add `replaceTypeBoundMetadata` in `relationship-type.ts`, ported from CalmStudio. Cover: marker swap, removal of keys unique to the old defaults, removal of appearance keys equal to the old visual default, retention of description and of other keys.
4. `onEdgeUpdate` for `calmVariant` builds the next document with `editedDocument` / `changeDocument` when the variant change also changes metadata or containment. A pure connects/interacts switch on one line can stay on the edge-data path if `joinEdgeMetadata` then writes the metadata patch in the same `emitChange`.
5. Switching to a containment type uses `makeContainment` so the line is removed and the node is parented. Switching away from containment uses the unparent path in `src/webview/transforms/canvas-edits.ts` and then creates the new line. One undo step.
6. Context menu: a right-click on a line opens the same choice list as the select. Reuse the builder. Backdrop click does not close the menu; Escape and a selection do. CalmStudio closes this menu on backdrop click; Canvas should follow the dialog rule in the [index](README.md) so the menu matches the other new dialogs.
7. Do not rename on `modelUpdated`. A test opens a file that contains `xy-edge__a` and asserts the id is unchanged after a layout change of another node.

### Edge cases

- Source or target id contains characters outside the slug set. They are stripped. Uniqueness still holds.
- The slug collides with a node id. The `-2` suffix applies. `src/core/ids.ts` treats every `unique-id` in the file as taken; pass node ids into the taken set as well.
- Type change to the same type is a no-op and does not push undo.
- Schema guard refusal leaves the previous type and metadata in place and surfaces `rejectedEdit`.

## Acceptance criteria and tests

- A new connects line from `payments-api` to `ledger` has id `payments-api-connects-ledger`. A second one has id `payments-api-connects-ledger-2`.
- Opening a file with `unique-id` `xy-edge__ab` does not change that id.
- Changing a pack connects type to another pack type removes the old marker, writes the new marker, and keeps `description`.
- A stored `line-color` that was only the old pack default disappears, and the new pack color paints without being written. A stored `line-color` the user chose remains.
- `protocol` is absent on the written `composed-of` relationship.
- Interacts combine still merges lines and repoints flows.
- Tests in `relationship-type.test.ts`, `App.relationships.test.tsx`, and `canvas-output-schema.test.ts`.

## Dependencies

Documents 01 and 03. Document 02 should call the allocator from this document. Containment switch reuses [07-containment-alt-drop.md](07-containment-alt-drop.md) if that has landed; otherwise it reuses today's `makeContainment`.
