# Vložení uzlu z workspace jako reference

## Problém / motivace

Uzel, který žije v jiném souboru architektury ve workspace, má být na aktuálním diagramu jako stub, ne jako druhá kopie definice. CalmStudio to dělá přetažením uzlu ze stromu Files na plátno. CALM Canvas umí existující stub s `detailed-architecture` otevřít dvojklikem. Stub z jiného souboru ve workspace založit neumí. Uživatel musí JSON zapsat ručně.

Dokument 18 vkládá jen sousedy výběru. Dokument 19 vkládá jen uzly z Hubu. Ani jeden nevypíše libovolný uzel z lokálního souboru architektury.

## Současné chování

### CalmStudio

Backlog V1. Strom Files vypíše soubory CALM a pod každým souborem jeho uzly. Tažení se odmítne u souboru, který je právě otevřený (`canDragNode`).

| Položka | Umístění |
| --- | --- |
| Payload tažení uzlu | `calm-studio/apps/studio/src/lib/explorer/FileExplorerPanel.svelte` (`CALM_NODE_REF_MIME`) |
| Drop vloží referenční stub | `handleNodeRefDrop` v `calm-studio/apps/studio/src/lib/canvas/CalmCanvas.svelte` |
| Stub si nechá zdrojové `unique-id`, `name`, `node-type` a `description` | stejný handler |
| `details.detailed-architecture` je definující soubor, jako cesta relativní k aktuálnímu souboru | `resolveDefiningHrefFromProject` (V12, R82) |
| Stejné `unique-id` už na plátně: drop nic neudělá | `handleNodeRefDrop` |

### CALM Canvas

Paleta vypisuje uzly z packu, kontejnery a standardní uzly. Hledání v modelu v `ModelPane.tsx` pokrývá jen otevřený dokument. Drop standardního uzlu zapíše lokální uzel s `metadata.source-standard-node`, ne s `details.detailed-architecture`. Dvojklik drilluje do existujícího `detailed-architecture`. Panel vlastností upravuje název, popis, membership, interfaces, kontejner a metadata. Pole pro `details` nemá. Parser už `details` na uzel zkopíruje a `calm-editor-transformer.ts` `data.details` zapíše zpět. README této složky strom souborů Studia vynechává, protože VS Code už explorer má. Explorer umí přetáhnout soubor. Uzel přetáhnout neumí.

## Navrhované chování

Tree View **CALM Workspace** v postranním panelu vypíše soubory architektury CALM ve workspace. Rozbalení souboru vypíše jeho uzly (`name`, `node-type`). Otevřený soubor se vynechá. Soubory pod `standard-nodes/` zůstanou v sekci Standards v paletě a tady se nevypíšou. Explorer zůstane stromem souborů. Tento pohled vypíše uzly, aby šly přetáhnout. Paleta canvasu druhý strom souborů nedostane.

Filtr pohledu použije filtr Tree View.

Příkaz **Insert on Canvas** v kontextovém menu uzlu vloží referenční stub. Tažení z Tree View VS Code 1.151.1 do webview canvasu nedoručí, ani se Shiftem:

- `unique-id`, `name`, `node-type` a `description` pocházejí ze zdrojového uzlu
- `details.detailed-architecture` je relativní cesta POSIX z aktuálního souboru k definujícímu souboru
- když je zdrojový uzel sám reference, sledovat `detailed-architecture` až 32 skoků a uložit definující cestu ([14-reference-nodes_cz.md](14-reference-nodes_cz.md))
- metadata, interfaces a controls zdrojového uzlu se nekopírují
- vztahy se nekopírují (to je [18-find-neighbors-and-usage_cz.md](18-find-neighbors-and-usage_cz.md))

Když už je to `unique-id` v otevřeném dokumentu, drop odmítnout a říct, že id už v souboru je. Lokální uzel nepřepisovat.

Druhý soubor se nezapisuje. Drill jen pro čtení tažení ignoruje. Drop na kontejner použije stávající plán dropu, takže stub se může stát členem toho kontejneru.

