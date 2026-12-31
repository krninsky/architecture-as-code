# Workspace templates and pattern editing

## Problem / motivation

CalmStudio loads extra architecture templates from a project folder and treats CALM CLI pattern files as templates the user can instantiate, including patterns that ask for choices. It can also open a pattern file as a canvas and save it back as a pattern schema. CALM Canvas applies CALM native patterns from `patterns/**/*.pattern.json` and from Hub, and it can export a pattern. The template picker component is not mounted. The user cannot point at a team template folder, and a pattern file does not open as an editable diagram. This proposal does not add a project pattern folder.

## Current behavior

### CalmStudio

Backlog V6, V7, and V8.2. Commits `ed031f2a9` and `0039d9335`.

| Item | Location |
| --- | --- |
| `templates.dir` JSON files merge into the template picker; the same id replaces the bundled card | `calm-studio/apps/studio/src/lib/templates/projectTemplates.ts`, `TemplatePicker.svelte` |
| `patterns.dir` project pattern JSON appears as cards | `templates/projectPatterns.ts`, `patternRegistry.ts` |
| Generate uses the shared CALM stack, not a second implementation | `generateFromPattern.ts` |
| Choices open a dialog | `PatternChoicesDialog.svelte` |
| A pattern opens as an editable canvas (`kind: 'pattern'`) and save writes the pattern schema | `templates/patternSchemaGraph.ts` (`patternSchemaToArchitecture`, `architectureToPatternSchema`) |

Studio's bundled FluxNova and OpenGRIS template tabs are hidden when a project sets `ui.demo` false (V13, `demoUi.ts`). Canvas has no demo toolbar. Pack visibility is already `calm.packs.enabled`. Do not add a demo gate.

### CALM Canvas

| Item | Location |
| --- | --- |
| Apply pattern, new from pattern | `src/webview/features/patterns/` (`merge-pattern.ts`, `PatternPicker`) |
| Pattern instantiation fills open ids and `[[PLACEHOLDER]]` references. It does not ask the user for a choice | `src/webview/panels/pattern-instantiation.ts` (`instantiateFromPattern`), called from `PatternPicker.tsx` |
| Local CALM patterns | `WorkspaceAssetService` scans `patterns/**/*.pattern.json` |
| Hub patterns | `hub-asset-service.ts` loads patterns from the connected Hub |
| Export as pattern | `src/webview/features/export-pattern/` |
| Template picker, unmounted | `src/webview/panels/TemplatePicker.tsx` (drops a `_template` key; nothing imports the component) |
| Pattern `$schema` read by the host so an architecture that names a pattern can be validated | `src/extension/services/pattern-schema.ts` |
| The canvas does not open a `.pattern.json` file as an editable diagram | no `patternSchemaToArchitecture` in the extension |

## Proposed behavior

**Templates.** Setting `calm.templates.folders` (workspace-relative directories) adds each `*.json` architecture in those folders to a template list. **New from template** creates a document the same way **New from pattern** does when the user starts from a template: the host opens a new untitled or a chosen file whose body is the template JSON. The existing unmounted picker can be the list. A template id that matches a bundled card replaces that card. This proposal does not invent bundled FluxNova cards if Canvas does not ship them.

**Patterns.** The pattern picker keeps CALM native patterns from the local scan `patterns/**/*.pattern.json` and from Hub. Do not add `calm.patterns.folders`. Do not port Studio `patterns.dir` or `projectPatterns.ts`. When a pattern has choices, the apply dialog asks for them before `applyPatternTo`. Use the choice data the pattern schema already contains. Generate with the same merge the patterns feature uses (`merge-pattern.ts` / the shared generator the CLI uses). Do not write a second generator.

**Edit a pattern.** When the open file is a `*.pattern.json`, the canvas shows the pattern's nodes and relationships using `patternSchemaToArchitecture`. Save writes `architectureToPatternSchema` back to that file. The banner says the file is a pattern. Nodes and relationships that the pattern schema cannot represent are refused by `acceptEdit` with `rejectedEdit`, and the file is unchanged.

Demo UI from V13 is not part of this proposal.

## Implementation plan

1. Add `calm.templates.folders` in `package.json`. Add a small template walker for architectures in those folders. Keep the existing local pattern scan and Hub pattern load. Send templates with a new message `templatesLoaded`, parallel to `patternsLoaded`.
2. Mount a template entry point from feature `patterns` or a new feature `templates` that reuses `TemplatePicker.tsx`. Applying a template posts `requestNewFromTemplate` `{ text }`. The host writes an untitled document or shows `window.showSaveDialog`, then opens the canvas on it. Do not replace the user's current dirty document without the existing unsaved-changes behavior VS Code already applies when opening a file. The template list can stay a Quick Pick or the existing picker. The path of a new file stays in the save dialog.
3. Keep `instantiateFromPattern` for open ids and `[[PLACEHOLDER]]` references. Add a choice dialog only for a pattern that declares choices (OK, Cancel, Escape; backdrop does not confirm). Pass the answers into that existing instantiator, then into `applyPatternTo`. If `@finos/calm-shared` already instantiates patterns for the CLI, call that API from the host rather than writing a second choice substitution. The webview sends the chosen values; the host returns the architecture JSON.
4. Port `patternSchemaToArchitecture` and `architectureToPatternSchema` into `src/webview/transforms/pattern-graph.ts`. On `modelUpdated`, if the file name ends with `.pattern.json` or the JSON has the pattern schema shape `pattern-schema.ts` already detects, load the graph form. On save, `editedDocument` uses the pattern writer. Keep `export-pattern` for writing a pattern from a normal architecture.
5. Tests use fixture pattern JSON from the repo examples where the license allows, or small inline fixtures.

### Edge cases

- A template that is not valid CALM is listed and refused on apply, with the schema errors.
- A Hub pattern and a local pattern share an id. Keep the existing picker rule. Do not add a folder override list.
- Editing a pattern does not offer Extract or Hub drop. Those write architecture documents. Hide them when the pattern banner is up, or let `acceptEdit` refuse.
- Read-only files (a pattern under `node_modules`, if one were scanned) are not scanned. The template walker stays inside the workspace and the configured template folders.

## Acceptance criteria and tests

- A JSON file in a configured template folder appears in the picker and apply creates a document with that body.
- The pattern picker lists a local `patterns/**/*.pattern.json` file and a Hub pattern. It does not list a file that sits only in an extra project folder.
- A pattern with one choice waits for the answer and the merged document contains the chosen node.
- Opening a `.pattern.json` shows its nodes. A move that the pattern schema allows saves a pattern file. A change the schema rejects does not write.
- `ui.demo` is not added.
- Tests for the pattern graph round-trip and for choice merge. Reuse `merge-pattern.test.ts` where the input is the host result.

## Dependencies

Document 17 when a pattern `$schema` or `$ref` is a canonical URL. Relative pattern files work without it. The patterns feature already on Canvas is the base; this document extends it.
