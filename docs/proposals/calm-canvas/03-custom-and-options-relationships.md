# Custom relationship types and options

## Problem / motivation

CalmStudio can draw a relationship type that comes from an extension pack, and it can draw an `options` relationship as one line per decision. A type the canvas does not recognise is kept in the file. CALM Canvas draws a custom type only when the JSON already has a source node and a destination node. An `options` relationship is preserved and never drawn. The user cannot create either from the canvas.

## Current behavior

### CalmStudio

Commits `0d63adbe2` and `86c38cc6c`. Backlog V17.

| Item | Location |
| --- | --- |
| Choice list: core variants plus every enabled pack relationship, plus an unknown stored key | `calm-studio/apps/studio/src/lib/relationships/relationshipTypeChoice.ts` |
| Pack type whose `calmCoreVariant` is `options`, or that has no variant, stored as an options-shaped body under that type id | `optionsRelationship.ts`, `relationshipTypeForChoice` |
| Pack type with another core variant stored as that core body, with `metadata.<packId>.relationship` set to the type id | `relationshipVariantSync.ts` (`metadataForRelationshipChoice`) |
| ArchiMate marker | `metadata.archimate.relationship` and `calm-core-variant` |
| Options body drawn as one line from the first node to each later node | `optionsPairs` |
| A body that has the options shape is drawn even when the key is not `options` | `canvasVariantForRelationshipType` |
| A relationship the canvas cannot draw stays in the document | `isUndrawableRelationship`, `stores/projection.ts` |

### CALM Canvas

| Item | Location |
| --- | --- |
| A relationship is drawn when it is containment, interacts, or a source/destination pair | `isDrawnOnCanvas` in `src/webview/transforms/calm-editor-transformer.ts` |
| Unknown source/destination key kept as `calmVariant` | fallback in `src/webview/transforms/calm-parser.ts` |
| `options` is not drawn; `flowToCalm` copies it through | `calm-editor-transformer.ts` |
| Type select offers `connects`, `interacts`, and the current type only | `EdgeProperties.tsx` |
| Joining a line onto an options decision is blocked | `isDecisionTarget` in `relationship-type.ts` |
| Schema guard refuses a write that makes a valid document fail | `src/webview/stores/schema-guard.ts` |

The published CALM meta-schema allows one known key inside `relationship-type`. A pack key is valid only when the document schema allows it (the pack standard, or a schema that permits extra keys). Canvas must not write a key that `acceptEdit` will reject, and it must not drop a key that is already in the file.

## Proposed behavior

The palette ([02-relationship-palette.md](02-relationship-palette.md)) and the properties type select list:

- `connects`, `interacts`, `composed-of`, `deployed-in`, `options`
- each relationship type of each enabled pack
- the key stored on this relationship when it is not in the list

Creating a pack type:

- If `calmCoreVariant` is `connects`, `interacts`, `composed-of`, or `deployed-in`, write that core shape. Set `metadata.<packId>.relationship` to the pack `typeId`. Copy the type's non-visual `defaults.metadata`.
- If `calmCoreVariant` is `options` or absent, write an options-shaped body: one decision whose `nodes` are the source and the target. Prefer the core key `options` when the document schema rejects the pack key. When the schema accepts the pack key, write the pack key, as CalmStudio does.
- Do not copy `protocol` or a member list onto a type whose shape has no such field.

Drawing:

- An options-shaped value draws one React Flow edge per pair (first id to each later id). The edges share `calmRelId`.
- A source/destination custom key draws one edge, as today.
- Containment still draws as a container, not as a line.
- A relationship that still cannot be drawn is copied unchanged by `flowToCalm`.

Changing the type is specified in [04-relationship-identity-and-type-change.md](04-relationship-identity-and-type-change.md). This document defines the stored shape and the drawing.

## Implementation plan

1. Add `relationshipTypeChoices(packs, currentKey)` in `src/webview/transforms/relationship-type.ts`, following `relationshipTypeChoices` in CalmStudio. Unit-test the list.
2. Add `buildRelationshipTypeForVariant` beside it. It returns the `relationship-type` object and the metadata patch (`metadata.<packId>.relationship`, and removal of a previous pack marker).
3. Before `changeDocument`, run the candidate document through `acceptEdit`. If the pack key is refused and the core key is accepted, write the core key and keep the metadata marker. If both are refused, leave the document unchanged and set `rejectedEdit`.
4. Teach `calm-parser.ts` to expand an options-shaped relationship into edges. Record the decision index on edge data so a later write can rebuild the array. Teach `flowToCalm` to rebuild that array from those edges and to preserve decision fields the canvas does not edit (`relationships` inside a decision, extra decision properties).
5. `isDrawnOnCanvas` returns true for an options-shaped relationship so `flowToCalm` does not also copy the original and duplicate it.
6. `EdgeProperties.tsx` uses the shared choice list. Selecting a type calls the builder from document 04.
7. Keep `isDecisionTarget` so a connects line is not merged into an options decision by the existing interacts/connects combine dialog.

### Edge cases

- Options with one node, or a node id that is not in the document, draws nothing for that pair and still round-trips the JSON.
- Two decisions in one relationship draw two sets of lines. Hover ([05-relationship-hover.md](05-relationship-hover.md)) lights one line.
- Deleting one drawn line removes that target from `nodes` when more than two ids remain. Deleting the last line removes the relationship. Repoint flows with the existing `repointFlows` helper when the relationship id disappears.
- Array `metadata` gets the pack marker on the first object, which is how `CustomMetadata` adds a field today. Do not convert an array into an object.
- A document that already fails schema keeps its custom key across an unrelated edit (`acceptEdit` already allows edits to an invalid document).

## Acceptance criteria and tests

- A pack type with `calmCoreVariant: connects` creates `relationship-type.connects` and `metadata.<packId>.relationship`.
- A pack type with `calmCoreVariant: options` creates an options body. Against the stock meta-schema the key is `options`. Against a fixture schema that allows the pack key, the key is the pack id.
- An options relationship with nodes `[a, b, c]` shows two lines, `a→b` and `a→c`, and save writes the same three ids.
- A custom source/destination relationship that was in the file is still in the file after the user moves an unrelated node.
- The type select includes the unknown stored key.
- Tests in `relationship-type.test.ts`, `calm-parser.test.ts`, `relationship-roundtrip.test.ts`, and `canvas-output-schema.test.ts`.

## Dependencies

Document 01 (appearance is not written here). Document 02 (palette calls this builder). Document 04 (type change and ids) should land in the same change or immediately after, because the select and the create path share the builder.
