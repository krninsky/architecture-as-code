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

`ModelPane.tsx` filters the open document. There is no workspace scan and no usage command. The host can read workspace files (`WorkspaceAssetService` already walks roots). The webview must not scan the disk itself.

## Proposed behavior

Two commands on the selection:

**Find neighbors.** The host reads CALM JSON under the workspace (and `calm.externalAssetsPath`) whose names match `calm.files.globs`. It returns nodes in other files that share a relationship with the focused node id. The dialog filters by node type and relationship type. The user selects rows and confirms. Each chosen node is inserted into the open document as a reference: same `unique-id`, `name`, `node-type`, and `details.detailed-architecture` set to the defining file (relative path, or the canonical URL when [17-url-mapping.md](17-url-mapping.md) maps that file). The relationship is inserted with its original `unique-id` when that id is free; otherwise the insert is skipped and the dialog says the id is already in this file. The dialog is resizable and closes on Insert, Cancel, or Escape.

**Find usage.** The host lists other CALM files that contain the selected node id or relationship id. **Open** runs `vscode.open` on that file and then `calm.openCanvas`. It does not insert a node.

Search roots: setting `calm.search.roots`, an array of workspace-relative folders. Empty means the whole workspace. There is no `.calmrj`.

The scan skips `node_modules`, `dist`, and the open file's own path for neighbors (the open file is already on the canvas). Usage includes the open file only as a count, and the list shows other files.

## Implementation plan

1. Add messages `requestNeighborScan` `{ focusId }`, `neighborScanResult` `{ hits }`, `requestUsageScan` `{ id, kind: 'node' \| 'relationship' }`, `usageScanResult` `{ hits }`. Define a hit as `{ file, nodeId, name, nodeType, relationshipId, relationshipType, definingPath }`.
2. Implement the scan in `src/extension/services/workspace-scan.ts`. Parse each file with the same CALM detection as `calm-document.ts`. On parse failure, skip the file and continue. Follow `detailed-architecture` with the reference helper from document 14, up to 32 hops, using document 17 when the href is a URL. Cap the scan (for example a few thousand files) and report when the cap is hit.
3. Feature `src/webview/features/workspace-links/feature.ts` adds two menu actions, enabled when a node (neighbors or usage) or an edge (usage) is selected. The `modal` renders the table. Column headers are File, Name, Type, and Relationship. Full values show in the `title` attribute. Resizing columns is not required; the dialog itself is resizable.
4. Insert builds the next architecture in the webview and calls `changeDocument`. New reference nodes use `definingPath`. Do not copy the foreign node's full metadata. Copy `name`, `description`, `node-type`, `unique-id`, and `details`. Relationship insert uses the stored relationship object, retargeted at the local ids, and drops nothing that schema validation requires.
5. `acceptEdit` must accept the insert. A schema failure leaves the document unchanged.
6. No write to the other files.

### Edge cases

- The focus id occurs as a different node in another file. The hit still lists it; the user decides. The insert uses the other file's node only when the relationship actually cites that id.
- A relationship `unique-id` collision skips that row and inserts the others.
- Binary or huge files are skipped when they fail the CALM text check.
- Read-only drill disables Insert and still allows Usage open.
- The dialog does not close when the scan returns.

## Acceptance criteria and tests

- A fixture workspace with two architectures that share a relationship id returns one neighbor hit.
- Insert writes a reference node and the relationship, and the other file's bytes are unchanged.
- A hit that is a reference stores the defining path, not the intermediate file (chain of two).
- Usage lists the other file and not `node_modules`.
- Cancel writes nothing.
- Tests with an in-memory file map in `workspace-scan.test.ts` and an insert test in the webview transform.

## Dependencies

Document 14 for the defining-href rule and the reference-node shape. Document 17 when a hop is a canonical URL; relative paths work before that. Document 04's id rules apply to any new id this insert must mint; existing relationship ids are kept.
