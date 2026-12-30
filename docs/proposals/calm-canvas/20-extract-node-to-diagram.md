# Extract a node into its own diagram

## Problem / motivation

CalmStudio can take a node and the nodes nested inside it, write them to a new architecture file, and replace the original node with a reference to that file. CALM Canvas can drill into a reference that already exists. It cannot create that split, so a diagram that has grown too large stays in one file unless the user cuts JSON by hand.

## Current behavior

### CalmStudio

Backlog V4. The extract implementation is `calm-studio/apps/studio/src/lib/project/extractSubgraph.ts` (`collectExtractSubgraph`, `applyExtractToParent`) and `project/ExtractToDiagramDialog.svelte`.

The selected node and its containment descendants move to a new file. Relationships that cross the boundary stay on the parent. The parent node becomes a stub whose `detailed-architecture` points at the new file. The dialog shows a folder and a file name. Studio fills the default from `.calmrj` naming patterns (`project/naming.ts`, `resolveExtractPath`). The user can edit both before OK.

Naming placeholders in Studio are `{{name}}`, `{{id}}`, `{{componentId}}`, and `{{serviceId}}`, slugified with `normalizeSlug`.

### CALM Canvas

There is no extract command. New files are created by the user in the explorer. Drill and reference stubs are [14-reference-nodes.md](14-reference-nodes.md). URL mapping is [17-url-mapping.md](17-url-mapping.md).

## Proposed behavior

With a node selected, **Extract to diagram…** opens `window.showSaveDialog`. The default URI is the directory of the open file plus `<slug-of-name>.architecture.json`. The user can change folder and file name in that dialog.

OK on the save dialog:

- writes a new CALM architecture in that folder containing the node, its containment descendants, and the relationships whose ends are all inside that set
- relationships with an end outside the set stay in the parent; the extracted node id remains so the relationship still resolves
- the parent file replaces the extracted node with a reference stub (`unique-id`, `name`, `node-type`, `description`, `details.detailed-architecture` set to the relative path of the new file) and removes the descendants and the internal relationships
- layout for the moved nodes goes with them; the stub keeps the parent's `_layout` entry for that id
- the canvas reloads the parent and selects the stub

Cancel writes nothing. There is no canvas dialog for the path.

There is no `.calmrj` naming profile. The default file name is the slug of the node name plus `.architecture.json`. A setting is not required for the first version. If `calm.urlMapping` is in use, a later message can show the canonical URL that would be written instead of a relative path when the new file's path is the mapping target for a URL. The default remains the relative path so extract works with no mapping file.

The new file's `$schema` matches the parent. Nodes and relationships keep their `unique-id`s.

## Implementation plan

1. Port `collectExtractSubgraph` and `applyExtractToParent` to `src/webview/transforms/extract-subgraph.ts` as pure functions on the parsed architecture. Unit-test boundary relationships, a container with children, and a node with no children.
2. Feature `src/webview/features/extract-diagram/feature.ts` menu action, enabled when one node is selected and the canvas is editable. The host shows `window.showSaveDialog`. There is no canvas modal for folder and file name.
3. Messages: `requestExtractDiagram` `{ document }` and `extractDiagramResult` `{ ok, relativePath, error }`. The host shows the save dialog, writes the new file with `workspace.fs`, refuses a path outside the workspace or an existing file (default is refuse; VS Code save dialog may ask before replace), then the webview `changeDocument`s the parent to the stub form. Write the new file only after the parent transform succeeds in memory. If the parent `acceptEdit` fails, do not write the new file. If the file write fails, do not change the parent.
4. Use `afterWrite` so the parent edit is one undo step. Undo restores the parent text. It does not delete the new file. The result message tells the user the new file remains. That matches a filesystem create that VS Code undo cannot absorb.
5. Slug: the same character rule as [04-relationship-identity-and-type-change.md](04-relationship-identity-and-type-change.md) (`a-z`, `0-9`, `-`).
6. Relative `detailed-architecture` uses POSIX separators.

### Edge cases

- The selection is a reference stub. The action is disabled. Extract the defining file instead (document 14).
- The subgraph includes a node whose id the new document would duplicate. Ids are preserved, so a duplicate inside the subgraph is a source-document problem; abort and name the id.
- Read-only drill hides the action.
- The chosen file exists. The host says so and does not overwrite.

## Acceptance criteria and tests

- Extracting container `platform` with child `api` writes `api` and `platform` and their `composed-of` into the new file, and the parent keeps a stub `platform` whose `detailed-architecture` is the relative path.
- A `connects` from `api` to `ledger`, where `ledger` stays in the parent, remains in the parent and is absent from the new file.
- Cancel of the save dialog does not create a file and does not change the parent text.
- Extract does not open a canvas dialog for the path.
- A path outside the workspace is refused by the host.
- Schema refusal on the parent creates no file.
- Tests in `extract-subgraph.test.ts` and a host test with a memory file system for the path check.

## Dependencies

Document 14 so the stub is recognized as a reference after extract. Document 17 is optional for writing a canonical URL. Document 04's slug rule is copied, not blocked on that document's relationship work.
