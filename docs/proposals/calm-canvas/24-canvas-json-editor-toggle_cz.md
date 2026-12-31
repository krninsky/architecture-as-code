# Canvas a JSON v jedné záložce editoru

## Problém / motivace

Otevření souboru CALM má ukázat canvas jako editor toho souboru. Uživatel má přepnout na JSON stejného souboru ve stejné záložce, stejně jako VS Code Markdown přepíná zdroj a náhled (`Ctrl+Shift+V`). CALM Canvas dnes otevře webview vedle editoru JSON, rozdělí okno a zamkne skupinu canvasu. JSON a diagram sedí ve dvou skupinách editoru.

Tohle mění, jak Canvas sedí ve VS Code. Není to port z CalmStudio. Studio nechává editor JSON vedle diagramu.

## Současné chování

### VS Code Markdown

| Akce | Výsledek |
| --- | --- |
| Open Preview (`Ctrl+Shift+V`) | Stejná záložka ukáže vykreslený náhled, nebo znovu zdroj |
| Open Preview to the Side (`Ctrl+K V`) | Druhá skupina editoru vedle zdroje |
| Reopen Editor With | Text Editor, Markdown preview, nebo Markdown Editor |
| `workbench.editorAssociations` | Náhled může být výchozí editor pro `*.md` |

Markdown Editor se vrací ke zdroji z rozbalovacího seznamu typu editoru v breadcrumbs. Tento návrh kopíruje přepnutí ve stejné záložce. Náhled vedle zdroje nekopíruje.

### CALM Canvas

`calm.openCanvas` vytvoří jeden `WebviewPanel` s `ViewColumn.Beside` (`canvas-panel.ts` `reveal`). Při jedné skupině editoru `arrangeEditorGroups` nastaví layout 30/70 a zamkne skupinu canvasu. Drill a drill-up volají `showTextDocument` ve sloupci JSON. `Ctrl+S` na canvasu spustí `calm.saveDocument`, protože aktivní záložka je webview, ne soubor. `calm.openCanvas` je vázané na `Ctrl+Shift+K`, když `resourcePath in calm.documentPaths`. V textovém editoru je ta zkratka Delete Line. Webview obsluhuje `Ctrl+Z` / `Ctrl+Y` na zásobníku 50 kroků v `canvas-document.ts`. `EditorSelectionSync` zvýrazní výběr ve viditelném textovém editoru a naroluje na něj (`revealRange`). Posun kurzoru do uzlu, vztahu nebo flow pošle `selectElement` a canvas ten prvek vybere a přizpůsobí pohled. Ten sync běží jen tehdy, když jsou otevřené oba pohledy. Úpravy canvasu zapisují `TextDocument`. Neuložené úpravy JSON už tečou zpět na canvas. README říká, že se canvas otevírá vedle editoru JSON.

Jedno plátno obsluhuje okno. Druhý soubor CALM v tom plátně dokument nahradí.

## Navrhované chování

Zaregistrovat `CustomTextEditorProvider` (`calm.canvas`) pro architektury CALM. Otevření odpovídajícího souboru ukáže canvas v té záložce. Titulek záložky je název souboru. VS Code s ním zachází jako s editorem souboru: značka neuložených změn, uložení, hot exit a undo `TextDocument`.

Titulek editoru má **JSON** a **Canvas**. **JSON** znovu otevře stejný resource jako výchozí textový editor ve stejné skupině (`vscode.openWith` s `default`). **Canvas** ho znovu otevře přes `calm.canvas`. Okno se nerozdělí. **View: Reopen Editor With...** vypíše stejné dva editory.

`Ctrl+Shift+V` přepne Canvas a JSON u aktivního editoru CALM, ve stejné záložce, stejnou zkratkou, jakou Markdown používá pro zdroj a náhled. Vázat ji jen když je aktivní resource soubor CALM nebo `activeCustomEditorId == 'calm.canvas'`. `Ctrl+Shift+K` nevázat: v editoru JSON ta zkratka smaže řádek. Sundat současnou vazbu `calm.openCanvas` na `Ctrl+Shift+K`. Příkaz Markdown pro náhled vedle zdroje nemá v Canvasu protějšek.

Undo a redo jsou zásobník undo `TextDocument`. Úprava canvasu je `WorkspaceEdit`. Webview nevolá `preventDefault` na `Ctrl+Z` ani `Ctrl+Y` a pro ty klávesy nedrží druhý zásobník 50 kroků.

