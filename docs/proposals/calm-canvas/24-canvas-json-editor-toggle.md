# Canvas and JSON in one editor tab

## Problem / motivation

Opening a CALM file should show the canvas as the editor of that file. The user should switch to the JSON of the same file in the same tab, the way VS Code Markdown switches between source and preview (`Ctrl+Shift+V`). CALM Canvas today opens a webview beside the JSON editor, splits the window, and locks the canvas group. The JSON and the diagram sit in two editor groups.

This is a change of how Canvas sits in VS Code. It is not a CalmStudio port. Studio keeps the JSON editor beside the diagram.

## Current behavior

### VS Code Markdown

| Action | Result |
| --- | --- |
| Open Preview (`Ctrl+Shift+V`) | The same tab shows the rendered preview, or the source again |
| Open Preview to the Side (`Ctrl+K V`) | A second editor group beside the source |
| Reopen Editor With | Text Editor, Markdown preview, or Markdown Editor |
| `workbench.editorAssociations` | Preview can be the default editor for `*.md` |

The Markdown Editor returns to source from the editor-type dropdown in the breadcrumbs bar. This proposal copies the same-tab switch. It does not copy preview to the side.

### CALM Canvas

`calm.openCanvas` creates one `WebviewPanel` with `ViewColumn.Beside` (`canvas-panel.ts` `reveal`). With one editor group, `arrangeEditorGroups` sets a 30/70 layout and locks the canvas group. Drill and drill-up call `showTextDocument` in the JSON column. `Ctrl+S` on the canvas runs `calm.saveDocument`, because the active tab is the webview, not the file. `calm.openCanvas` is bound to `Ctrl+Shift+K` when `resourcePath in calm.documentPaths`. In the text editor that chord is Delete Line. The webview handles `Ctrl+Z` / `Ctrl+Y` on a 50-step stack in `canvas-document.ts`. `EditorSelectionSync` highlights the selection in a visible text editor and scrolls to it (`revealRange`). Moving the cursor into a node, relationship, or flow sends `selectElement`, and the canvas selects that element and fits the view. That sync runs only while both views are open. Canvas edits write the `TextDocument`. Unsaved JSON edits already flow back to the canvas. The README says the canvas opens beside the JSON editor.

One panel serves the window. A second CALM file replaces the document in that panel.

## Proposed behavior

Register a `CustomTextEditorProvider` (`calm.canvas`) for CALM architectures. Opening a matching file shows the canvas in that tab. The tab title is the file name. VS Code treats it as the editor of the file: dirty mark, save, hot exit, and undo of the `TextDocument`.

The editor title has **JSON** and **Canvas**. **JSON** reopens the same resource as the default text editor in the same group (`vscode.openWith` with `default`). **Canvas** reopens it with `calm.canvas`. The window does not split. **View: Reopen Editor With...** lists the same two editors.

`Ctrl+Shift+V` toggles Canvas and JSON for the active CALM editor, in the same tab, the same chord Markdown uses for source and preview. Bind it only when the active resource is a CALM file or `activeCustomEditorId == 'calm.canvas'`. Do not bind `Ctrl+Shift+K`: in the JSON editor that chord is Delete Line. Remove the current `calm.openCanvas` binding on `Ctrl+Shift+K`. The Markdown side-by-side command has no Canvas counterpart.

Undo and redo are the `TextDocument` undo stack. A canvas edit is a `WorkspaceEdit`. The webview does not call `preventDefault` on `Ctrl+Z` or `Ctrl+Y`, and it does not keep a second 50-step stack for those keys.

A JSON edit still updates the canvas when the user switches back. A canvas edit still writes the file text and keeps formatting, as today. Problems still underline the JSON when the text editor is showing.

The focused element stays the same across the switch:

- Canvas → JSON. A selected node or relationship is the focus. After the text editor opens, the host finds that element with `locateElement`, places the cursor at the start of its JSON object, and scrolls it into view (`revealRange`). The properties panel selection is the source of that focus.
- JSON → Canvas. The host reads the element under the cursor with `elementAt`. After the canvas editor opens, it selects that node or relationship and fits the view, the same way a model-pane click does today.
- A flow, or a relationship with no line of its own, follows the same rule: JSON scrolls to the object, and Canvas highlights the members.

The same sync runs for **JSON**, **Canvas**, `Ctrl+Shift+V`, and **Reopen Editor With...**. If the canvas has no selection, JSON keeps its cursor. If the JSON cursor is not inside a node, relationship, or flow, Canvas keeps its previous selection.

Drill opens the target file as its own canvas editor in the same group. The parent tab stays. Drill-up activates the parent tab. Drill does not clear the parent undo stack. Read-only drill (standard node) stays read-only.

Two CALM files can be open as two tabs. Each tab has its own canvas.

A `.json` file that is CALM only by content still opens as JSON, because `customEditors.selector` is a static glob. **CALM: View in CALM Canvas** then opens `calm.canvas` for that file. The selector uses the default `calm.files.globs`: `*.calm.json` and `*.architecture.json`. A path added only in the setting uses the command, the same way content-only files do.

`workbench.editorAssociations` can set the text editor as the default for those globs. Canvas then opens from the command or from **Canvas**.

## Implementation plan

