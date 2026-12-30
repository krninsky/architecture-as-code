# Find neighbors and find usage

## Problem / motivation

CalmStudio can search the project for nodes linked to the selection and insert the chosen ones as references, and it can list every other file that mentions the selection. CALM Canvas searches only the open document's model tree. A user who wants a neighbor that lives in another architecture file has to open that file and copy the node by hand.

## Current behavior

### CalmStudio

Backlog V5 and V6. Commits `6f867869b` and later project roots in V10–V12 (`c812a21a5`).

| Item | Location |
| --- | --- |
| Scan project JSON for nodes linked to the focus | `calm-studio/apps/studio/src/lib/neighbors/findNeighbors.ts` (`scanProjectNeighbors`, `collectNeighborsFromArchitecture`) |
| Filter by node type and relationship type | `filterNeighborHits` |
| Insert the selection as references and keep the relationship `unique-id` | `neighbors/addNeighbors.ts` (`addNeighborsToCanvas`) |
| Resizable dialog | `FindNeighborsDialog.svelte` |
| Optional roots `neighbors.searchRoots`; empty means the whole project | `projectStore` |
| Usage list of other files that reference the node or relationship | `usage/findUsage.ts` (`collectUsageHits`, `scanProjectUsage`), `FindUsageDialog.svelte` |
| Open jumps to that diagram | dialog action |

Insert follows the defining file when the hit is itself a reference (V12, `definingHref.ts`). See [14-reference-nodes.md](14-reference-nodes.md).

### CALM Canvas

`ModelPane.tsx` filters the open document. There is no workspace scan and no usage command. The host can read workspace files (`WorkspaceAssetService` already walks roots). The webview must not scan the disk itself. VS Code already has Find All References (`Shift+F12`) and Peek References (`Alt+F12`). Canvas does not register a reference provider.

## Proposed behavior

Two commands on the selection:

**Find neighbors.** The host reads CALM JSON under the workspace (and `calm.externalAssetsPath`) whose names match `calm.files.globs`. It returns nodes in other files that share a relationship with the focused node id. The host shows a Quick Pick with `canSelectMany`. Each item is the file, node name, node type, and relationship. The user can type to filter. Confirm inserts each chosen node into the open document as a reference: same `unique-id`, `name`, `node-type`, and `details.detailed-architecture` set to the defining file (relative path, or the canonical URL when [17-url-mapping.md](17-url-mapping.md) maps that file). The relationship is inserted with its original `unique-id` when that id is free; otherwise the insert is skipped and a message says the id is already in this file. Escape cancels. There is no canvas modal.

**Find usage.** Register a `ReferenceProvider` for CALM files. **Find All References** (`Shift+F12`) and **Peek References** (`Alt+F12`) list other CALM files that contain the selected node id or relationship id, in the References view or the peek widget. Opening a result uses `vscode.open` on that file. After [24-canvas-json-editor-toggle.md](24-canvas-json-editor-toggle.md), the file opens as the canvas editor when that is the default. It does not insert a node. There is no canvas usage dialog.

Search roots: setting `calm.search.roots`, an array of workspace-relative folders. Empty means the whole workspace. There is no `.calmrj`.

The scan skips `node_modules`, `dist`, and the open file's own path for neighbors (the open file is already on the canvas). Usage includes the open file only as a count, and the list shows other files.

## Implementation plan

1. Add messages `requestNeighborScan` `{ focusId }`, `neighborScanResult` `{ hits }`. Define a neighbor hit as `{ file, nodeId, name, nodeType, relationshipId, relationshipType, definingPath }`. Usage does not need a webview message: the `ReferenceProvider` runs in the host.
2. Implement the scan in `src/extension/services/workspace-scan.ts`. Parse each file with the same CALM detection as `calm-document.ts`. On parse failure, skip the file and continue. Follow `detailed-architecture` with the reference helper from document 14, up to 32 hops, using document 17 when the href is a URL. Cap the scan (for example a few thousand files) and report when the cap is hit.
3. Feature or host command **Find neighbors** runs the scan and shows `window.showQuickPick` with `canSelectMany`. Insert stays a canvas write after the pick.
4. Register `languages.registerReferenceProvider` for the CALM document selector. Resolve the id under the JSON cursor with `elementAt`, or the canvas selection when the custom editor is active. Return `Location`s for each hit, using `locateElement` for the range.
5. Insert builds the next architecture in the webview and calls `changeDocument`. New reference nodes use `definingPath`. Do not copy the foreign node's full metadata. Copy `name`, `description`, `node-type`, `unique-id`, and `details`. Relationship insert uses the stored relationship object, retargeted at the local ids, and drops nothing that schema validation requires.
6. `acceptEdit` must accept the insert. A schema failure leaves the document unchanged.
7. No write to the other files.

### Edge cases

- The focus id occurs as a different node in another file. The hit still lists it; the user decides. The insert uses the other file's node only when the relationship actually cites that id.
- A relationship `unique-id` collision skips that row and inserts the others.
- Binary or huge files are skipped when they fail the CALM text check.
- Read-only drill disables Insert and still allows Find All References.
- The Quick Pick stays open until the user confirms or presses Escape.

## Acceptance criteria and tests

- A fixture workspace with two architectures that share a relationship id returns one neighbor hit in the Quick Pick.
- Insert writes a reference node and the relationship, and the other file's bytes are unchanged.
- A hit that is a reference stores the defining path, not the intermediate file (chain of two).
- Find All References lists the other file and not `node_modules`. The canvas does not open a usage dialog.
- Cancel writes nothing.
- Tests with an in-memory file map in `workspace-scan.test.ts`, a reference-provider test, and an insert test in the webview transform.

## Dependencies

Document 14 for the defining-href rule and the reference-node shape. Document 17 when a hop is a canonical URL; relative paths work before that. Document 04's id rules apply to any new id this insert must mint; existing relationship ids are kept. Document 24 makes opening a usage hit land on the canvas editor of that file.