Úprava JSON pořád aktualizuje canvas, až se uživatel přepne zpět. Úprava canvasu pořád zapíše text souboru a nechá formátování, stejně jako dnes. Problems pořád podtrhnou JSON, když je vidět textový editor.

Prvek ve fokusu zůstane při přepnutí stejný:

- Canvas → JSON. Fokus je vybraný uzel nebo vztah. Až se otevře textový editor, host ten prvek najde přes `locateElement`, dá kurzor na začátek jeho JSON objektu a naroluje ho do výřezu (`revealRange`). Zdrojem fokusu je výběr v panelu vlastností.
- JSON → Canvas. Host přečte prvek pod kurzorem přes `elementAt`. Až se otevře editor canvasu, vybere ten uzel nebo vztah a přizpůsobí pohled, stejně jako dnešní klik v model pane.
- Flow, nebo vztah bez vlastní čáry, jde stejným pravidlem: JSON naroluje na objekt a Canvas zvýrazní členy.

Stejný sync běží pro **JSON**, **Canvas**, `Ctrl+Shift+V` a **Reopen Editor With...**. Když canvas nic nevybral, JSON nechá kurzor, kde byl. Když kurzor v JSON není uvnitř uzlu, vztahu ani flow, Canvas nechá předchozí výběr.

Drill otevře cílový soubor jako vlastní editor canvasu ve stejné skupině. Záložka rodiče zůstane. Drill-up aktivuje záložku rodiče. Drill nesmaže undo rodiče. Drill jen pro čtení (standardní uzel) zůstane jen pro čtení.

Dva soubory CALM můžou být otevřené jako dvě záložky. Každá záložka má vlastní canvas.

Soubor `.json`, který je CALM jen podle obsahu, se pořád otevře jako JSON, protože `customEditors.selector` je statický glob. **CALM: View in CALM Canvas** pak pro ten soubor otevře `calm.canvas`. Selector použije výchozí `calm.files.globs`: `*.calm.json` a `*.architecture.json`. Cesta přidaná jen v nastavení použije příkaz, stejně jako soubory jen podle obsahu.

`workbench.editorAssociations` může pro ty globy nastavit textový editor jako výchozí. Canvas se pak otevře z příkazu nebo z **Canvas**.

## Plán implementace

1. Přidat `contributes.customEditors` s `viewType` `calm.canvas`, `displayName` `CALM Canvas`, `priority` `default` a selectory `*.calm.json` a `*.architecture.json`. Přidat aktivaci `onCustomEditor:calm.canvas`. Zaregistrovat `CustomTextEditorProvider` v `extension.ts`.
2. Přesunout sestavení panelu z `createWebviewPanel(..., ViewColumn.Beside)`. `resolveCustomTextEditor` naplní webview pro ten `TextDocument`. Zahodit `arrangeEditorGroups`, layout 30/70 a `lockEditorGroup`.
3. Držet jednu relaci canvasu na otevřený custom editor. Nahradit singleton okna v `extension.ts`. Hub, packy a diagnostika zůstanou sdílené.
4. Přidat příkazy `calm.showJson` a `calm.showCanvas`. Dát je na `editor/title` s `when` pro textový editor a pro `activeCustomEditorId == 'calm.canvas'`. `calm.openCanvas` napojit na přepínač. `Ctrl+Shift+V` vázat na přepínač s `when` pro soubory CALM a pro `calm.canvas`. Keybinding `Ctrl+Shift+K` sundat.
5. Drill a drill-up napojit na `vscode.openWith` pro cílové URI v aktuální skupině. Cíl otevřít jako vlastní záložku. Pro tu navigaci přestat volat `showTextDocument`. Rodičovský dokument ve stejném editoru nenahrazovat.
6. Uložení použije `TextDocument` custom editoru. `calm.saveDocument` nechat jen tehdy, když při uložení ještě může čekat zápis canvasu; pak ten zápis dokončit a dokument uložit. Vazbu `Ctrl+S` jen pro webview sundat, až uložení VS Code soubor opravdu uloží. Handlery `Ctrl+Z` / `Ctrl+Y` ve webview sundat. Zápisy canvasu jdou přes `WorkspaceEdit`, aby platilo undo VS Code.
7. Nechat `SyncCoordinator`, `changeDocument`, schema guard a `onDidChangeTextDocument`. Nechat `locateElement` a `elementAt` v `element-location.ts`. Při Canvas → JSON, až `openWith` ukáže textový editor, zavolat reveal, který zároveň přesune kurzor do prvku. Dnešní `EditorSelectionSync.reveal` jen zvýrazní a kurzor neposune; přepínač potřebuje kurzor na tom objektu, aby zpáteční přepnutí pořád vidělo stejný prvek. Při JSON → Canvas, až bude custom editor připravený, poslat `selectElement` pro `elementAt` kurzoru. S výběrem počkat, až canvas načte dokument. V režimu canvas není vidět textový editor, takže živé zvýraznění počká, až bude vidět JSON.
8. Ve stejné změně upravit `calm-plugins/vscode/README.md`, `docs/docs/calm-canvas/canvas-basics.md` a `calm-plugins/vscode/AGENTS.md`. Duplicitní `unique-id` se pořád opravují v editoru JSON; stránka canvas basics řekne, ať se přepne na **JSON**.

