# Hub architecture browser

## Problem / motivation

CalmStudio shows a Hub tree beside the palette. The user expands a namespace, opens an architecture read-only, or drags a node into the current diagram as a reference. CALM Canvas connects to Hub for standards, patterns, and controls. It does not browse architectures, and the ADR methods on the Hub client are unused (those are [15-adr-preview.md](15-adr-preview.md)). A shared architecture on Hub cannot be pulled onto the canvas without leaving VS Code.

## Current behavior

### CalmStudio

Backlog V8.1, V10, and V11. Tree UI grew through `600c63268`, `c812a21a5`, and the file-stamp work in `86c38cc6c`.

| Item | Location |
| --- | --- |
| Sidebar tab loads namespaces first; expand loads architectures, versions, then nodes | `calm-studio/apps/studio/src/lib/hub/HubTreePanel.svelte` |
| Refresh reloads expanded levels and restores scroll; a missing row is dropped; the unsaved editor is not touched | `refreshTree` |
| Hub is not polled | V18 in `BBR.MD` |
| Drag payload matches a file-tree node reference | `CALM_NODE_REF_MIME`, `dragNode` |
| `detailed-architecture` is the Hub version URL, or the node's own href when the node is already a reference | `hubNodeInsertHref` in `explorer/definingHref.ts` |
| Open architecture is `readonly` | `+page.svelte` `openHubArchitectureTab` |
| No drops, no new edges, no JSON edits, properties mutations off | `tabs/tabManager.ts`, `mousePanSelect.ts` |

Hub origin comes from `.calmrj` `hub.url` in Studio. Canvas already has `calm.hub.url`.

### CALM Canvas

Commands `calm.connectToHub`, `calm.disconnectFromHub`, and `calm.refreshFromHub`. Services `hub-client.ts`, `hub-auth-service.ts`, and `hub-asset-service.ts` load standards and patterns. `HubClient` already has `getNamespaces`, `getResources(namespace, type)`, `getVersions`, and `getResourceAtVersion`. `hub-asset-service.ts` calls `getResources` for `standards` and `patterns` only. The tests in `hub-client.test.ts` call the same methods with type `architectures`. No canvas surface lists architectures, versions, or nodes. Messages for controls and patterns are listed in `calm-plugins/vscode/AGENTS.md`. The webview does not talk to Hub itself. Read-only mode exists for standard-node drill (`readonlyMode` on the store). `drillIntoFile` replaces `currentDocument` for a normal architecture. A Hub open must not do that.

## Proposed behavior

A **Hub** section in the palette (or a palette feature surface) lists namespaces from the connected Hub. Expand loads the next level only: architectures, then versions, then nodes. A refresh button reloads the expanded levels, keeps the scroll position and the expanded set, and drops a row that no longer exists. It does not replace unsaved canvas edits. There is no timer.

Dragging a node onto the canvas inserts a reference:

- `unique-id`, `name`, `node-type`, and `description` come from the Hub node
- `details.detailed-architecture` is the Hub URL of the version that defines the node
- if that node is itself a reference, follow up to 32 hops and store the defining URL ([14-reference-nodes.md](14-reference-nodes.md))

Double-click of a version opens that architecture in the canvas as read-only: no drops, no new relationships, no property writes, no JSON writes from the canvas. The banner says the document is from Hub. **Drill up** returns to the previous workspace document. Hub open does not save over a workspace file.

If Hub is disconnected, the section says to run **CALM: Connect to Hub**.

`calm.refreshFromHub` continues to refresh standards and patterns. The tree refresh is the button on the section.

## Implementation plan

1. Add host messages: `requestHubNamespaces`, `requestHubArchitectures` `{ namespace }`, `requestHubVersions` `{ namespace, id }`, `requestHubArchitecture` `{ namespace, id, version }`. Implement them with the existing `HubClient.getNamespaces`, `getResources(namespace, 'architectures')`, `getVersions`, and `getResourceAtVersion`. Do not add a second HTTP client, and do not give the webview a Hub token or a base URL.
2. Handle them in `canvas-panel.ts` after `afterCanvasWrite` when a result would replace the document (`requestHubArchitecture` for open). A list request does not wait for a canvas write.
3. Feature `src/webview/features/hub-browser/feature.ts` palette surface holds the tree and the refresh button. Expansion state is view state.
4. Drag uses `DataTransfer` the same way `buildPaletteDragPayload` does, with a distinct type `application/calm-hub-node`. `onDrop` on the feature claims that type before the core node drop (`CanvasFeatureDefinition.onDrop`). The drop calls `changeDocument` to add the reference node. Position comes from `screenToFlowPosition`.
5. Open sets a store flag `hubReadonlyDocument` and loads the architecture through the existing `modelUpdated` path with `source: 'import'` or a new source `'hub'`. `readonlyMode` becomes true. `canvasChanged` is ignored while the flag is set. Drill up restores the previous document text from the host, which still holds the workspace `TextDocument` because a Hub open must not call `currentDocument` replacement. Store the workspace document aside in `CanvasPanel` (a field `suspendedDocument`) and restore it on drill up. This is the important difference from file drill, which replaces `currentDocument`.
6. Refresh does not send `modelUpdated`.

### Edge cases

- A version that fails to load shows the error on that row and leaves the canvas document as it was.
- Drop while the open document is the Hub document is ignored.
- The same `unique-id` already exists on the canvas. Refuse the drop and say the id is already in the file. Do not overwrite the local node.
- Selected namespaces (`calm.hub.selectedNamespaces`) filter the tree the same way they filter the standards palette.
- Authentication errors use the existing Hub auth service. The section shows the same status as the status bar.

## Acceptance criteria and tests

- With a fake Hub client, expanding a namespace requests only that level.
- Refresh keeps an expanded id that still exists and drops one that does not, and the open document text is unchanged.
- Drop inserts a reference whose `detailed-architecture` is the version URL, and a second drop of an intermediate reference stores the defining URL.
- Open is read-only: a connect gesture and a property edit do not change the text. Drill up restores the workspace document bytes.
- Disconnected Hub shows the connect hint and does not call the client.
- Tests for the tree reducer, the drop transform, and the panel suspend/restore with a mocked Hub client.

## Dependencies

Document 14 for the reference shape and the hop limit. Document 15 is independent (ADR URLs). Document 17 does not apply to Hub-origin URLs; those stay on `HubClient`.
