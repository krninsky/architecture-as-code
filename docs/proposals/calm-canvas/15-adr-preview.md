# ADR list and preview

## Problem / motivation

An architecture can list ADRs in `adrs`. CalmStudio shows that list when nothing is selected, can add a Hub ADR or a local Markdown file, and previews the ADR. The preview renders Markdown tables. CALM Canvas keeps the `adrs` array when it writes other edits and never shows it. The Hub client can list and fetch ADRs, and the canvas never calls it. VS Code already has a Markdown editor. A local ADR file should open there.

## Current behavior

### CalmStudio

Commits `2bd93446b` (preview, dialogs stay open, local and Hub add) and `e61b853fc` (tables). Backlog V16.

| Item | Location |
| --- | --- |
| List, add, edit, remove, reorder | `calm-studio/apps/studio/src/lib/adr/DocumentAdrList.svelte`, `adr/adrs.ts` |
| Shown when nothing is selected | `properties/PropertiesPanel.svelte` |
| Local value is a path relative to the architecture file | `adrRelativeToFile` |
| Hub value is `{hub}/calm/namespaces/{ns}/adrs/{id}` with no revision | `addHubAdr` |
| Duplicates are refused | `addAdr` |
| Read-only tab can view and cannot edit | `DocumentAdrList.svelte` |
| Local `.md` rendered as a safe Markdown subset, including GFM tables | `adr/safeMarkdown.ts` (`renderSafeMarkdown`, `renderTable`) |
| `http(s)` ADR fetched and shown as Hub fields | `AdrPreview.svelte`, `parseHubAdr`, `previewFromHub` |
| Hub picker | `adr/HubAdrDialog.svelte`, `hub/hubClient.ts` (`listHubAdrs`, `fetchHubAdr`) |
| Moving a file rewrites relative `adrs` | explorer move (excluded; see the [index](README.md)) |

The safe renderer escapes HTML first, then handles headings, lists, bold, italic, `https` links, fenced code, and tables (header, delimiter, alignment, `\|` as a literal pipe). Raw HTML is not executed.

Dialogs in this feature close on Cancel, Close, or Escape. A backdrop click does not close them (`2bd93446b`).

### CALM Canvas

`flowToCalm` spreads the last parsed architecture, so `adrs` survives an unrelated edit (`calm-editor-transformer.test.ts`). There is no ADR panel. `AdrEntry` in `src/extension/types/messages.ts` is unused. `HubClient.getAdrs`, `getAdr`, and `getAdrRevisions` (`src/extension/services/hub-client.ts`) are used from tests only. The webview does not call Hub directly.

## Proposed behavior

When no node and no edge is selected, the properties panel lists `adrs` for the open architecture.

The user can:

- view an entry
- add a Hub ADR from a namespace list
- add a local Markdown file as a path relative to the architecture file
- edit the string (an empty string is refused)
- remove an entry
- reorder entries

A duplicate string is refused.

**View** of a local `.md` or `.markdown` file opens that file in the VS Code Markdown editor. The host resolves the relative path and calls `vscode.openWith` with the Markdown Editor that **View: Reopen Editor With...** lists for `.md`. If that editor is not available, open the file with `vscode.markdown.preview.editor` (Markdown preview in the same tab). Do not call `markdown.showPreviewToSide`. Do not render the local file in a canvas overlay or modal. The same path again activates the tab that is already open. Canvas does not lock that Markdown tab: VS Code owns edit, preview, save, and undo of the `.md` file.

**View** of a Hub URL stays in the canvas (an overlay or a modal). The extension host fetches the ADR and shows labeled fields (status, context, drivers, options, outcome, links). Hub option text and context go through the Markdown renderer. Any other value is shown as plain text in that canvas preview.

On a read-only drill, View works and Add, Edit, Remove, and Reorder do not.

The Hub dialog and the local-file dialog close on OK, Cancel, or Escape only.

This proposal does not rewrite `adrs` when the user renames a file in the VS Code explorer. That rewrite belonged to the Studio file tree.

## Implementation plan