### Okrajové případy

- Neplatný JSON: canvas zůstane jen pro čtení a řekne proč. **JSON** text pořád otevře.
- Chybějící nebo duplicitní id: stejně jako dnes. **Add IDs** zůstane na canvasu. Duplicity se upraví v JSON.
- Uživatel rozdělí editor příkazem VS Code pro split. To je jeho layout. Canvas split nevytváří.
- Zápis canvasu ještě běží, když uživatel přepne na JSON. Zápis dokončit, pak znovu otevřít. JSON ukáže zapsaný text.
- Otevření Hubu jen pro čtení ([19-hub-architecture-references_cz.md](19-hub-architecture-references_cz.md)) není `TextDocument` workspace. Zůstane záložka webview. Tento custom editor nepoužije.
- `retainContextWhenHidden` může zůstat, aby návrat na Canvas nestavěl diagram od nuly. Zdrojem pravdy zůstává text dokumentu.
- Prvek ve fokusu se v druhém pohledu smazal. Scroll i výběr přeskočit. Sousední prvek nevymýšlet.
- Vícenásobný výběr na canvasu: vzít poslední uzel nebo vztah ve fokusu, stejný, který ukazuje panel vlastností.
- Neplatný JSON: `elementAt` a `locateElement` nic nevrátí. Přepnutí druhý pohled pořád otevře. Bez scrollu a bez výběru.

## Akceptační kritéria a testy

- Otevření `payments.architecture.json` ukáže canvas v té záložce. Druhá skupina editoru nevznikne. Skupina není zamčená.
- **JSON** ukáže textový editor stejného souboru ve stejné záložce. **Canvas** vrátí diagram. URI souboru se nezmění.
- Přejmenování uzlu na canvasu a pak **JSON** ukáže nový název v textu. Úprava v JSON a pak **Canvas** ukáže úpravu na diagramu.
- Vybrat uzel `payments-api` na canvasu a přepnout na **JSON**: kurzor textového editoru je v objektu toho uzlu a objekt je ve výřezu.
- Vybrat vztah `user-api` na canvasu a přepnout na **JSON**: kurzor je v objektu toho vztahu a objekt je ve výřezu.
- Dát kurzor JSON dovnitř uzlu `payments-api` a přepnout na **Canvas**: ten uzel je vybraný a ve výřezu.
- Dát kurzor JSON dovnitř vztahu `user-api` a přepnout na **Canvas**: ten vztah je vybraný a jeho konce jsou ve výřezu.
- `Ctrl+Shift+V` použije stejný sync fokusu jako tlačítka v titulku.
- S fokusem v JSON `Ctrl+Shift+K` smaže aktuální řádek.
- `Ctrl+Z` na canvasu vrátí poslední úpravu `TextDocument`. Pozdější undo v JSON uvidí stejný zásobník.
- Drill do `detailed-architecture` otevře cíl jako vlastní záložku canvasu. Záložka rodiče zůstane a nechá si undo. Drill-up vrátí rodiče.
- Dva soubory architektury se otevřou jako dvě záložky canvasu.
- `Ctrl+S` na canvasu uloží soubor.
- Soubor, který je CALM jen podle obsahu, se otevře jako JSON. Příkaz pro něj otevře editor canvasu.
- Testy resolve provideru, příkazů přepínače, drill `openWith`, uložení po čekajícím zápisu canvasu a sync fokusu v obou směrech. Testy panelu, které čekají `ViewColumn.Beside`, se změní s novou cestou otevření.

## Závislosti

Žádný z dokumentů 01–23 nemusí být hotový dřív. Dokument 19 nechá otevření Hubu jako vlastní povrch jen pro čtení. Pozdější implementace upraví publikované dokumenty Canvas jmenované v plánu.
