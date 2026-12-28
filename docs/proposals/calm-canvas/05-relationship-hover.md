# Relationship hover highlight

## Problem / motivation

CalmStudio lights the relationship under the pointer and both nodes at its ends, so a dense diagram stays readable. The highlight is paint only. CALM Canvas changes the stroke of the line on hover and shows a tooltip. The endpoint nodes do not change, and an options relationship is not drawn as separate lines yet.

## Current behavior

### CalmStudio

Commit `86c38cc6c` (backlog V19).

| Item | Location |
| --- | --- |
| Blue blurred stroke on the line (`#2563eb`, wide blur and a tight blur) | `calm-studio/apps/studio/src/lib/canvas/edges/RelationshipHoverGlow.svelte` |
| The same blue drop-shadow on both end nodes (`calm-rel-hover`) | `relationshipHover.ts`, `relationshipHover.svelte.ts`, CSS at the bottom of `CalmCanvas.svelte` |
| Pointer leave clears the highlight | `clearRelationshipHover` |
| An options relationship lights only the line under the pointer and its two ends | `OptionsEdge.svelte` |
| A hidden containment relationship has no line, so it does not light | no hover target |

Selection, stored color, and the document stay as they were.

### CALM Canvas

`TooltipEdge.tsx` uses a wide transparent path for hit testing. Hover sets the stroke to `theme.link`. Selection sets `theme.focus` and width 3. There is no node class for relationship hover.

## Proposed behavior

While the pointer is on a drawn relationship line:

- That line shows a blue glow (`#2563eb`) in addition to its stored or pack stroke.
- Both endpoint nodes show the same blue outer shadow.
- An options relationship lights one segment and the two nodes of that segment ([03-custom-and-options-relationships.md](03-custom-and-options-relationships.md)).
- Moving the pointer off the line removes the glow in the same frame.

The glow does not select the line, does not change `metadata`, and does not push undo. A selected line keeps its selection stroke; the glow is an extra shadow. A containment relationship that is not drawn as a line does not glow. Read-only drill still shows the glow.

## Implementation plan

1. Add `relationshipHover` state in `src/webview/stores/canvas-store.ts`: `{ edgeId, sourceId, targetId } | null`. It is view state. `changeDocument` and undo ignore it.
2. In `TooltipEdge.tsx`, `onMouseEnter` sets that state from the edge's source, target, and id. `onMouseLeave` clears it when the stored edge id still matches. A child tooltip must not clear the state (check `relatedTarget`).
3. Add a SVG glow path in the edge, rendered only when the hover id matches. Do not replace the stroke that [01-relationship-appearance.md](01-relationship-appearance.md) resolved.
4. Add class `calm-rel-hover` on the node wrapper when the node id is the hover source or target. Style it in the webview CSS with a drop-shadow. The class is a `transformCanvas` decoration from feature `src/webview/features/relationship-hover/feature.ts`, or a class applied in `App.tsx` where node classes are already merged. Prefer the feature so the core canvas stays free of the paint. The feature's `transformCanvas` returns nodes and edges with the class and does not write CALM.
5. The edge component still needs the mouse handlers. Pass a store setter into the edge data, or call the store from the edge. Edges already read their data in `TooltipEdge.tsx`; a direct store call matches other panels.
6. When options edges land, each segment has its own React Flow id and the same `calmRelId`. Hover uses the React Flow id, so one segment lights.

### Edge cases

- The pointer moves from the line onto an endpoint node. The glow clears, because the node is not the line. That matches Studio.
- Two lines share a node. Only the hovered line's ends light. The shared node lights once.
- A fast leave during a re-render must not leave a stuck class. Key the class off the store, not off a local flag in the node.

## Acceptance criteria and tests

- Hovering a connects line adds the glow class to that edge and to both node ids. Leaving removes it.
- The document text is unchanged (assert `doc.text` in a component test).
- Selection state is unchanged.
- A dotted or colored line keeps its dash and color under the glow.
- Unit test the hover reducer: enter, leave, and enter on a second edge.
- A React test on `TooltipEdge` if the harness already renders edges; otherwise test the store and the class function.

## Dependencies

None. Options segments use the same hover once document 03 draws them. Appearance colors from document 01 must remain visible under the glow.
