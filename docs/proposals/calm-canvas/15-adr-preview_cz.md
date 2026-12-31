# Seznam ADR a náhled

## Problém / motivace

Architektura může vypsat ADR v `adrs`. CalmStudio ten seznam ukáže, když nic není vybrané, umí přidat Hub ADR nebo lokální Markdown soubor a ADR zobrazí v náhledu. Náhled vykreslí tabulky Markdownu. CALM Canvas pole `adrs` při zápisu jiných úprav nechá a nikdy ho neukáže. Hub client umí ADR vypsat a stáhnout a plátno ho nikdy nevolá. VS Code už má editor Markdownu. Lokální soubor ADR se má otevřít tam.

## Současné chování

### CalmStudio

Commity `2bd93446b` (náhled, dialogy zůstanou otevřené, přidání lokální i Hub) a `e61b853fc` (tabulky). Backlog V16.

| Položka | Umístění |
| --- | --- |
| Seznam, přidání, úprava, odebrání, změna pořadí | `calm-studio/apps/studio/src/lib/adr/DocumentAdrList.svelte`, `adr/adrs.ts` |
| Ukázané, když nic není vybrané | `properties/PropertiesPanel.svelte` |
| Lokální hodnota je cesta relativní k souboru architektury | `adrRelativeToFile` |
| Hodnota Hub je `{hub}/calm/namespaces/{ns}/adrs/{id}` bez revision | `addHubAdr` |
| Duplicity se odmítnou | `addAdr` |
| Záložka jen pro čtení umí zobrazit a neumí upravit | `DocumentAdrList.svelte` |
| Lokální `.md` vykreslené jako bezpečná podmnožina Markdownu, včetně GFM tabulek | `adr/safeMarkdown.ts` (`renderSafeMarkdown`, `renderTable`) |
| `http(s)` ADR stažené a ukázané jako pole Hub | `AdrPreview.svelte`, `parseHubAdr`, `previewFromHub` |
| Výběr z Hubu | `adr/HubAdrDialog.svelte`, `hub/hubClient.ts` (`listHubAdrs`, `fetchHubAdr`) |
| Přesun souboru přepíše relativní `adrs` | přesun v exploreru (vynechané; viz [index](README_cz.md)) |

Bezpečný renderer nejdřív escapuje HTML, pak zpracuje nadpisy, seznamy, tučné, kurzívu, odkazy `https`, fenced code a tabulky (hlavička, oddělovač, zarovnání, `\|` jako literální svislítko). Surové HTML se nespouští.

Dialogy v této funkci se zavřou na Cancel, Close nebo Escape. Klik na pozadí je nezavře (`2bd93446b`).

### CALM Canvas

`flowToCalm` rozprostře poslední parsovanou architekturu, takže `adrs` přežije nesouvisející úpravu (`calm-editor-transformer.test.ts`). Panel ADR není. `AdrEntry` v `src/extension/types/messages.ts` se nepoužívá. `HubClient.getAdrs`, `getAdr` a `getAdrRevisions` (`src/extension/services/hub-client.ts`) se volají jen z testů. Webview Hub přímo nevolá.

## Navrhované chování

Když není vybraný žádný uzel ani hrana, panel vlastností vypíše `adrs` otevřené architektury.

Uživatel může:

- zobrazit položku
- přidat Hub ADR ze seznamu namespace
- přidat lokální Markdown soubor jako cestu relativní k souboru architektury
- upravit řetězec (prázdný řetězec se odmítne)
- odebrat položku
- změnit pořadí položek

Duplicitní řetězec se odmítne.

**View** lokálního souboru `.md` nebo `.markdown` otevře ten soubor v editoru Markdownu VS Code. Host přeloží relativní cestu a zavolá `vscode.openWith` s Markdown Editorem, který **View: Reopen Editor With...** pro `.md` vypíše. Když ten editor není k dispozici, otevře soubor přes `vscode.markdown.preview.editor` (náhled Markdownu ve stejné záložce). `markdown.showPreviewToSide` nevolat. Lokální soubor nevykreslovat v overlay ani modalu na plátně. Stejná cesta znovu aktivuje záložku, která už je otevřená. Canvas tu záložku Markdownu nezamyká: úpravy, náhled, uložení a undo souboru `.md` vlastní VS Code.

**View** URL z Hubu zůstane na plátně (overlay nebo modal). Extension host ADR stáhne a ukáže označená pole (status, context, drivers, options, outcome, links). Text options a context z Hubu projde rendererem Markdownu. Jakákoli jiná hodnota se v tom náhledu na plátně ukáže jako prostý text.

Při drillu jen pro čtení View funguje a Add, Edit, Remove a Reorder ne.

Dialog Hubu a dialog lokálního souboru se zavřou jen na OK, Cancel nebo Escape.

Tento návrh `adrs` nepřepisuje, když uživatel přejmenuje soubor v exploreru VS Code. Ten přepis patřil ke stromu souborů Studia.

## Plán implementace

