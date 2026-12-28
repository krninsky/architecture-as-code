# Container-aware edge routing

## Problem / motivation

CalmStudio routes a relationship around nodes, and it keeps the line inside a container when that container holds one of the ends. A straight route is the shortest segment. CALM Canvas draws bezier, smoothstep, and straight paths with React Flow's path helpers. Those paths ignore other nodes, so a line crosses boxes the user just arranged, and a line between two nodes in a container wanders outside the box.

## Current behavior

### CalmStudio

Backlog V8 (bezier) and V11 (shortest path, do not walk around a container that holds an end). Routing code:

| Item | Location |
| --- | --- |
| Straight is one segment; other routes start as an orthogonal path around obstacles and become a bezier when routing is `bezier` | `calm-studio/apps/studio/src/lib/canvas/edgeRouting/routedEdgePath.ts` |
| Obstacle rectangles | `obstacleRouter.ts` |
| A container that holds either end is not an obstacle | `relationshipObstacleExclusions` |
| When both ends share a container, nodes outside that container are ignored | same helper |
| Bezier conversion | `bezierPath.ts` (`orthogonalPathToBezier`) |
| Sibling boxes are separated when they overlap | `resolveSiblingOverlaps` in `obstacleRouter.ts` |

The stored routing value is still `bezier`, `smoothstep`, or `straight` ([01-relationship-appearance.md](01-relationship-appearance.md)).

### CALM Canvas

`TooltipEdge.tsx` calls React Flow `getBezierPath`, `getSmoothStepPath`, or `getStraightPath` from the resolved routing. There is no obstacle list.

## Proposed behavior

The stored routing values do not change.

- `straight` is a single segment from the source handle to the target handle.
- `smoothstep` is an orthogonal path that avoids node rectangles, with rounded corners.
- `bezier` uses that same obstacle path, then smooths it into a curve.
- A node rectangle is an obstacle except: the two ends, a container that contains either end, and, when both ends share a container, every node that is not inside that container.
- The line is not written back as waypoints. The route is computed when the canvas paints. Moving a node recomputes it. Undo restores positions, not a stored path.

Overlap separation of sibling nodes is out of this document. Auto-layout and align already set positions. This document only changes the line.

## Implementation plan

1. Port `obstacleRouter.ts`, `routedEdgePath.ts`, and `bezierPath.ts` into `src/webview/canvas/edges/routing/` as plain TypeScript. Drop Svelte types. Keep the exclusion rules in `relationshipObstacleExclusions`.
2. `TooltipEdge.tsx` asks the router for a path when routing is `bezier` or `smoothstep`. It passes the node boxes from a ref that `App.tsx` already maintains (`nodesRef`). A feature `transformCanvas` cannot replace the edge path component cleanly; change `TooltipEdge` directly and keep the function pure so it stays testable.
3. Handle positions come from the existing `source-handle` and `target-handle` values. Missing handles use the side React Flow already chose.
4. If the router throws or the node box is missing, fall back to the current React Flow path. Do not blank the edge.
5. Cap the work: the router runs for the visible edges. A graph of more than a few hundred nodes should still finish on a move. If a profile shows a stall, memoize by node-box hash plus the two ids. Do not move routing to the extension host.

### Edge cases

- A node with no measured width yet uses the fallback path until React Flow reports a size.
- Self-containment is impossible; ignore a relationship whose source and target are the same node (the existing self-connect warning still applies).
- Options segments (document 03) use the same router, one segment at a time.
- A dotted or dashed line uses the routed path and the existing dash array.
- Read-only drill routes the same way.

## Acceptance criteria and tests

- Straight routing returns one segment and does not bend around a node that sits on that segment.
- Smoothstep between two nodes with a third node on the straight line returns a path whose segments miss the third node's box.
- Two nodes inside container `platform`, and a node outside that sits on the inner line, do not push the path outside `platform`.
- A container that holds the source is not treated as an obstacle (the path may cross that container's padding).
- A router failure falls back to `getBezierPath` and still renders.
- The document JSON is unchanged by a hover or a pan.
- Tests in `routing.test.ts` with fixed rectangles. No snapshot of SVG from ELK.

## Dependencies

Document 01 supplies the routing value. The router can ship against today's `lineStyle` and `routing` fields before colors exist. Document 03's extra segments should call the same function.
