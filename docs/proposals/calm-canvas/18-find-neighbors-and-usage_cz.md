# Hledání sousedů a hledání použití

## Problém / motivace

CalmStudio umí v projektu hledat uzly napojené na výběr a zvolené vložit jako reference, a umí vypsat každý další soubor, který výběr zmiňuje. CALM Canvas hledá jen ve stromu modelu otevřeného dokumentu. Uživatel, který chce souseda z jiného souboru architektury, musí ten soubor otevřít a uzel zkopírovat ručně.

## Současné chování

### CalmStudio

Backlog V5 a V6. Commity `6f867869b` a pozdější kořeny projektu ve V10–V12 (`c812a21a5`).

| Položka | Umístění |
| --- | --- |
| Scan JSON projektu na uzly napojené na fokus | `calm-studio/apps/studio/src/lib/neighbors/findNeighbors.ts` (`scanProjectNeighbors`, `collectNeighborsFromArchitecture`) |
| Filtr podle typu uzlu a typu vztahu | `filterNeighborHits` |
| Vložit výběr jako reference a nechat `unique-id` vztahu | `neighbors/addNeighbors.ts` (`addNeighborsToCanvas`) |
| Dialog s měnitelnou velikostí | `FindNeighborsDialog.svelte` |
| Volitelné kořeny `neighbors.searchRoots`; prázdné znamená celý projekt | `projectStore` |
| Seznam použití dalších souborů, které odkazují na uzel nebo vztah | `usage/findUsage.ts` (`collectUsageHits`, `scanProjectUsage`), `FindUsageDialog.svelte` |
| Open skočí na ten diagram | akce dialogu |

Insert sleduje definující soubor, když je hit sám reference (V12, `definingHref.ts`). Viz [14-reference-nodes_cz.md](14-reference-nodes_cz.md).

### CALM Canvas

`ModelPane.tsx` filtruje otevřený dokument. Scan workspace ani příkaz usage nejsou. Host umí číst soubory workspace (`WorkspaceAssetService` už prochází kořeny). Webview disk sám skenovat nesmí. VS Code už má Find All References (`Shift+F12`) a Peek References (`Alt+F12`). Canvas reference provider neregistruje.

## Navrhované chování

Dva příkazy na výběru:

**Find neighbors.** Host přečte CALM JSON pod workspace (a `calm.externalAssetsPath`), jejichž názvy sedí na `calm.files.globs`. Vrátí uzly v jiných souborech, které sdílejí vztah s id zaostřeného uzlu. Host ukáže Quick Pick s `canSelectMany`. Každá položka je soubor, název uzlu, typ uzlu a vztah. Uživatel může psát a filtrovat. Potvrzení vloží každý zvolený uzel do otevřeného dokumentu jako referenci: stejné `unique-id`, `name`, `node-type` a `details.detailed-architecture` nastavené na definující soubor (relativní cesta, nebo kanonická URL, když [17-url-mapping_cz.md](17-url-mapping_cz.md) ten soubor mapuje). Vztah se vloží s původním `unique-id`, když je to id volné; jinak se insert přeskočí a zpráva řekne, že id už v tomto souboru je. Escape zruší. Modal na plátně není.

**Find usage.** Zaregistrovat `ReferenceProvider` pro soubory CALM. **Find All References** (`Shift+F12`) a **Peek References** (`Alt+F12`) vypíšou další soubory CALM, které obsahují vybrané id uzlu nebo id vztahu, v pohledu References nebo v peek widgetu. Otevření výsledku použije `vscode.open` na tom souboru. Po [24-canvas-json-editor-toggle_cz.md](24-canvas-json-editor-toggle_cz.md) se soubor otevře jako editor canvasu, když je to výchozí. Uzel nevkládá. Dialog usage na plátně není.

Kořeny hledání: nastavení `calm.search.roots`, pole složek relativních k workspace. Prázdné znamená celý workspace. `.calmrj` není.

Scan přeskočí `node_modules`, `dist` a vlastní cestu otevřeného souboru u sousedů (otevřený soubor už je na plátně). Usage otevřený soubor zahrne jen jako počet a seznam ukáže ostatní soubory.

## Plán implementace

1. Přidat zprávy `requestNeighborScan` `{ focusId }`, `neighborScanResult` `{ hits }`. Hit souseda definovat jako `{ file, nodeId, name, nodeType, relationshipId, relationshipType, definingPath }`. Usage zprávu webview nepotřebuje: `ReferenceProvider` běží v hostu.
2. Scan implementovat v `src/extension/services/workspace-scan.ts`. Každý soubor parsovat stejnou detekcí CALM jako `calm-document.ts`. Při selhání parse soubor přeskočit a pokračovat. `detailed-architecture` sledovat helperem reference z dokumentu 14, až 32 skoků, s dokumentem 17, když je href URL. Scan omezit (například několik tisíc souborů) a nahlásit, když se limit dosáhne.
3. Příkaz **Find neighbors** spustí scan a ukáže `window.showQuickPick` s `canSelectMany`. Insert zůstane zápis canvasu po výběru.
4. Zaregistrovat `languages.registerReferenceProvider` pro selector dokumentů CALM. Id pod kurzorem JSON přeložit přes `elementAt`, nebo výběr canvasu, když je aktivní custom editor. Vrátit `Location` pro každý hit, s `locateElement` pro rozsah.
5. Insert sestaví další architekturu ve webview a zavolá `changeDocument`. Nové referenční uzly použijí `definingPath`. Celá metadata cizího uzlu nekopírovat. Zkopírovat `name`, `description`, `node-type`, `unique-id` a `details`. Insert vztahu použije uložený objekt vztahu, přecílený na lokální id, a nezahodí nic, co validace schématu vyžaduje.
6. `acceptEdit` musí insert přijmout. Selhání schématu nechá dokument beze změny.
7. Žádný zápis do ostatních souborů.

### Okrajové případy

- Id fokusu se v jiném souboru vyskytuje jako jiný uzel. Hit ho pořád vypíše; rozhodne uživatel. Insert použije uzel z druhého souboru jen když vztah to id opravdu cituje.
- Kolize `unique-id` vztahu ten řádek přeskočí a ostatní vloží.
- Binární nebo obrovské soubory se přeskočí, když neprojdou textovou kontrolou CALM.
- Drill jen pro čtení Insert vypne a Find All References pořád povolí.
- Quick Pick zůstane otevřený, dokud uživatel nepotvrdí nebo nestiskne Escape.

## Akceptační kritéria a testy

- Fixture workspace se dvěma architekturami, které sdílejí id vztahu, vrátí jeden hit souseda v Quick Pick.
- Insert zapíše referenční uzel a vztah a bajty druhého souboru se nezmění.
- Hit, který je reference, uloží definující cestu, ne mezilehlý soubor (řetěz dvou).
- Find All References vypíše druhý soubor a ne `node_modules`. Plátno dialog usage neotevře.
- Cancel nic nezapíše.
- Testy s mapou souborů v paměti v `workspace-scan.test.ts`, test reference provideru a test insertu v transformaci webview.

## Závislosti

Dokument 14 kvůli pravidlu defining-href a tvaru referenčního uzlu. Dokument 17, když je skok kanonická URL; relativní cesty fungují dřív. Pravidla id z dokumentu 04 platí pro každé nové id, které tento insert musí vyrobit; existující id vztahů se nechají. Dokument 24 způsobí, že otevření hitu usage skončí na editoru canvasu toho souboru.