1. Feature `src/webview/features/adr-preview/feature.ts` with a `properties` surface (visible when `selectedNode` and `selectedEdge` are null) and a `modal` surface for the Hub preview and the pickers. Local Markdown does not use that modal.
2. Read and write the `adrs` array through `runtime.changeDocument` so formatting outside the array stays, via `editedDocument`. One undo step per add, remove, reorder, or edit. Refuse a value that is already in the array.
3. Add messages in `src/extension/types/messages.ts`:
   - `openAdr` `{ ref: string }` → host opens a local Markdown file, or replies that the ref is a Hub URL or plain text
   - `requestAdrPreview` `{ ref: string }` → `adrPreviewResult` `{ ref, kind: 'hub' \| 'text', body }` for Hub and other values
   - `requestHubAdrNamespaces` and `requestHubAdrs` `{ namespace }` → the lists
   - `pickAdrFile` → host shows an open dialog, returns a relative path or a cancel
4. Handle them in `canvas-panel.ts`. A local `.md` or `.markdown` path is resolved from the architecture file directory, must stay inside the workspace, and is opened with the VS Code Markdown editor. Do not read that file into the webview. Hub calls use `HubClient.getAdrs` and `getAdr`. The webview never uses `fetch` for this.
5. Port `renderSafeMarkdown` to `src/webview/features/adr-preview/safe-markdown.ts` for Hub option text and context only. Render to React elements, or to escaped HTML assigned through a sanitizer that only allows the tags the function emits (`p`, `h1`–`h3`, `ul`, `ol`, `li`, `strong`, `em`, `a`, `code`, `pre`, `table`, `thead`, `tbody`, `tr`, `th`, `td`). Do not pass the source Markdown to `dangerouslySetInnerHTML`. Links are `https` only and open with `window.open` only if the product already allows it; otherwise leave them as text. Prefer React nodes so no HTML sink exists.
6. Relative path: `path.relative` from the architecture file's directory, POSIX separators in the JSON. A path that escapes the workspace is refused.
7. If Hub is disconnected, the Hub button explains that **CALM: Connect to Hub** is required. It does not invent a URL.

### Edge cases

- `adrs` missing: treat it as `[]`. Save of the first add creates the array.
- `adrs` is not an array: show the pretty text and do not offer Add. Do not destroy the value.
- A local Markdown file that disappears: View shows a warning and does not open an editor.
- A local file that is not `.md` or `.markdown`: View shows the path as plain text in the canvas preview. It does not open a Markdown editor.
- A Hub table with unequal columns still renders the cells that exist, matching `renderTable`.
- The Hub preview counts as view state. It does not create a second document undo stack. Closing it returns to the architecture.
- Opening the local Markdown file does not split the window. The canvas tab stays. Document 24 still switches Canvas and JSON in the architecture tab.

## Acceptance criteria and tests

- With nothing selected, the panel lists each `adrs` string. Selecting a node hides the list and shows node properties.
- Add, remove, edit, and reorder round-trip, and an unrelated node move leaves `adrs` unchanged (existing transformer test stays green).
- A second add of the same string does not change the file.
- View of `docs/adr-001.md` opens that file in the VS Code Markdown editor. The canvas does not show a Markdown overlay for it. A second View of the same path activates the open tab.
- View does not call `markdown.showPreviewToSide`.
- A Hub ADR option with a Markdown table renders as a table in the canvas preview. A raw `<script>` in that Hub text is shown as text.
- Hub add stores the URL `HubClient` already builds, with no revision query.
- Read-only drill can open View and cannot add.
- Backdrop click leaves the Hub dialog open. Escape closes it.
- Tests in `safe-markdown.test.ts` (headings, lists, table, escaped HTML, `\|`) for Hub text, a host test that View of a local `.md` opens the Markdown editor, and a document-edit test for the array.

## Dependencies

Hub connect already exists. Document 17 is not required for a relative file or a Hub URL. A canonical URL that is not a Hub ADR URL stays plain text until document 17 resolves it; the preview may then ask the host to map it. That call is optional and should be a follow-up inside document 17, not a blocker for the list.