1. Add `contributes.customEditors` with `viewType` `calm.canvas`, `displayName` `CALM Canvas`, `priority` `default`, and selectors `*.calm.json` and `*.architecture.json`. Add activation `onCustomEditor:calm.canvas`. Register `CustomTextEditorProvider` in `extension.ts`.
2. Move panel setup out of `createWebviewPanel(..., ViewColumn.Beside)`. `resolveCustomTextEditor` fills the webview for that `TextDocument`. Drop `arrangeEditorGroups`, the 30/70 layout, and `lockEditorGroup`.
3. Keep one canvas session per open custom editor. Replace the window singleton in `extension.ts`. Hub, packs, and diagnostics stay shared.
4. Add commands `calm.showJson` and `calm.showCanvas`. Put them on `editor/title` with `when` clauses for the text editor and for `activeCustomEditorId == 'calm.canvas'`. Point `calm.openCanvas` at the toggle. Bind `Ctrl+Shift+V` to the toggle with a `when` clause for CALM files and for `calm.canvas`. Remove the `Ctrl+Shift+K` keybinding.
5. Point drill and drill-up at `vscode.openWith` for the target URI in the current group. Open the target as its own tab. Stop calling `showTextDocument` for that navigation. Do not replace the parent document in the same editor.
6. Save uses the custom editor's `TextDocument`. Keep `calm.saveDocument` only if a canvas write can still be pending when save runs; then flush that write and save the document. Remove the webview-only `Ctrl+S` binding when VS Code save already reaches the file. Remove the webview `Ctrl+Z` / `Ctrl+Y` handlers. Canvas writes go through `WorkspaceEdit` so VS Code undo applies.
7. Keep `SyncCoordinator`, `changeDocument`, the schema guard, and `onDidChangeTextDocument`. Keep `locateElement` and `elementAt` in `element-location.ts`. On Canvas → JSON, after `openWith` shows the text editor, call a reveal that also moves the cursor into the element. Today's `EditorSelectionSync.reveal` only highlights and does not move the cursor; the toggle needs the cursor on that object so the reverse switch still sees the same element. On JSON → Canvas, after the custom editor is ready, send `selectElement` for `elementAt` of the cursor. Wait until the canvas has loaded the document before that select. In canvas mode there is no visible text editor, so live highlight waits until JSON is showing.
8. Update `calm-plugins/vscode/README.md`, `docs/docs/calm-canvas/canvas-basics.md`, and `calm-plugins/vscode/AGENTS.md` in the same change. Duplicate `unique-id`s are still fixed in the JSON editor; the canvas basics page says to switch to **JSON**.

### Edge cases

- Invalid JSON: the canvas stays read-only and says why. **JSON** still opens the text.
- Missing or duplicate ids: same as today. **Add IDs** stays on the canvas. Duplicates are edited in JSON.
- The user splits the editor with the VS Code split command. That is the user's layout. Canvas does not create the split.
- A canvas write is in flight when the user switches to JSON. Finish the write, then reopen. JSON shows the written text.
- Hub read-only open ([19-hub-architecture-references.md](19-hub-architecture-references.md)) is not a workspace `TextDocument`. It stays a webview tab. It does not use this custom editor.
- `retainContextWhenHidden` can stay, so a switch back to Canvas does not rebuild the diagram from scratch. The document text is still the source of truth.
- The focused element was deleted in the other view. Skip the scroll and the select. Do not invent a neighbour.
- Multi-select on the canvas: use the last focused node or relationship, the same one the properties panel shows.
- Invalid JSON: `elementAt` and `locateElement` return nothing. Switch still opens the other view. No scroll and no select.

## Acceptance criteria and tests

- Opening `payments.architecture.json` shows the canvas in that tab. No second editor group appears. The group is not locked.
- **JSON** shows the text editor of the same file in the same tab. **Canvas** returns to the diagram. The file URI does not change.
- A node rename on the canvas, then **JSON**, shows the new name in the text. An edit in JSON, then **Canvas**, shows the edit on the diagram.
- Select node `payments-api` on the canvas, switch to **JSON**: the text editor cursor is in that node object and the object is in view.
- Select relationship `user-api` on the canvas, switch to **JSON**: the cursor is in that relationship object and the object is in view.
- Place the JSON cursor inside node `payments-api`, switch to **Canvas**: that node is selected and in view.
- Place the JSON cursor inside relationship `user-api`, switch to **Canvas**: that relationship is selected and its ends are in view.
- `Ctrl+Shift+V` uses the same focus sync as the title buttons.
- With JSON focused, `Ctrl+Shift+K` deletes the current line.
- `Ctrl+Z` on the canvas undoes the last `TextDocument` edit. A later undo in JSON sees the same stack.
- Drill into `detailed-architecture` opens the target as its own canvas tab. The parent tab stays and keeps its undo. Drill-up returns to the parent.
- Two architecture files open as two canvas tabs.
- `Ctrl+S` on the canvas saves the file.
- A file that is CALM only by content opens as JSON. The command opens the canvas editor for it.
- Tests for the provider resolve, the toggle commands, drill `openWith`, a save after a pending canvas write, and the focus sync in both directions. Panel tests that expect `ViewColumn.Beside` change with the new open path.

## Dependencies

None of documents 01–23 must land first. Document 19 keeps Hub open as its own read-only surface. Later implementation updates the published Canvas docs named in the plan.
