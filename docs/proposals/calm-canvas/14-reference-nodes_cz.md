# Referenční uzly

## Problém / motivace

Uzel CALM může ukazovat na jinou architekturu přes `details.detailed-architecture`. CalmStudio na tom uzlu ukáže značku brýlí, na dvojklik otevře druhý soubor, zaostří odkazovaný uzel a odmítne úpravy vlastností na stubu. CALM Canvas už na dvojklik drilluje do `detailed-architecture`. Stub pořád vypadá jako obyčejný uzel, cílový pohled uzel nezaostří a uživatel může v rodičovském souboru upravit název a metadata stubu.

## Současné chování

### CalmStudio

Backlog V2 a V3.

| Položka | Umístění |
| --- | --- |
| Uzel je reference, když je nastavené `isReference` nebo `details.detailed-architecture` je neprázdný řetězec | `calm-studio/apps/studio/src/lib/metadata/referenceNode.ts` (`isReferenceNode`) |
| Ikona brýlí; dvojklik otevře diagram | `canvas/nodes/ReferenceGlasses.svelte`, `ReferenceGlassesSlot.svelte` |
| Po otevření se zaostří odkazovaný uzel | `+page.svelte` `handleNavigateReference` |
| Vlastnosti jsou jen pro čtení, s odkazem na zdroj | `properties/NodeProperties.svelte` |
| Insert sleduje řetěz k souboru, který uzel definuje (až 32 skoků) | `explorer/definingHref.ts` (`hubNodeInsertHref`) |

V12: vložení uzlu, který je sám reference, uloží původní definující `detailed-architecture`, ne soubor, který na něj jen odkazoval.

### CALM Canvas

`handleNodeDoubleClick` v `App.tsx` pošle `drillInto`, když je nastavené `detailed-architecture`, když je nastavené `metadata['source-standard-node']`, nebo když `calmType` obsahuje `:`. `CanvasPanel.handleDrillInto` přeloží cestu z adresáře dokumentu, z workspace a z `calm.externalAssetsPath`. Read-only je omezené na `standard-node:` a cesty pod `standard-nodes/`. Obyčejná architektura nahradí `currentDocument`. Drill smaže undo. Breadcrumb umí drill nahoru. Nic nezaostří id uzlu uvnitř cíle a nic neblokuje úpravy stubu v rodiči.

## Navrhované chování

Uzel s neprázdným `details.detailed-architecture` ukáže na plátně ikonu brýlí. Dvojklik pořád drilluje. **Go to Definition** (`F12`) a **Peek Definition** (`Alt+F12`) otevřou totéž, aby se stub choval jako symbol. Po načtení cílového dokumentu plátno vybere uzel, jehož `unique-id` se rovná `unique-id` stubu, a zavolá na něj `fitView`. Když to id chybí, drill se pořád otevře a pohled zůstane na výchozím fit.

Drill otevře cílový soubor jako vlastní editor. Nenahradí rodičovský dokument ve stejném panelu a nesmaže undo rodiče. Dokud není hotový [24-canvas-json-editor-toggle_cz.md](24-canvas-json-editor-toggle_cz.md), cíl otevřít přes `vscode.open` a pak canvas. Po dokumentu 24 ho otevřít přes `vscode.openWith` a `calm.canvas`. Záložka rodiče zůstane. Drill-up aktivuje záložku rodiče.

V rodičovském dokumentu jsou vlastnosti stubu jen pro čtení: název, popis, metadata, interfaces, controls a vzhled. Panel řekne, že uzel je definovaný v detailed architecture, a nabídne **Open**. **Open** drilluje stejně jako ikona. Uživatel pořád může stub přesunout; pozice je lokální layout (`_layout`) a zůstává editovatelná. Smazání stubu zůstává povolené.

Cílový dokument je editovatelný, když je to soubor workspace, stejně jako dnes. Je jen pro čtení, když je to standardní uzel, stejně jako dnes, nebo dokument z Hubu ([19-hub-architecture-references_cz.md](19-hub-architecture-references_cz.md)).

