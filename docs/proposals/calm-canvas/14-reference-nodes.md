# Reference nodes

## Problem / motivation

A CALM node can point at another architecture with `details.detailed-architecture`. CalmStudio shows a glasses mark on that node, opens the other file on double-click, focuses the referenced node, and refuses property edits on the stub. CALM Canvas already drills into `detailed-architecture` on double-click. The stub still looks like a normal node, the target view does not focus the node, and the user can edit the stub's name and metadata in the parent file.

## Current behavior

### CalmStudio

Backlog V2 and V3.

| Item | Location |
| --- | --- |
| A node is a reference when `isReference` is set or `details.detailed-architecture` is a non-empty string | `calm-studio/apps/studio/src/lib/metadata/referenceNode.ts` (`isReferenceNode`) |
| Glasses icon; double-click opens the diagram | `canvas/nodes/ReferenceGlasses.svelte`, `ReferenceGlassesSlot.svelte` |
| After open, the referenced node is focused | `+page.svelte` `handleNavigateReference` |
| Properties are read-only, with a link to the source | `properties/NodeProperties.svelte` |
| Insert follows the chain to the file that defines the node (up to 32 hops) | `explorer/definingHref.ts` (`hubNodeInsertHref`) |

V12: inserting a node that is itself a reference stores the original defining `detailed-architecture`, not the file that merely referenced it.

### CALM Canvas

`handleNodeDoubleClick` in `App.tsx` sends `drillInto` when `detailed-architecture` is set, when `metadata['source-standard-node']` is set, or when `calmType` contains `:`. `CanvasPanel.handleDrillInto` resolves a path from the document directory, the workspace, and `calm.externalAssetsPath`. Read-only is limited to `standard-node:` and paths under `standard-nodes/`. A normal architecture replaces `currentDocument`. Drill clears undo. The breadcrumb can drill up. After the detailed architecture loads, the canvas fits the whole diagram (`App.fit-view.test.tsx`). It does not select the node whose id matches the stub. Nothing blocks edits on the stub in the parent.

## Proposed behavior

A node with a non-empty `details.detailed-architecture` shows a glasses icon on the canvas. Double-click still drills. **Go to Definition** (`F12`) and **Peek Definition** (`Alt+F12`) do the same open, so the stub behaves like a symbol. After the target document loads, the canvas selects the node whose `unique-id` equals the stub's `unique-id` and calls `fitView` on it. If that id is absent, the drill still opens and the view stays at the default fit.

Drill opens the target file as its own editor. It does not replace the parent document in the same panel, and it does not clear the parent undo stack. Until [24-canvas-json-editor-toggle.md](24-canvas-json-editor-toggle.md) lands, open the target with `vscode.open` and then the canvas. After document 24, open it with `vscode.openWith` and `calm.canvas`. The parent tab stays. Drill-up activates the parent tab.

In the parent document the stub's properties are read-only: name, description, metadata, interfaces, controls, and appearance. The panel says that the node is defined in the detailed architecture and offers **Open**. **Open** drills the same way as the icon. The user can still move the stub; position is local layout (`_layout`) and remains editable. Deleting the stub remains allowed.

The target document is editable when it is a workspace file, as today. It is read-only when it is a standard node, as today, or a Hub document ([19-hub-architecture-references.md](19-hub-architecture-references.md)).

When another proposal inserts a reference (documents 18, 19, and 23), the stored `detailed-architecture` is the defining file: follow `detailed-architecture` up to 32 hops and stop at the first node that does not have one. This document implements that helper so the later proposals call it.

## Implementation plan

1. Add `isReferenceNode` next to the parser output. Set `data.isReference` in `calm-parser.ts` from `details['detailed-architecture']`.
2. Draw the glasses control in the node renderer under `src/webview/canvas/nodes/`. Activate runs the same function as double-click. Stop the click from also starting a drag.
3. Extend the `drillResult` message in `src/extension/types/messages.ts` with an optional `focusNodeId`. `handleNodeDoubleClick` sends the stub's calm id. Register a `DefinitionProvider` for CALM files so `F12` and Peek Definition resolve `detailed-architecture` of the node or relationship under the cursor, or of the canvas selection. `App.tsx` on `drillResult` selects that node and fits the view after the target editor loads. If the id is missing, skip the selection. Open the target as its own document. Do not call the path that replaces `currentDocument` and clears undo.
4. The properties column in `App.tsx` checks `isReference` and passes `readOnly` to the node fields, the appearance surface, and the metadata editor. `onNodeUpdate` returns immediately for those fields. Position updates from a drag still run.
5. Add `definingHref(node, load)` in `src/webview/transforms/reference-node.ts` for the 32-hop rule. The host performs file reads. Message `resolveReference` / `referenceResolved` carries the chain, because the webview cannot read the workspace. Documents 18, 19, and 23 call this message before they write a stub. This document adds the message and the helper; it does not add the insert UI.
6. Relative paths keep today's resolution in `handleDrillInto`. Canonical URLs wait for [17-url-mapping.md](17-url-mapping.md). Until that lands, an `https` href that is not a workspace file fails the existing "no safe resolution" log and the user sees the current drill failure.

### Edge cases

- A node with both a local definition and `detailed-architecture` is still treated as a reference for editing. Studio uses the href alone. Match that.
- A cycle in `detailed-architecture` stops at 32 hops and uses the last href.
- Drill leaves the parent undo stack. The **Open** button title does not warn that undo will be cleared.
- The glasses icon is hidden when `detailed-architecture` is empty or not a string.

## Acceptance criteria and tests

- A node with `details.detailed-architecture` shows the icon. A node without it does not.
- Double-click sends `drillInto` with `focusNodeId`. After `drillResult`, that node is selected.
- `F12` on a reference stub opens the defining file. The parent tab stays open and its undo stack is unchanged.
- Editing the name on the stub does not call `onNodeUpdate`. Dragging it still updates `_layout`.
- `definingHref` on a chain of three files returns the first file whose node has no `detailed-architecture`.
- A cycle does not loop forever.
- Tests in `reference-node.test.ts`, a definition-provider test, and a properties render test for the read-only state.

## Dependencies

None to show the icon and block stub edits. Document 17 lets an `https` href resolve through `url-mapping.json`. Document 24 opens the target as a custom editor tab. Documents 18, 19, and 23 must call `resolveReference` when they insert a node.
