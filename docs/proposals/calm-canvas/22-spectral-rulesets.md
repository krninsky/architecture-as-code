# Spectral rulesets

## Problem / motivation

CalmStudio runs Spectral rulesets named by the project, in addition to CALM schema validation, so a team can enforce local architecture rules. CALM Canvas already publishes schema errors, semantic errors, and control-requirement warnings to the Problems panel. It does not run a Spectral ruleset, so those team rules appear only in Studio or in the CLI.

## Current behavior

### CalmStudio

Backlog V4. `calm-studio/apps/studio/src/lib/project/spectralBridge.ts`.

- The ruleset list comes from the project file. That file is not ported.
- JSON rulesets run directly. YAML rulesets parse when the `yaml` package is available.
- A missing ruleset is a warning and does not block other validation.
- Built-in Spectral function names (`truthy`, `enumeration`, and the rest) are resolved from `@stoplight/spectral-functions`, because programmatic Spectral does not do the CLI's name lookup.
- Core CALM validation always runs as well.

### CALM Canvas

`src/core/validation.ts` and `src/extension/services/validation-diagnostics.ts` publish diagnostics with a JSON pointer path. `calm.schemas.additionalFolders` adds schemas. There is no Spectral dependency in the extension host.

## Proposed behavior

Setting `calm.validation.rulesets` is a list of workspace-relative paths to Spectral ruleset files (JSON or YAML).

On each validation of the open document, the host runs those rulesets after the existing schema and semantic checks. Spectral severity maps as in Studio: 0 or `error` is an error, 1 or `warn` is a warning, anything else is information. Each result becomes a VS Code diagnostic. The `path` from Spectral is converted to a JSON pointer so the Problems panel can underline the token, which is what `validation-diagnostics.ts` already requires.

A missing file, a broken ruleset, or an unknown function name is one warning diagnostic on the document. The other rulesets still run. Schema validation always runs.

The webview does not run Spectral. It already shows badges from `canvasProblems`. The new diagnostics use that same message.

No ruleset means no extra work. The default is an empty list.

## Implementation plan

1. Add the setting in `package.json`.
2. Add `src/extension/services/spectral-rules.ts` that ports `spectralBridge.ts`: parse JSON, parse YAML with the `yaml` package, hydrate `function` strings from `@stoplight/spectral-functions`, run Spectral, map severities. Keep the dependency in the extension host. Do not import Spectral from the webview bundle.
3. Call it from `validation-diagnostics.ts` and merge the issues into the diagnostic collection and into `canvasProblems`. Give each issue a pointer. If Spectral's path is an array of property names, join it as a JSON pointer.
4. Watch the ruleset files the same way packs are watched, and revalidate the open document when one changes.
5. Do not fetch ruleset `$ref`s from the network. A local `$ref` may resolve inside the workspace. A remote `$ref` is a warning on that ruleset.

### Edge cases

- The document is not CALM. The extension already skips full validation; skip Spectral too.
- A ruleset that returns a path the document does not contain still publishes the diagnostic on the file with no underline.
- Two rulesets report the same pointer. Keep both diagnostics.
- Read-only drill validates the text that is shown, the same way schema validation does today.

## Acceptance criteria and tests

- A ruleset that requires `description` on every node reports a warning or an error, matching the ruleset severity, for a node that has none.
- A missing file adds one warning and schema errors still appear.
- An unknown function name adds one warning and does not throw out of the diagnostics publisher.
- The webview bundle does not contain `@stoplight/spectral-core`.
- Tests in `spectral-rules.test.ts` with inline ruleset JSON and a small architecture. Mock the Spectral run if the package is heavy, and keep one test that executes a real `truthy` rule.

## Dependencies

None. Document 17 should be used if a ruleset `$ref` is a canonical URL that the map can resolve to a local file. Remote refs stay warnings either way.
