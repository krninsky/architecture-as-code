# Návrhy CALM Canvas — přenesení funkcí z forku CalmStudio

Tyto dokumenty navrhují, jak do CALM Canvas (`calm-plugins/vscode/`) dostat funkce editoru, které má fork CalmStudio. Každý soubor je jedna funkce. Popisují pozdější změnu kódu. Tato složka rozšíření nemění. Dokument 24 není port ze Studia: udělá z Canvas editor souboru a JSON přepne ve stejné záložce.

Dokumenty leží mimo kořen obsahu Docusaurus (`docs/docs/`). Web používá explicitní sidebar (`docs/sidebars.js`) a při rozbitém odkazu build spadne (`onBrokenLinks: throw`). Když návrhy zůstanou tady, publikovaná dokumentace i její build se nemění. Stejný vzor platí pro `docs/superpowers/`.

Zdroj chování forku:

- Požadavky: `calm-studio/docs/BBR.MD` (V1–V20). Vxx (mapování kořene namespace) je mimo rozsah tam i tady.
- Chování ověřené proti `calm-studio/apps/studio/src/lib/` na této větvi.
- Chování Canvas ověřené proti `calm-plugins/vscode/` (extension host, React webview, Zustand, typované zprávy).

Audit `calm-plugins/vscode/` na této větvi zjistil, že žádný z 24 návrhů není hotový celý. Návrhy, u kterých už Canvas něco uměl, to nechávají v sekci „CALM Canvas“. Audit opravil dokumenty 02, 06, 07, 19 a 21 tam, kde byl stávající kód podceněný.

Pozdější implementace se řídí `calm-plugins/vscode/AGENTS.md`: volitelné UI patří do `src/webview/features/<id>/feature.ts`, I/O hostu jde přes `src/extension/types/messages.ts` a `src/extension/webview/canvas-panel.ts` a zápis dokumentu jde přes `changeDocument`, aby platila schema guard a jeden krok undo. Dialog se zavře na OK, Cancel, Close nebo Escape. Klik na pozadí ho nezavře. To je pravidlo CalmStudio z `2bd93446b`. Kde VS Code už tu plochu má, návrh ji použije: custom editor, Problems, References, Tree View, Quick Pick a dialog otevření nebo uložení. Nová výchozí zkratka nesmí vzít kombinaci, kterou VS Code už používá.

## Doporučené pořadí

Nejdřív dokumenty o vztazích. Pozdější dokumenty jmenují ten, který potřebují.

