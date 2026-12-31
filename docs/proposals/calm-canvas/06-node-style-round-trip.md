# Node color round-trip with CalmStudio

## Problem / motivation

CalmStudio stores a node's fill and text color as `building-block-style`. CALM Canvas stores the same idea as `metadata._style` and still reads the older `standard-node-style`. A file colored in CalmStudio opens in Canvas with the pack or theme colors, so the two editors disagree about the same JSON.

## Current behavior

### CalmStudio

Backlog V8. Helper: `calm-studio/apps/studio/src/lib/canvas/buildingBlockStyle.ts` (`getNodeStyleOverride`, `writeNodeStyleOverride`).

```json
"building-block-style": { "background": "#a9e22c", "text": "#6a2216" }
```

Positions stay in `metadata._layout`, which Canvas already reads.

### CALM Canvas

Feature `appearance` (`src/webview/features/appearance/feature.ts`, `AppearancePropertiesSurface.tsx`, `NodeAppearance.tsx`) edits background and text and writes `metadata._style`. `getNodeStyleOverride` in `src/webview/utils/standard-node-style.ts` reads `_style` and the older `standard-node-style` only. `migrateNodeStyle` moves `standard-node-style` under `_style`. A `building-block-style` object is not read, so it paints no override. The test `ignores legacy style keys` in `src/webview/canvas/node-colours.test.ts` now covers `fidelity-style` only. Pack colors style the palette and the icon. They are not a per-node override.

## Proposed behavior

On open, a node with `building-block-style.background` or `building-block-style.text` and no color in `_style` or `standard-node-style` paints those colors.

When the user changes the color in the appearance panel, Canvas writes `metadata._style` as it does today and removes `building-block-style` from that node in the same edit. One style object remains.

When the user clears the color, both the `_style` color keys and `building-block-style` are removed. The pack or theme color shows.

Canvas does not write `building-block-style` for a new change. Hub and Canvas keep `_style` as the stored form.

## Implementation plan

1. Extend `standard-node-style.ts` (or a sibling `node-style.ts`) with `readBuildingBlockStyle`. Accept only hex colors, the same pattern as [01-relationship-appearance.md](01-relationship-appearance.md). Ignore other keys inside `building-block-style` and preserve them until the user edits color.
2. The appearance feature reads the fallback when `_style` has no background or text. Show the value in the control.
3. On write, `join` the node metadata: set `_style.background` and `_style.text`, delete `building-block-style` only when the color edit is what the user did. An unrelated edit, such as a move, must not delete `building-block-style`. That keeps a file stable until the user touches color, and it matches the Canvas rule that a write changes only what the user changed.
4. If both `_style` and `building-block-style` set a color, `_style` wins and the file is left unchanged until the user edits color. Then the fallback is removed.
5. Add a test beside `node-colours.test.ts` that `building-block-style` is read when `_style` and `standard-node-style` are absent. Keep `fidelity-style` ignored. Add a case to `canvas-output-schema.test.ts` and `feature.test.tsx` for the appearance feature.

### Edge cases

- `metadata` is an array. Read `building-block-style` from the object that holds it, as `metadataValue` does for other keys (`src/webview/transforms/metadata-key.ts`). Write `_style` with the existing appearance writer.
- Partial object: only `background` is set. Paint background from it and text from the theme.
- Reference nodes ([14-reference-nodes.md](14-reference-nodes.md)) stay read-only, so this write does not run on them.

## Acceptance criteria and tests

- A node whose metadata is `{ "building-block-style": { "background": "#a9e22c", "text": "#6a2216" } }` renders those colors.
- Changing the background writes `_style.background` and removes `building-block-style`. Text color from the old object is copied into `_style.text` in that same edit so it is not lost.
- Moving the node keeps `building-block-style` byte-for-byte when the user has not edited color.
- A node that already has `_style.background` ignores `building-block-style.background`.
- Tests in `standard-node-style.test.ts` and `features/appearance/feature.test.tsx`.

## Dependencies

None. Land it early so later property work does not grow a second color path.