1. Funkce `src/webview/features/adr-preview/feature.ts` s povrchem `properties` (viditelný, když `selectedNode` a `selectedEdge` jsou null) a povrchem `modal` pro náhled Hubu a výběry. Lokální Markdown ten modal nepoužije.
2. Číst a zapisovat pole `adrs` přes `runtime.changeDocument`, aby formátování mimo pole zůstalo, přes `editedDocument`. Jeden krok undo na přidání, odebrání, změnu pořadí nebo úpravu. Odmítnout hodnotu, která už v poli je.
3. Přidat zprávy v `src/extension/types/messages.ts`:
   - `openAdr` `{ ref: string }` → host otevře lokální Markdown soubor, nebo odpoví, že ref je URL z Hubu nebo prostý text
   - `requestAdrPreview` `{ ref: string }` → `adrPreviewResult` `{ ref, kind: 'hub' \| 'text', body }` pro Hub a ostatní hodnoty
   - `requestHubAdrNamespaces` a `requestHubAdrs` `{ namespace }` → seznamy
   - `pickAdrFile` → host ukáže dialog otevření, vrátí relativní cestu nebo cancel
4. Zpracovat je v `canvas-panel.ts`. Lokální cesta `.md` nebo `.markdown` se přeloží z adresáře souboru architektury, musí zůstat uvnitř workspace a otevře se v editoru Markdownu VS Code. Ten soubor nečíst do webview. Volání Hubu použijí `HubClient.getAdrs` a `getAdr`. Webview k tomu `fetch` nepoužije.
5. Převést `renderSafeMarkdown` do `src/webview/features/adr-preview/safe-markdown.ts` jen pro text options a context z Hubu. Vykreslit do React elementů, nebo do escapovaného HTML přiřazeného přes sanitizer, který povolí jen tagy, které funkce emituje (`p`, `h1`–`h3`, `ul`, `ol`, `li`, `strong`, `em`, `a`, `code`, `pre`, `table`, `thead`, `tbody`, `tr`, `th`, `td`). Zdrojový Markdown nepředávat do `dangerouslySetInnerHTML`. Odkazy jsou jen `https` a otevírají se přes `window.open` jen když to produkt už dovoluje; jinak je nechat jako text. Dát přednost React uzlům, aby neexistoval HTML sink.
6. Relativní cesta: `path.relative` z adresáře souboru architektury, POSIX oddělovače v JSON. Cesta, která unikne z workspace, se odmítne.
7. Když je Hub odpojený, tlačítko Hub vysvětlí, že je potřeba **CALM: Connect to Hub**. URL si nevymyslí.

### Okrajové případy

- `adrs` chybí: brát to jako `[]`. Uložení prvního přidání pole vytvoří.
- `adrs` není pole: ukázat pretty text a Add nenabízet. Hodnotu neničit.
- Lokální Markdown soubor, který zmizí: View ukáže varování a editor neotevře.
- Lokální soubor, který není `.md` ani `.markdown`: View ukáže cestu jako prostý text v náhledu na plátně. Editor Markdownu neotevře.
- Tabulka z Hubu s nestejným počtem sloupců pořád vykreslí buňky, které existují, stejně jako `renderTable`.
- Náhled Hubu se počítá jako stav pohledu. Nevytváří druhý undo stack dokumentu. Zavření vrátí k architektuře.
- Otevření lokálního Markdown souboru okno nerozdělí. Záložka canvasu zůstane. Dokument 24 pořád přepíná Canvas a JSON v záložce architektury.

## Akceptační kritéria a testy

- Když nic není vybrané, panel vypíše každý řetězec `adrs`. Výběr uzlu seznam schová a ukáže vlastnosti uzlu.
- Add, remove, edit a reorder projdou round-trip a nesouvisející přesun uzlu `adrs` nezmění (stávající test transformeru zůstane zelený).
- Druhé přidání stejného řetězce soubor nezmění.
- View `docs/adr-001.md` otevře ten soubor v editoru Markdownu VS Code. Plátno pro něj neukáže overlay Markdownu. Druhé View stejné cesty aktivuje otevřenou záložku.
- View nezavolá `markdown.showPreviewToSide`.
- Option Hub ADR s tabulkou Markdownu se v náhledu na plátně vykreslí jako tabulka. Surové `<script>` v tom textu z Hubu se ukáže jako text.
- Přidání z Hubu uloží URL, kterou `HubClient` už sestavuje, bez query revision.
- Drill jen pro čtení umí otevřít View a neumí přidat.
- Klik na pozadí nechá dialog Hubu otevřený. Escape ho zavře.
- Testy v `safe-markdown.test.ts` (nadpisy, seznamy, tabulka, escapované HTML, `\|`) pro text z Hubu, test hostu, že View lokálního `.md` otevře editor Markdownu, a test úpravy dokumentu pro pole.

## Závislosti

Připojení k Hubu už existuje. Dokument 17 není potřeba pro relativní soubor ani URL z Hubu. Kanonická URL, která není URL ADR z Hubu, zůstane prostý text, dokud ji dokument 17 nepřeloží; náhled pak může host požádat o mapování. To volání je volitelné a mělo by být follow-up uvnitř dokumentu 17, ne blocker pro seznam.