| Pořadí | Dokument | Shrnutí |
| --- | --- | --- |
| 1 | [01-relationship-appearance_cz.md](01-relationship-appearance_cz.md) | Kreslit styl čáry, routing, barvy a umístění popisu z uložených metadat, pak z packu, bez zápisu výchozích hodnot packu. |
| 2 | [02-relationship-palette_cz.md](02-relationship-palette_cz.md) | Vybrat typ vztahu v paletě a při dalším tažení kreslit ten typ. |
| 3 | [03-custom-and-options-relationships_cz.md](03-custom-and-options-relationships_cz.md) | Kreslit typy vztahů z packu a rozhodnutí `options` a udržet vlastní typ přes uložení. |
| 4 | [04-relationship-identity-and-type-change_cz.md](04-relationship-identity-and-type-change_cz.md) | Dát novému vztahu stabilní slug id a při změně typu přepsat metadata vázaná na typ. |
| 5 | [05-relationship-hover_cz.md](05-relationship-hover_cz.md) | Zvýraznit čáru pod ukazatelem a oba její uzly. |
| 6 | [06-node-style-round-trip_cz.md](06-node-style-round-trip_cz.md) | Ukázat barvu uzlu, kterou CalmStudio uložil jako `building-block-style`. |
| 7 | [07-containment-alt-drop_cz.md](07-containment-alt-drop_cz.md) | Vnořit nebo vyjmout uzel Alt+tažením a otevřít skrytý containment vztah z kontejneru. Sundat vazbu `Ctrl+Shift+U` pro vyjmutí. |
| 8 | [08-schema-metadata-editor_cz.md](08-schema-metadata-editor_cz.md) | Upravovat enum, pole a vnořená metadata podle schématu. |
| 9 | [09-diagram-filter_cz.md](09-diagram-filter_cz.md) | Ztlumit uzly, které neodpovídají fokusu, hodnotě metadat nebo typu uzlu. |
| 10 | [10-multi-select-align_cz.md](10-multi-select-align_cz.md) | Zarovnat, rozmístit a sjednotit velikost vícenásobného výběru. |
| 11 | [11-radial-and-grid-layout_cz.md](11-radial-and-grid-layout_cz.md) | Přidat radiální layout a čtvercovou mřížku uvnitř kontejneru. |
| 12 | [12-container-aware-edge-routing_cz.md](12-container-aware-edge-routing_cz.md) | Vést čáru kolem uzlů a držet ji uvnitř kontejneru, který drží jeden konec. |
| 13 | [13-duplicate-node-with-relationships_cz.md](13-duplicate-node-with-relationships_cz.md) | Kopírovat uzel Ctrl+tažením nebo Cmd+tažením a volitelně zkopírovat jeho vztahy. |
| 14 | [14-reference-nodes_cz.md](14-reference-nodes_cz.md) | Označit referenční uzel, nechat jeho vlastnosti jen pro čtení, cíl otevřít přes F12 a nechat undo rodiče. |
| 15 | [15-adr-preview_cz.md](15-adr-preview_cz.md) | Vypsat ADR architektury. Lokální Markdown ADR otevřít v editoru Markdownu VS Code. Hub ADR ukázat na plátně. |
| 16 | [16-mermaid-export_cz.md](16-mermaid-export_cz.md) | Exportovat otevřenou architekturu jako Mermaid flowchart. Kopírování jde přes schránku; text ukázat v untitled editoru. |
| 17 | [17-url-mapping_cz.md](17-url-mapping_cz.md) | Přeložit kanonickou URL přes CLI `url-mapping.json` dřív, než se cokoli čte ze sítě. |
| 18 | [18-find-neighbors-and-usage_cz.md](18-find-neighbors-and-usage_cz.md) | Najít sousedy v Quick Pick a vložit zvolené reference. Použití hledat přes Find All References. |
| 19 | [19-hub-architecture-references_cz.md](19-hub-architecture-references_cz.md) | Procházet architektury Hubu v Tree View postranního panelu a přetáhnout uzel jako referenci. Otevřít architekturu z Hubu jen pro čtení. |
| 20 | [20-extract-node-to-diagram_cz.md](20-extract-node-to-diagram_cz.md) | Přesunout uzel a jeho obsah do nového souboru zvoleného dialogem uložení a nechat za ním referenci. |
| 21 | [21-workspace-templates-and-patterns_cz.md](21-workspace-templates-and-patterns_cz.md) | Načítat šablony architektury ze složek workspace. Nechat nativní patterny CALM z lokálního scanu a z Hubu. Upravovat pattern na plátně. |
| 22 | [22-spectral-rulesets_cz.md](22-spectral-rulesets_cz.md) | Spouštět Spectral rulesety z workspace v panelu Problems vedle validace schématu. |
| 23 | [23-workspace-node-reference_cz.md](23-workspace-node-reference_cz.md) | Přetáhnout uzel z Tree View architektur workspace v postranním panelu na plátno jako referenční stub. |
| 24 | [24-canvas-json-editor-toggle_cz.md](24-canvas-json-editor-toggle_cz.md) | Otevřít Canvas jako editor souboru a přepnout na JSON ve stejné záložce přes `Ctrl+Shift+V`, bez rozdělení okna. Při přepnutí nechat fokus na stejném uzlu nebo vztahu. Použít undo `TextDocument`. |

## Už je v CALM Canvas

Tato chování CalmStudio už v `calm-plugins/vscode/` jsou. Návrhy je nestaví znovu. Rozšiřují je tam, kde to pozdější dokument říká.

