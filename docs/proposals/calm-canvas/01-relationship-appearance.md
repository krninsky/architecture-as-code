# Relationship appearance from metadata and pack defaults

## Problem / motivation

CalmStudio draws a relationship with a line style, a route, a stroke color, a text color, and a choice of where the description sits. A pack can supply those values while it is loaded. The values enter the file only when the user sets them in the properties panel.

CALM Canvas already edits line style and routing. It has no line color, text color, or description placement, and it does not read the visual fields on a pack relationship type. A diagram that looks correct in CalmStudio opens in Canvas with the default stroke and a description that is always a label.

## Current behavior

### CalmStudio

Commit `0d63adbe2` stores the user values. Commit `86c38cc6c` keeps pack line style off the file and paints from the pack type.

| Item | Location |
| --- | --- |
| Paint order: stored metadata, then the type default, then solid / bezier / tooltip | `calm-studio/apps/studio/src/lib/relationships/relationshipAppearance.ts` (`resolveAppearance`) |
| Keys | `line-style`, `routing`, `line-color`, `text-color`, `description-display` |
| User edit writes the key on relationship `metadata` | `calm-studio/apps/studio/src/lib/properties/EdgeProperties.svelte` (`setAppearanceKey`) |
| Pack fields, not written on create | `extensions/calm-extension-pack.schema.json` (`relationshipTypeEntry`) and `calm-studio/packages/extensions/src/json/parsePack.ts` |
| Description stays editable when the visual controls are read-only | `7943dc975` removed a disabled binding on the description field |

Enums: line style `solid` \| `dashed` \| `dotted`; routing `bezier` \| `smoothstep` \| `straight`; description display `tooltip` \| `label`. Colors are hex (`#rgb`, `#rrggbb`, or `#rrggbbaa`).

### CALM Canvas

| Item | Location |
| --- | --- |
| Line style and routing, plus handles | `calm-plugins/vscode/src/webview/transforms/edge-metadata.ts` |
| Stored under `metadata._style` when the value is not the default | `joinEdgeMetadata` |
| Older files that put `line-style` and `routing` beside other metadata still read | `splitEdgeMetadata` |
| Properties selects | `calm-plugins/vscode/src/webview/panels/EdgeProperties.tsx` |
| Drawing | `calm-plugins/vscode/src/webview/canvas/edges/TooltipEdge.tsx` |
| Pack parser stops after `typeId`, `label`, `description`, and `calmCoreVariant` | `calm-plugins/vscode/src/packs/json/parsePack.ts` (`parseRelationship`) |
| Pack type has no visual fields | `calm-diagram/src/packs/types.ts` (`RelationshipTypeEntry`) |

Canvas writes `line-style` and `routing` under `_style` so the same file works in CALM Hub (Canvas issue that introduced `_style`). CalmStudio writes the same names at the top of `metadata`. Both shapes must paint.

## Proposed behavior

The user sets line style, routing, line color, text color, and description display on the selected relationship. The control shows the value that is painted. A second hint shows whether that value is stored on the relationship or comes from the pack.

Paint order for each key:

1. A stored value on the relationship.
2. The matching field on the enabled pack relationship type, when the pack is loaded.
3. Solid, bezier, and tooltip.

A new relationship and a type change do not write these keys. The pack paints them until the user sets one. Clearing a field removes the stored key and the pack default shows again.

`description-display: label` draws the description on the line. `tooltip` draws it only while the pointer is on the line. An empty description draws neither.

The description text field stays enabled whenever the canvas can edit and the stored description is a string or empty. Read-only drill disables every field, including description.

Colors that fail the hex pattern are ignored. The previous valid color, the pack color, or the theme stroke remains.

## Implementation plan

Keep `_style` as the value Canvas writes. That is the shape Hub and Canvas already share. Read a top-level CalmStudio key as a fallback, which `splitEdgeMetadata` already does for `line-style` and `routing`.

1. Add optional `lineStyle`, `routing`, `lineColor`, `textColor`, and `descriptionDisplay` to `RelationshipTypeEntry` in `calm-diagram/src/packs/types.ts`. Copy them in `parseRelationship` (`calm-plugins/vscode/src/packs/json/parsePack.ts`). Reject a bad enum or a bad color with the existing pack error list. Do not put these keys into `defaults.metadata`. The schema text already says that.
2. Extend `STYLE_KEYS` in `edge-metadata.ts` with `line-color`, `text-color`, and `description-display`. `splitEdgeMetadata` reads `_style` first and the older top-level keys second. `joinEdgeMetadata` writes only the keys the user set, and omits solid, bezier, and tooltip. When it writes a key into `_style`, it deletes the same key from the top level so a CalmStudio file does not keep a stale override.
3. Add `resolveRelationshipAppearance` next to `edge-metadata.ts`. Inputs are the split fields and the pack type. Output is the five painted values and a flag per key for "stored" or "pack".
4. Match the pack type by the stored relationship-type key, then by `metadata.<packId>.relationship` (see [03-custom-and-options-relationships.md](03-custom-and-options-relationships.md)). Until that marker exists, match `calmVariant` to `typeId` or `calmCoreVariant`.
5. `TooltipEdge.tsx` uses the resolved stroke, dash array, path kind, and label visibility. A missing color keeps today's stroke (`#94a3b8` for interacts and custom types, theme stroke for connects).
6. `EdgeProperties.tsx` adds the color inputs and the description-display select. Each control calls `onEdgeUpdate` with the stored fields. Empty string clears the key. The description textarea is unchanged.
7. `onConnect` in `App.tsx` still starts from solid and bezier in memory. It does not copy pack visual fields onto the edge data that `joinEdgeMetadata` will write.

Array metadata stays an array. A new color is written into the `_style` object, as line style is today. A list item that only held an old top-level `line-style` is preserved by the current empty-item rule.

`acceptEdit` (`src/webview/stores/schema-guard.ts`) must accept a document whose only new data is `_style`. Add a case to `src/webview/transforms/canvas-output-schema.test.ts`.

### Edge cases

- The pack is disabled or missing. Paint step 2 is skipped. Stored values still apply.
- The user set a color equal to the pack color. Store it. The file keeps the color after the pack is removed.
- `metadata` is a list. Style stays in `_style` on the item that already holds it, or on a style item the writer already uses. Other items are unchanged.
- Read-only drill. Controls render the effective values and do not call `onEdgeUpdate`.

## Acceptance criteria and tests

- A relationship with no style keys and a pack type `line-color: #a9e22c` draws that color. The saved file has no `line-color`.
- Setting the color in properties writes `metadata._style.line-color` and the file round-trips.
- A CalmStudio file with top-level `line-style: dotted` and `line-color` paints both. After the user changes routing, the file has `_style` and no top-level `line-style` or `routing`.
- `description-display: tooltip` hides the on-canvas label and shows the description on hover. `label` shows it on the line.
- Description text can be edited while the document is editable.
- An invalid color in the file does not throw and does not replace a valid pack color.
- Tests in `parsePack.test.ts`, `edge-metadata.test.ts`, a resolver test, `EdgeProperties` render test, and `canvas-output-schema.test.ts`.

## Dependencies

No earlier proposal is required. [02-relationship-palette.md](02-relationship-palette.md) and [04-relationship-identity-and-type-change.md](04-relationship-identity-and-type-change.md) depend on this paint order so a chosen type can show its pack style without writing it.
