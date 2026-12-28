# Relationship type in the palette

## Problem / motivation

In CalmStudio the user picks a relationship type in the palette. The next drag from node to node creates that type, including a containment type that nests the target. CALM Canvas always creates `connects`, or `interacts` when the source is an actor. The pack relationship list is loaded and never offered.

## Current behavior

### CalmStudio

Commit `86c38cc6c`. Backlog V20 in `calm-studio/docs/BBR.MD`.

| Item | Location |
| --- | --- |
| Palette section **Relationships**, one group per enabled pack that has relationship types | `calm-studio/apps/studio/src/lib/palette/NodePalette.svelte` |
| Session selection | `calm-studio/apps/studio/src/lib/palette/drawRelationshipType.svelte.ts` |
| Default when nothing is selected | `connects` (`canvas/edgeTypes.ts`, `DEFAULT_EDGE_TYPE`) |
| Drag creates the selected type | `handleConnect` in `calm-studio/apps/studio/src/lib/canvas/CalmCanvas.svelte` |
| `composed-of` or `deployed-in` nests and hides the line | same handler, with `canvas/containment.ts` |
| Alt+drag nesting is unchanged by the palette choice | `handleNodeDragStop` |

The choice lasts for the session. It is not written to the file. The section title shows the selected label.

### CALM Canvas

| Item | Location |
| --- | --- |
| Palette lists containers and pack nodes only | `calm-plugins/vscode/src/webview/panels/NodePalette.tsx` |
| New line | `onConnect` in `calm-plugins/vscode/src/webview/App.tsx` |
| Variant | `interacts` when `isActor(source)`, otherwise `connects` |
| Pack relationships parsed, then unused for drawing | `PackDefinition.relationships` from `parsePack.ts` |
| Pack `relationshipDefaults.metadata` parsed onto the pack and never copied onto a new line | `parsePack.ts` (`relationshipDefaults`); `onConnect` in `App.tsx` |
| A dropped pack node already copies `defaults.metadata` | `App.tsx` drop handler (`resolvePackNode`) |
| Palette feature slot | `CanvasFeatureSlot` value `palette`; `NodePalette` renders `renderFeatureContent` |

## Proposed behavior

Under the node sections, the palette shows **Relationships**. Each enabled pack that has at least one relationship type is a group. A pack with none is omitted. The group uses the pack label and the pack color on the row, as the node sections do.

A click selects that type for the rest of the webview session. The section title shows its label. Until the user clicks, a drag draws `connects`, except the existing actor rule: a drag from an actor still draws `interacts` when the palette selection is the default `connects`. An explicit click on `connects` or `interacts` overrides that default for later drags.

The next node-to-node drag:

- Draws a line of the selected core variant (`connects` or `interacts`), with the pack visual defaults from [01-relationship-appearance.md](01-relationship-appearance.md) applied in memory only.
- For `composed-of` or `deployed-in`, nests the target in the source using the same containment write as a drop into a container. No line is stored. Alt+drag from [07-containment-alt-drop.md](07-containment-alt-drop.md) stays as specified there and does not read this selection.
- For a pack type, follows [03-custom-and-options-relationships.md](03-custom-and-options-relationships.md).

Search in the palette filters relationship rows with the same query as nodes. Read-only drill hides the section or ignores the click and the drag. The selection survives a file reload in the same panel and clears when the panel is closed.

After save and reopen, the properties type control shows the type that was stored, including a pack type recorded as `metadata.<packId>.relationship`. The palette selection itself is not restored from the file.

## Implementation plan

1. Add `drawRelationshipTypeId: string | null` to `useCanvasStore` in `src/webview/stores/canvas-store.ts`. `null` means the default. Do not put it in the document or in undo history.
2. Add feature `src/webview/features/relationship-draw/feature.ts` with a `palette` surface. The surface reads `getAllPacks()` after `packRevision` changes, skips packs with an empty `relationships` list, and writes the store on click. Follow `calm.packs.enabled` the same way `NodePalette` does.
3. In `App.tsx` `onConnect`, read the store before choosing `interacts` or `connects`.
   - Selected core line type: pass that variant into the existing `drawn(...)` call. Keep the duplicate-endpoint check and the interacts self-check.
   - Selected `composed-of` or `deployed-in`: do not call `addEdge`. Call the containment path that `makeContainment` / `handleNodeDragStop` already uses, with the source as container and the target as member. If the target is an actor, refuse, as a drop onto an actor is refused today.
   - Selected pack type: delegate to the builder in document 03. Until that document is implemented, a pack type with `calmCoreVariant` of `connects` or `interacts` draws that core variant and does not write the pack id.
4. Copy non-visual `relationshipDefaults.metadata` and the type's `defaults.metadata` onto the new relationship. The pack loader already stores `relationshipDefaults` (`parsePack.ts`). Do not copy it again from the pack file. Skip the five appearance keys. `scaffoldRelationshipMetadata` in `calm-studio/packages/extensions/src/metadata/scaffoldMetadata.ts` is the rule to copy. The node drop path already copies node `defaults.metadata`; reuse that idea and do not change the node drop.
5. The properties `<select>` in `EdgeProperties.tsx` lists the same choices as the palette, plus the type already stored when it is not in the list. Changing it is document 04. This document only fills the list so the palette and the panel agree.
6. No new extension message. Packs are already delivered with `packsLoaded`.

### Edge cases

- Second line between the same handles is still refused for line types.
- A containment selection whose target is already inside that container does not add a second membership.
- A container cannot become a child of its own descendant. Reuse the check in `handleNodeDragStop`.
- `internal` pack stays hidden.

## Acceptance criteria and tests

- With no selection, a drag between two systems writes `relationship-type.connects`. A drag from an actor writes `interacts`.
- After a click on a pack's `connects` variant, the next drag writes `connects` even when the source is an actor.
- A click on `composed-of` followed by a drag nests the target and writes one `composed-of` relationship. The file has no extra edge id.
- The saved file does not contain `line-color` or the other appearance keys when the user did not set them.
- Reloading packs does not clear the selection unless that type id disappeared. A missing type falls back to the default.
- Tests in `App.relationships.test.tsx` and a feature test for the palette surface. Extend `canvas-output-schema.test.ts` for a containment create and a line create.

## Dependencies

Document 01 for pack paint. Document 03 for pack types that are not a core line. Document 04 for what the properties select writes. Document 07 must keep working when the palette selection is a containment type: Alt+drag ignores the palette selection.