Akce refresh v titulku pohledu znovu načte seznam souborů. Časovač není.

## Plán implementace

1. Tree Data Provider vypíše soubory, které sedí na `calm.files.globs` (a `calm.externalAssetsPath`), soubor naparsuje stejnou detekcí CALM jako `calm-document.ts` a pro seznam vrátí `{ path, name }`. Rozbalení vypíše uzly toho souboru: `{ uniqueId, name, nodeType, description }`. Přeskočit `node_modules`, `dist`, otevřený soubor, `standard-nodes/` a soubory, které neprojdou textovou kontrolou CALM. Scan omezit a nahlásit, když se limit dosáhne. Webview disk nečte. Požadavky na seznam zprávu palety nepotřebují.
2. Zaregistrovat `TreeDataProvider` a pohled `calm.workspaceArchitectures` v `contributes.views`. Stav rozbalení je stav pohledu. Povrch palety pro tento strom nepřidávat.
3. Tažení použije `TreeDragAndDropController` s typem `application/calm-workspace-node` a payloadem `{ path, uniqueId, name, nodeType, description }`. `onDrop` na canvasu ten typ zabere před jádrovým dropem uzlu.
4. Před zápisem zavolat `resolveReference` z dokumentu 14. Stub zapsat s vrácenou definující cestou, převedenou na relativní k aktuálnímu souboru s oddělovači POSIX. Když resolve selže, uložit cestu souboru, ze kterého uživatel táhl.
5. Pozice pochází z `screenToFlowPosition`. `details` dát na data uzlu, aby je transformer zapsal. Zápis jde přes `changeDocument`, aby platila schema guard a jeden krok undo. `acceptEdit` musí stub přijmout. Selhání schématu nechá dokument beze změny.
6. Dokud dokument 14 není hotový, stub je pořád obyčejný uzel, který dvojklik už drilluje. Dokument 14 ho pak označí a jeho vlastnosti dá jen pro čtení.

### Okrajové případy

- Zdrojový uzel nemá `unique-id`. V seznamu ho přeskočit.
- Relativní skok opustí workspace, další soubor chybí, `unique-id` tam chybí, nebo se řetěz zacyklí. Uložit cestu souboru, ze kterého uživatel táhl (R82).
- Skok `https` se uloží jako ta URL a dál se nesleduje. Drill té URL počká na [17-url-mapping_cz.md](17-url-mapping_cz.md). Do té doby uživatel uvidí současné selhání drillu.
- Dva soubory ve workspace definují stejné `unique-id`. Každý řádek je samostatné tažení. Druhý drop se odmítne, pokud už je první stub na plátně.
- Drill jen pro čtení tažení schová, nebo drop ignoruje.

## Akceptační kritéria a testy

- Rozbalení architektury ve workspace v pohledu postranního panelu vypíše její uzly. Otevřený soubor chybí. Paleta canvasu ty soubory nevypíše.
- Drop `payments-api` z `payments.architecture.json` zapíše stub s tím `unique-id` a `details.detailed-architecture` nastaveným na relativní cestu. Bajty zdrojového souboru se nezmění.
- Drop uzlu, který je sám reference, uloží definující cestu, ne mezilehlý soubor (řetěz dvou).
- Drop `unique-id`, které už na plátně je, nic nezapíše.
- Dvojklik na nový stub otevře definující soubor (dnešní drill).
- Zrušení tažení nic nezapíše.
- Testy výpisu hostu, zápisu definující cesty, kolize id a transformace dropu s mapou souborů v paměti.

## Závislosti

Dokument 14 kvůli pravidlu defining-href a, až bude hotový, označení referenčního uzlu. Dokument 17, když je skok kanonická URL; relativní cesty fungují dřív. Dokument 18 tento tvar stubu znovu použije, až bude vkládat souseda. Dokument 19 je protějšek pro Hub a zůstává oddělený.