| Chování CalmStudio | Kde to Canvas už dělá |
| --- | --- |
| JSON extension packy (`*.extension.json`), včetně workspace, `calm.packs.folders` a `calm.packs.enabled` | `src/extension/services/pack-loader-service.ts`, `src/packs/json/parsePack.ts`, zpráva `packsLoaded` |
| Styl čáry (solid, dashed, dotted) a routing (curve, elbow, straight), uložené pod `metadata._style` | `src/webview/transforms/edge-metadata.ts`, `src/webview/panels/EdgeProperties.tsx`, `src/webview/canvas/edges/TooltipEdge.tsx` |
| Pole popisu vztahu zapnuté pro řetězcovou hodnotu | `EdgeProperties.tsx` (`7943dc975` opravilo chybu callbacku v CalmStudio; Canvas tu chybu nemá) |
| Směr, včetně otočení čáry | výběr směru v `EdgeProperties.tsx`; `changeType` v `src/webview/transforms/relationship-type.ts` |
| `composed-of` a `deployed-in` kreslené jako kontejnery; při zápisu se členové spojí do jednoho vztahu na kontejner a typ | `src/webview/transforms/calm-parser.ts`, `calm-editor-transformer.ts`, `containment-membership.ts` |
| Shift při tažení přepne typ containmentu | `App.tsx` `handleNodeDrag` |
| Uložené pozice v `metadata._layout` | `calm-editor-transformer.ts` `buildLayoutMap` |
| Barva pozadí a textu uzlu | `src/webview/features/appearance/` (zapisuje `metadata._style`, čte staré `standard-node-style`) |
| Minimap, pan, zoom, vícenásobný výběr se Shiftem | React Flow v `App.tsx` |
| Undo a redo pro otevřený dokument (50 kroků) | `src/webview/stores/canvas-document.ts` |
| Drill do `detailed-architecture` a standardní uzly jen pro čtení | `CanvasPanel.handleDrillInto` |
| Hledání v modelu | `src/webview/panels/ModelPane.tsx` |
| Připojení k Hubu pro standards, patterns a controls | `src/extension/services/hub-client.ts`, `hub-asset-service.ts` |
| Patterny z `patterns/**/*.pattern.json` a z Hubu | `src/webview/features/patterns/` |
| Import a export SVG a CALM bundle | `src/webview/features/import-export/` |
| Validace schématu, sémantiky a controlů v panelu Problems | `src/core/validation.ts`, `src/extension/services/validation-diagnostics.ts` |
| Otevřený soubor zůstává v synchronizaci s textovým editorem | `SyncCoordinator` v extension hostu |

`parsePack.ts` čte `relationships[]` a plátno ty záznamy při kreslení ignoruje. Dokumenty 01–04 ten parsovaný seznam používají.

## Záměrně vynechané

| Změna CalmStudio | Důvod |
| --- | --- |
| Strom souborů, záložky, splittery, změna šířky sloupců a 3s poll souborů (`FileExplorerPanel.svelte`, `tabManager.ts`, `ColumnGrid.svelte`) | VS Code už má explorer, záložky editoru a textový editor. Canvas upravuje aktivní dokument. |
| Přesun souboru nebo složky a přepis relativních cest (`folderMove.ts`) | Přesuny vlastní explorer. Port by duplikoval VS Code. |
| Projektový soubor `.calmrj`, overlay uživatelských výchozích hodnot, naming profile, demo gate (`projectStore.svelte.ts`, `demoUi.ts`) | Canvas nemá projektový soubor. `ui.demo` schovává toolbar Studia a dvě záložky šablon, které Canvas nemá. Viditelnost packů už řeší `calm.packs.enabled`. Kde je potřeba nastavení složky, návrh používá nastavení VS Code místo `.calmrj`. |
| Docker image a HTTPS brána Hubu pro Studio (`calm-studio/Dockerfile`, `calm-hub/deploy/nginx/local-https.conf` v `86c38cc6c`) | Nasazení Studio SPA. Canvas je rozšíření VS Code. |
| Přepínač Select/Pan a Space pro pan | Ve Studiu to V11 odstranilo. Canvas už panuje na pozadí a vybírá se Shiftem. |
| Přejmenování existujících id `xy-edge` nebo `rel-<timestamp>` při otevření | Studio V18 nechává uložená id beze změny. Dokument 04 přiděluje jen nová id. |
| Mapování kořene namespace Vxx | V `calm-studio/docs/BBR.MD` označené „do not implement“. Dokument 17 pokrývá implementované chování `url-mapping.json`. |
| Sledování Hubu nebo vzdálených souborů | Studio obnovuje Hub jen tlačítkem. Dokument 19 to pravidlo drží. |
| Potvrzovací dialog, když se uzel na plátně přesune | Studio se výslovně neptá. |
| Nahrazení editorů metadat po skupinách volným JSON editorem pro klíče mimo schéma | Studio V18 nechává editory skupin. Dokument 08 přidává dialog podle schématu vedle nich. |
| Import Mermaid a smazání `calm-studio/packages/calmscript` | Studio V14 nemá import Mermaid a balík calmscript nechává. |
| Filtr C4 breadcrumb a animovaný overlay toku | Přišlo to z upstream CalmStudio (`calm-suite`), ne z backlogu forku v `BBR.MD`. Canvas to pro tento port kopírovat nemusí. |
| Studio MCP server, GitHub Action, web component a Docusaurus plugin | Samostatné balíky. Vložení diagramu už je v `@finos/calm-docusaurus-plugin`. |
