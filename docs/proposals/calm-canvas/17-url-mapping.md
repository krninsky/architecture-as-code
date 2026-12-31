# Canonical URL mapping

## Problem / motivation

CalmStudio resolves a canonical URL in `$schema`, `$ref`, `$id`, or `detailed-architecture` through a CLI `url-mapping.json` before it validates or opens the target. The mapped file is read from disk. An unmapped URL is a validation issue and is not fetched. CALM Canvas resolves a drill path from the document directory and the workspace. It has no mapping file, so a `detailed-architecture` that holds an `https` canonical URL does not open the local file the rest of the CALM toolchain uses.

## Current behavior

### CalmStudio

Commit `d6de68813`. Backlog V10. This is the implemented behavior. The namespace-root idea in Vxx of `BBR.MD` is explicitly not to be built.

| Item | Location |
| --- | --- |
| Project key `urlMapping.path` points at the mapping file | `calm-studio/apps/studio/src/lib/project/urlMapping.ts` |
| CLI shape: JSON object of canonical URL → relative path | `parseUrlMappingJson`, `lookupMappedUrl` |
| Paths are relative to the mapping file and cannot escape the project | `urlMappingLoad.ts` |
| Validate and schema load use the map and do not fetch | `templates/mappedCalmLoader.ts`, `validation/patternValidate.ts` |
| Hub architecture URLs stay on the Hub client | `urlMapping.ts` |
| Unmapped `$id`, `$schema`, and `$ref` become validation issues, except bundled CALM schemas | `collectCanonicalUrls` |

The project file (`.calmrj`) is not ported. See the [index](README.md).

### CALM Canvas

`CanvasPanel.handleDrillInto` resolves a filesystem path. It does not read `url-mapping.json`. Schema loading uses the document `$schema`, bundled releases, and `calm.schemas.additionalFolders`. Hub URLs for standards and patterns already go through `HubClient`. There is no `calm.urlMapping` setting.

## Proposed behavior

A workspace may contain `url-mapping.json` at a root, or the user may set `calm.urlMapping` to a workspace-relative path. The file is a JSON object. Each key is a canonical URL. Each value is a path relative to the mapping file.

When the canvas or the host needs a canonical URL:

- a mapped URL reads that file, after the path is resolved and checked to stay inside the workspace
- a Hub URL (the connected `calm.hub.url` origin, or the existing Hub resource shape) stays on `HubClient`
- a bundled CALM meta-schema URL stays on the bundled schema
- any other `http` or `https` URL is not fetched; validation adds an issue, and drill reports that the URL is not mapped

Drill of `detailed-architecture`, pattern schema load, and `$ref` resolution in validation use this order. Relative filesystem paths keep today's resolver and do not go through the map.

The mapping file is watched like packs. A change applies on the next drill or validation. It does not rewrite documents.

## Implementation plan

1. Add setting `calm.urlMapping` (string, workspace scope) in `calm-plugins/vscode/package.json`. Empty means: look for `url-mapping.json` in each workspace root.
2. Add `src/extension/services/url-mapping.ts` with `parseUrlMapping`, `lookup`, and `resolveInsideWorkspace`. Port the escape check from `urlMappingLoad.ts`. Reject a value that is absolute, that contains a `..` segment after normalization, or that leaves the workspace.
3. Call the lookup from `handleDrillInto` before the filesystem and glob search. On a hit, `drillIntoFile` opens the mapped file.
4. Call the lookup from the schema loader used by `validation-diagnostics.ts` and `pattern-schema.ts` when a `$schema` or `$ref` is an `https` URL that is not a bundled CALM release and not a Hub URL. Read the mapped JSON from disk. On a miss, add a diagnostic with a JSON pointer to the property. Do not call `fetch`.
5. Message `urlMappingChanged` is optional. The host can resolve on each `drillInto`, so the webview does not need the map. Prefer host-side resolution so the webview never sees a raw path outside the rule.
6. [14-reference-nodes.md](14-reference-nodes.md) `resolveReference` uses the same service when a hop is an `https` URL.
7. [15-adr-preview.md](15-adr-preview.md) may pass a non-Hub `https` ADR ref through the same lookup. A miss shows the URL as text.

### Edge cases

- Invalid JSON or a non-object root: the host logs a warning and treats the map as empty. Validation reports one issue on the architecture that needed a URL.
- Two workspace roots each have a file. The root that contains the open document wins. The setting overrides both.
- A mapped path that does not exist is a drill failure and a validation issue, not a network retry.
- `file:` URLs are not fetched and are not treated as mapped keys unless the key is present as text.

## Acceptance criteria and tests

- A map `{ "https://example.com/arch/payments.json": "models/payments.architecture.json" }` drills `detailed-architecture` of that URL to the file, and the test workspace does not receive an HTTP request.
- A value of `../secrets.json` is rejected and does not read the file.
- An unmapped `https` `$schema` that is not a bundled CALM schema adds a diagnostic and does not call the network.
- A Hub standards URL still uses `HubClient`.
- A relative `detailed-architecture` such as `./other.json` still resolves as it does today.
- Tests in `url-mapping.test.ts` for parse, escape, and lookup, plus a drill test with a fake workspace.

## Dependencies

None. Documents 14, 15, 18, and 20 should call this service once it exists. They still function for relative paths without it.
