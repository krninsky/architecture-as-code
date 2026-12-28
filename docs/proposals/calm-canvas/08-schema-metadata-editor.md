# Schema-based metadata editor

## Problem / motivation

CalmStudio edits metadata from the schema: an enum is a dropdown, an array is one row per item with Add and Remove, and a nested object opens in a dialog. CALM Canvas edits flat keys only. An object or an array is shown as `[object]` or `[list]` and cannot be changed on the canvas, so pack metadata and control-like structures force the user back to the JSON text.

## Current behavior

### CalmStudio

Backlog V10, V15, and V18. Commits `600c63268` and `185a79a1b`.

| Item | Location |
| --- | --- |
| Fields from the schema, enum as a select | `calm-studio/apps/studio/src/lib/metadata/metadataFieldsFromSchema.ts` |
| Array rows, Add/Remove, empty array shows Add | `properties/ArrayPropertyEditor.svelte` |
| Nested object is a pretty read-only preview; Edit opens a dialog | `properties/NestedMetadataDialog.svelte`, `metadataForm.ts` (`formatJsonPretty`) |
| One dialog for the whole `metadata` object; keys absent from the schema are left out of that dialog | `properties/MetadataForm.svelte` |
| Per-group editors and custom keys remain | `CustomMetadata.svelte`, `extraMetadata.ts` |
| Applies to node metadata, relationship metadata, and controls or interfaces where a field is an array | V15 note in `BBR.MD` |

### CALM Canvas

| Item | Location |
| --- | --- |
| One key per row; new values are text, number, or boolean | `src/webview/panels/CustomMetadata.tsx`, `AddField.tsx`, `ValueField.tsx` |
| Objects, arrays, and null are not expandable | `SyncedField.tsx` shows `[object]` or `[list]` and is read-only |
| Hidden tool keys | `_style`, `standard-node-style`, and the other names in `CustomMetadata` |
| Enums exist for control requirement properties only | `ControlsList.tsx` |
| Schemas for the open document | `src/webview/stores/document-schemas.ts`, message `requestSchemas` / `schemasResult` |

## Proposed behavior

The properties panel keeps the current custom-key list. It adds **Edit metadata…** for the selected node or relationship.

The dialog is built from the schema that applies to that item:

- string, number, and boolean use the existing field widgets
- a schema `enum` (or `allowedValues`) is a `<select>`
- an array of primitives or objects is a list with Add and Remove; an empty array shows Add and no blank row
- a nested object is a group of the same widgets
- the preview in the panel, and any raw fallback, is pretty-printed JSON

Keys that are not in the schema do not appear in the dialog. They stay on the custom-key list. Tool keys (`_style`, `_layout`, `building-block-style`, standard-node keys) do not appear in either list.

The dialog closes on Save, Cancel, or Escape. A backdrop click does nothing. Save is one undo step. Cancel discards the draft. Read-only drill and a reference node ([14-reference-nodes.md](14-reference-nodes.md)) can open the dialog and cannot save.

Interface lists and control requirement forms keep their current editors. Where one of those forms shows a complex value as `[object]`, the same array and object widgets are used.

## Implementation plan

1. Add `metadataFieldsFromSchema(schema, value)` under `src/webview/panels/metadata/`. Input is the JSON Schema object for the metadata property and the current value. Output is a field tree: `{ path, kind, enumValues, itemSchema }`. Do not fetch a schema. Use the schema object `document-schemas.ts` already holds for the document. If the node type comes from a pack, also look at the pack `standard.$id` when the host has put that schema in `schemasResult`. If no schema lists `metadata` properties, the button still opens the dialog and the dialog says that the schema does not describe metadata. The custom-key list remains the editor in that case.
2. Feature `src/webview/features/metadata-editor/feature.ts` adds a `properties` surface with the button and a `modal` surface for the dialog. Draft state lives in the feature, not in the document.
3. Save calls `runtime.updateNode` or the edge update path with the metadata object. Reuse `metadata-key.ts` so an array of metadata objects is updated in place and not collapsed to one object. Run the result through `changeDocument` / `acceptEdit`.
4. Pretty-print with `JSON.stringify(value, null, 2)` for the preview. The preview is text, not HTML.
5. Array editor: Add appends `""`, `0`, `false`, or `{}` based on `items.type`. Remove deletes that index. Order is the order in the file.
6. Leave `CustomMetadata.tsx` in place for keys outside the schema. Filter out keys the dialog owns so they are not edited in two places. A key that is both in the schema and edited on the custom list would race; the custom list hides schema keys once this feature is enabled.

### Edge cases

- `additionalProperties` is true and the schema also lists properties. Listed keys use the dialog. Other keys stay on the custom list.
- A value has the wrong type for the schema (a string where an object is required). Show the pretty text and a note. Do not destroy the value on open. Save of other fields must preserve it.
- Very large metadata (hundreds of keys) still scrolls inside the dialog. The dialog is resizable.
- Disabled feature (`calm.canvas.enabledFeatures` omits `metadata-editor`) leaves today's `CustomMetadata` behavior, including complex values as read-only text.

## Acceptance criteria and tests

- A schema enum renders a select and save writes the chosen string.
- An array of strings shows one row per item. Add and Remove round-trip. An empty array shows Add.
- A nested object is edited in the dialog and is pretty-printed in the panel.
- A key that is not in the schema is unchanged by Save and still appears on the custom list.
- `_style` is not a row in the dialog.
- Cancel after an edit does not change the document text.
- Schema guard rejection keeps the previous metadata and shows `rejectedEdit`.
- Tests beside the field builder, plus a render test for the dialog and a round-trip test through `document-edit.ts`.

## Dependencies

None. Reference-node read-only from document 14 should disable Save when that document has landed. Appearance keys from documents 01 and 06 stay on their own controls, not in this dialog.
