# Export Mermaid

## Problém / motivace

CalmStudio exportuje otevřenou architekturu jako Mermaid flowchart, buď jako soubor `.mmd`, nebo jako fenced block v souboru `.md`, a ten text umí ukázat v panelu jen pro čtení. CALM Canvas exportuje SVG a CALM bundle. **Generate Spec** požádá Copilot Chat, ať Mermaid zapíše do jiného souboru. Samotné plátno Mermaid neexportuje, takže diagram nejde vložit do Markdown poznámky k návrhu bez druhého nástroje.

## Současné chování

### CalmStudio

Commit `185a79a1b` (backlog V14). `calm-studio/apps/studio/src/lib/io/mermaidExport.ts`:

- `architectureToMermaid` sestaví `flowchart`
- `architectureToMermaidMarkdown` ho zabalí do fence
- containment (`composed-of` a `deployed-in`) se stane subgraphy, ne hranami
- import z Mermaid do CALM není
- vypnutá záložka calmscript se z UI odstranila; `calm-studio/packages/calmscript` v repu zůstává

Helpery: `sanitizeMermaidId`, `escapeMermaidLabel`, `buildContainmentMap`.

### CALM Canvas

Funkce `import-export` pošle `exportDiagram` s `format: 'svg'` (`useSvgExport.ts`). `DiagramExportService` umí zapsat i PNG; žádný volající PNG neposílá. Funkce `generate-spec` pošle `requestGenerateSpec` a otevře Copilot Chat. Řetězec Mermaid z plátna nečte. Zpráva Mermaid není.

## Navrhované chování

Menu exportu dostane **Export Mermaid (.mmd)** a **Export Mermaid (.md)**.

Flowchart:

- jeden uzel na každý uzel CALM, id očištěné podle pravidel id Mermaid, popisek z `name`, jinak z `unique-id`
- `connects` a `interacts` a ostatní nakreslené vztahy zdroj/cíl se stanou hranami
- `composed-of` a `deployed-in` se stanou subgraphy; zároveň nejsou hrany
- `options` se stane jednou hranou na každý nakreslený pár
- popisky escapují uvozovky a nové řádky

Export `.md` je stejný text uvnitř fence ` ```mermaid `. Host se zeptá na cestu přes `window.showSaveDialog` a soubor zapíše. **Copy Mermaid** zapíše flowchart do schránky přes `vscode.env.clipboard`. **Open Mermaid** otevře stejný text v untitled editoru (`mermaid`, nebo `markdown` pro tvar ve fence), aby uživatel mohl kopírovat nebo ukládat běžnými příkazy editoru. Overlay na plátně není a import není.

Export SVG, export bundle a Generate Spec zůstanou, jak jsou.

## Plán implementace

1. Převést `mermaidExport.ts` do `src/webview/features/import-export/mermaid.ts`. Vzít architekturu v paměti z `runtime.editedDocument` / parsovaného dokumentu, ne SVG. Použít helpery vztahů CALM, které už ve webview jsou (`relationship-type.ts`, containment membership), místo importu `@calmstudio/calm-core`.
2. Přidat akce toolbaru nebo menu na stávající funkci `import-export`. Řetězec sestaví ve webview.
3. Rozšířit `exportDiagram`, aby `format` mohl být `'mermaid-mmd'` nebo `'mermaid-md'` a payload nesl `text` místo SVG data URL. `DiagramExportService` se zeptá přes `window.showSaveDialog` a zapíše UTF-8 s odpovídající výchozí příponou. Odmítnout cestu mimo workspace, pokud ta služba už omezuje zápisy SVG; řídit se stejným pravidlem.
4. Přidat příkazy hostu pro kopírování a pro otevření untitled. Kopírování použije `vscode.env.clipboard.writeText`. Otevření použije `workspace.openTextDocument` bez cesty URI a pak `showTextDocument`. Ani jeden příkaz architekturu nezapíše. Overlay na plátně nepřidávat.
5. Parser Mermaid nepřidávat. `packages/calmscript` neodstraňovat (je mimo toto rozšíření).

### Okrajové případy

- Id, které po očištění vyjde prázdné, použije `node` nebo `n_` plus očištěný zbytek, stejně jako `sanitizeMermaidId`.
- Název s `"` nebo novým řádkem použije escape Studia (uvozovky se stanou apostrofy, nové řádky mezerami).
- Dokument bez uzlů exportuje flowchart bez uzlů a pořád se uloží.
- Drill jen pro čtení exportovat může. Export undo nepushne.

## Akceptační kritéria a testy

- Fixture se dvěma uzly, jedním `connects` a jedním `composed-of` vyprodukuje flowchart s jednou hranou a jedním subgraph a bez hrany pro containment.
- Tvar `.md` je flowchart zabalený do mermaid fence.
- `exportDiagram` se pošle s novým formátem a writer hostu dostane text.
- Copy Mermaid dá flowchart do schránky. Open Mermaid ukáže untitled editor. Plátno overlay neukáže.
- Id uzlů ve výstupu sedí na `[A-Za-z][A-Za-z0-9_]*`.
- Testy v `mermaid.test.ts` převezmou důležité případy z exporteru Studia (očištěné id, escapovaný popisek, mapa containmentu).

## Závislosti

Žádné. Hrany options vypadají líp po [03-custom-and-options-relationships_cz.md](03-custom-and-options-relationships_cz.md); do té doby exportovat seznam uzlů `options` jako hrany se stejným pravidlem párů, aby soubor nepotřeboval, že je plátno nakreslilo.