Když jiný návrh vloží referenci (dokumenty 18, 19 a 23), uložené `detailed-architecture` je definující soubor: sledovat `detailed-architecture` až 32 skoků a zastavit se na prvním uzlu, který ho nemá. Tento dokument ten helper implementuje, aby ho pozdější návrhy volaly.

## Plán implementace

1. Přidat `isReferenceNode` vedle výstupu parseru. Nastavit `data.isReference` v `calm-parser.ts` z `details['detailed-architecture']`.
2. Nakreslit ovládací prvek brýlí v rendereru uzlu pod `src/webview/canvas/nodes/`. Aktivace spustí stejnou funkci jako dvojklik. Zastavit klik, aby zároveň nezačal drag.
3. Rozšířit zprávu `drillResult` v `src/extension/types/messages.ts` o volitelné `focusNodeId`. `handleNodeDoubleClick` pošle calm id stubu. Zaregistrovat `DefinitionProvider` pro soubory CALM, aby `F12` a Peek Definition přeložily `detailed-architecture` uzlu nebo vztahu pod kurzorem, nebo výběru na canvasu. `App.tsx` při `drillResult` ten uzel vybere a po načtení cílového editoru přizpůsobí pohled. Když id chybí, výběr přeskočit. Cíl otevřít jako vlastní dokument. Nevolat cestu, která nahradí `currentDocument` a smaže undo.
4. Sloupec vlastností v `App.tsx` kontroluje `isReference` a předá `readOnly` polím uzlu, povrchu vzhledu a editoru metadat. `onNodeUpdate` se u těch polí hned vrátí. Aktualizace pozice z tažení pořád běží.
5. Přidat `definingHref(node, load)` v `src/webview/transforms/reference-node.ts` pro pravidlo 32 skoků. Čtení souborů dělá host. Zpráva `resolveReference` / `referenceResolved` nese řetěz, protože webview workspace číst nemůže. Dokumenty 18, 19 a 23 tuto zprávu volají dřív, než zapíšou stub. Tento dokument přidá zprávu a helper; UI insertu nepřidává.
6. Relativní cesty nechají dnešní překlad v `handleDrillInto`. Kanonické URL počkají na [17-url-mapping_cz.md](17-url-mapping_cz.md). Dokud to nepřijde, `https` href, který není soubor workspace, selže na stávajícím logu „no safe resolution“ a uživatel uvidí současné selhání drillu.

### Okrajové případy

- Uzel s lokální definicí i `detailed-architecture` se pro editaci pořád bere jako reference. Studio používá jen href. To napodobit.
- Cyklus v `detailed-architecture` se zastaví na 32 skocích a použije poslední href.
- Drill nechá undo rodiče. Title tlačítka **Open** nevaruje, že se undo smaže.
- Ikona brýlí je skrytá, když je `detailed-architecture` prázdné nebo to není řetězec.

## Akceptační kritéria a testy

- Uzel s `details.detailed-architecture` ikonu ukáže. Uzel bez něj ne.
- Dvojklik pošle `drillInto` s `focusNodeId`. Po `drillResult` je ten uzel vybraný.
- `F12` na referenčním stubu otevře definující soubor. Záložka rodiče zůstane otevřená a její undo se nezmění.
- Úprava názvu na stubu nezavolá `onNodeUpdate`. Jeho tažení pořád aktualizuje `_layout`.
- `definingHref` na řetězu tří souborů vrátí první soubor, jehož uzel nemá `detailed-architecture`.
- Cyklus se nezacyklí donekonečna.
- Testy v `reference-node.test.ts`, test definition provideru a render test vlastností pro stav jen pro čtení.

## Závislosti

Žádné, aby se ukázala ikona a zablokovaly úpravy stubu. Dokument 17 umožní přeložit `https` href přes `url-mapping.json`. Dokument 24 otevře cíl jako záložku custom editoru. Dokumenty 18, 19 a 23 musí volat `resolveReference`, když vkládají uzel.
