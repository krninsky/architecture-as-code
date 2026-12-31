# Insert a workspace node as a reference

## Problem / motivation

A node that lives in another architecture file in the workspace should appear on the current diagram as a stub, not as a second copy of the definition. CalmStudio does that by dragging a node from the Files tree onto the canvas. CALM Canvas can open an existing `detailed-architecture` stub on double-click. It cannot create that stub from another workspace file. The user has to write the JSON by hand.

Document 18 inserts only neighbors of the selection. Document 19 inserts only Hub nodes. Neither lists an arbitrary node from a local architecture file.

## Current behavior

### CalmStudio

Backlog V1. Files tree lists CALM files and, under each file, its nodes. Drag is refused for the file that is already open (`canDragNode`).

| Item | Location |
| --- | --- |
| Node drag payload | `calm-studio/apps/studio/src/lib/explorer/FileExplorerPanel.svelte` (`CALM_NODE_REF_MIME`) |
| Drop inserts a reference stub | `handleNodeRefDrop` in `calm-studio/apps/studio/src/lib/canvas/CalmCanvas.svelte` |
| Stub keeps the source `unique-id`, `name`, `node-type`, and `description` | same handler |
| `details.detailed-architecture` is the defining file, as a path relative to the current file | `resolveDefiningHrefFromProject` (V12, R82) |
| Same `unique-id` already on the canvas: drop does nothing | `handleNodeRefDrop` |

### CALM Canvas

The palette lists pack nodes, containers, and standard nodes. Model search in `ModelPane.tsx` covers only the open document. Drop of a standard node writes a local node with `metadata.source-standard-node`, not `details.detailed-architecture`. Double-click drills into an existing `detailed-architecture`. The properties panel edits name, description, membership, interfaces, container, and metadata. It has no field for `details`. The parser already copies `details` onto the node, and `calm-editor-transformer.ts` writes `data.details` back. The README of this folder leaves the Studio file tree out, because VS Code already has the explorer. The explorer can drag a file. It cannot drag a node.

## Proposed behavior

A **CALM Workspace** Tree View in the Side Bar lists CALM architecture files in the workspace. Expand a file to list its nodes (`name`, `node-type`). The open file is omitted. Files under `standard-nodes/` stay in the Standards palette section and are not listed here. The explorer stays the file tree. This view lists nodes so they can be inserted. The canvas palette does not grow a second file tree.

The view filter uses the Tree View filter box.

Right-click a node and run **Insert on Canvas**. The command inserts a reference stub into the active or most recently focused CALM Canvas:

- `unique-id`, `name`, `node-type`, and `description` come from the source node
- `details.detailed-architecture` is a POSIX relative path from the current file to the defining file
- if the source node is itself a reference, follow `detailed-architecture` up to 32 hops and store the defining path ([14-reference-nodes.md](14-reference-nodes.md))
- metadata, interfaces, and controls of the source node are not copied
- relationships are not copied (that is [18-find-neighbors-and-usage.md](18-find-neighbors-and-usage.md))

If that `unique-id` is already in the open document, refuse the insert and say the id is already in the file. Do not overwrite the local node.

If no canvas is open, say so and write nothing. Never insert into the file the node comes from.

The other file is not written. A read-only canvas ignores the insert. The stub is placed at the viewport centre, offset when that point is occupied.

A refresh action on the view title reloads the file list. There is no timer.

### Why drag is not the insert path

A Tree View drag onto the canvas was tried in VS Code 1.151.1, with and without Shift. The drag ghost can appear over the canvas. The drop does not insert a node. VS Code does not deliver the Tree View drag payload to the canvas webview. The drag controller stays in the extension and does not write. **Insert on Canvas** is the insert mechanism.

## Implementation plan

1. The Tree Data Provider lists files that match `calm.files.globs` (and `calm.externalAssetsPath`), parses a file with the same CALM detection as `calm-document.ts`, and returns `{ path, name }` for the list. Expand lists the nodes of that file: `{ uniqueId, name, nodeType, description }`. Skip `node_modules`, `dist`, the open file, `standard-nodes/`, and files that fail the CALM text check. Cap the scan and report when the cap is hit. The webview does not read the disk. List requests do not need a palette message.
2. Register a `TreeDataProvider` and a view `calm.workspaceArchitectures` in `contributes.views`. Expansion state is view state. Do not add a palette surface for this tree. Node items get `contextValue` `workspaceNode`. File items get `workspaceFile`.
3. Contribute **Insert on Canvas** on `view/item/context` for `workspaceNode` only. Hide the command in the Command Palette.
4. Before the write, call `resolveReference` from document 14. Write the stub with the returned defining path, made relative to the current file with POSIX separators. If resolve fails, store the path of the file the node comes from.
5. Place the stub at the viewport centre, offset if occupied. Put `details` on the node data so the transformer writes it. The write goes through `changeDocument` so the schema guard and one undo step apply. `acceptEdit` must accept the stub. A schema failure leaves the document unchanged.
6. Until document 14 lands, the stub is still a normal node that double-click already drills. Document 14 then marks it and makes its properties read-only.

### Edge cases

- The source node has no `unique-id`. Skip it in the list.
- A relative hop leaves the workspace, the next file is missing, the `unique-id` is missing there, or the chain cycles. Store the path of the file the node comes from (R82).
- An `https` hop is stored as that URL and is not followed. Drill of that URL waits for [17-url-mapping.md](17-url-mapping.md). Until then the user sees the current drill failure.
- Two workspace files define the same `unique-id`. Each row is a separate insert. The second insert is refused if the first stub is already on the canvas.
- Read-only drill ignores the insert.

## Acceptance criteria and tests

- Expanding a workspace architecture in the Side Bar view lists its nodes. The open file is absent. The canvas palette does not list those files.
- **Insert on Canvas** of `payments-api` from `payments.architecture.json` writes a stub with that `unique-id` and `details.detailed-architecture` set to the relative path. The source file bytes are unchanged.
- Insert of a node that is itself a reference stores the defining path, not the intermediate file (chain of two).
- Insert of a `unique-id` already on the canvas writes nothing.
- Insert with no open canvas writes nothing.
- Double-click of the new stub opens the defining file (today's drill).
- Tests for the host list, the defining-path write, the id collision, no open canvas, and a chain of two.

## Dependencies

Document 14 for the defining-href rule and, after it lands, the reference-node mark. Document 17 when a hop is a canonical URL; relative paths work before that. Document 18 reuses this stub shape when it inserts a neighbor. Document 19 is the Hub counterpart and stays separate.
