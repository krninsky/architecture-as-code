# Extrakce uzlu do vlastního diagramu

## Problém / motivace

CalmStudio umí vzít uzel a uzly vnořené v něm, zapsat je do nového souboru architektury a původní uzel nahradit referencí na ten soubor. CALM Canvas umí drillovat do reference, která už existuje. Ten rozpad vytvořit neumí, takže diagram, který narostl moc, zůstane v jednom souboru, pokud uživatel JSON nerozřeže ručně.

## Současné chování

### CalmStudio

Backlog V4. Implementace extrakce je `calm-studio/apps/studio/src/lib/project/extractSubgraph.ts` (`collectExtractSubgraph`, `applyExtractToParent`) a `project/ExtractToDiagramDialog.svelte`.

Vybraný uzel a jeho potomci v containmentu se přesunou do nového souboru. Vztahy, které hranici kříží, zůstanou na rodiči. Rodičovský uzel se stane stubem, jehož `detailed-architecture` ukazuje na nový soubor. Dialog ukáže složku a název souboru. Studio výchozí hodnotu vyplní z naming patterns v `.calmrj` (`project/naming.ts`, `resolveExtractPath`). Uživatel může obojí před OK upravit.

Placeholdery pojmenování ve Studiu jsou `{{name}}`, `{{id}}`, `{{componentId}}` a `{{serviceId}}`, slugifikované přes `normalizeSlug`.

### CALM Canvas

Příkaz extract není. Nové soubory vytváří uživatel v exploreru. Drill a referenční stuby jsou [14-reference-nodes_cz.md](14-reference-nodes_cz.md). Mapování URL je [17-url-mapping_cz.md](17-url-mapping_cz.md).

## Navrhované chování

S vybraným uzlem **Extract to diagram…** otevře `window.showSaveDialog`. Výchozí URI je adresář otevřeného souboru plus `<slug-of-name>.architecture.json`. Uživatel může v tom dialogu změnit složku i název souboru.

OK v dialogu uložení:

- zapíše novou architekturu CALM do té složky, s uzlem, jeho potomky v containmentu a vztahy, jejichž konce jsou všechny uvnitř té množiny
- vztahy s koncem mimo množinu zůstanou v rodiči; id extrahovaného uzlu zůstane, aby se vztah pořád přeložil
- rodičovský soubor nahradí extrahovaný uzel referenčním stubem (`unique-id`, `name`, `node-type`, `description`, `details.detailed-architecture` nastavené na relativní cestu nového souboru) a odstraní potomky a vnitřní vztahy
- layout přesunutých uzlů jde s nimi; stub si nechá záznam `_layout` rodiče pro to id
- plátno znovu načte rodiče a vybere stub

Cancel nic nezapíše. Dialog na plátně pro cestu není.

Naming profile z `.calmrj` není. Výchozí název souboru je slug názvu uzlu plus `.architecture.json`. Pro první verzi nastavení není potřeba. Když se používá `calm.urlMapping`, pozdější zpráva může ukázat kanonickou URL, která by se zapsala místo relativní cesty, když je cesta nového souboru cílem mapování pro URL. Výchozí zůstane relativní cesta, aby extract fungoval i bez mapovacího souboru.

`$schema` nového souboru sedí s rodičem. Uzly a vztahy si nechají svá `unique-id`.

## Plán implementace

1. Převést `collectExtractSubgraph` a `applyExtractToParent` do `src/webview/transforms/extract-subgraph.ts` jako čisté funkce na parsované architektuře. Unit test vztahů na hranici, kontejneru s dětmi a uzlu bez dětí.
2. Funkce `src/webview/features/extract-diagram/feature.ts`, akce menu, zapnutá když je vybraný jeden uzel a plátno je editovatelné. Host ukáže `window.showSaveDialog`. Modal na plátně pro složku a název souboru není.
3. Zprávy: `requestExtractDiagram` `{ document }` a `extractDiagramResult` `{ ok, relativePath, error }`. Host ukáže dialog uložení, zapíše nový soubor přes `workspace.fs`, odmítne cestu mimo workspace nebo existující soubor (výchozí je odmítnout; dialog uložení VS Code se může zeptat před nahrazením), pak webview `changeDocument` rodiče do tvaru stubu. Nový soubor zapsat až potom, co transformace rodiče v paměti uspěje. Když `acceptEdit` rodiče selže, nový soubor nezapisovat. Když zápis souboru selže, rodiče neměnit.
4. Použít `afterWrite`, aby úprava rodiče byla jeden krok undo. Undo obnoví text rodiče. Nový soubor nesmaže. Výsledná zpráva uživateli řekne, že nový soubor zůstává. To sedí s vytvořením v souborovém systému, které undo VS Code vstřebat nemůže.
5. Slug: stejné pravidlo znaků jako v [04-relationship-identity-and-type-change_cz.md](04-relationship-identity-and-type-change_cz.md) (`a-z`, `0-9`, `-`).
6. Relativní `detailed-architecture` použije POSIX oddělovače.

### Okrajové případy

- Výběr je referenční stub. Akce je vypnutá. Extrahovat místo toho definující soubor (dokument 14).
- Podgraf obsahuje uzel, jehož id by nový dokument duplikoval. Id se zachovávají, takže duplicita uvnitř podgrafu je problém zdrojového dokumentu; přerušit a id pojmenovat.
- Drill jen pro čtení akci schová.
- Zvolený soubor existuje. Host to řekne a nepřepíše.

## Akceptační kritéria a testy

- Extrakce kontejneru `platform` s dítětem `api` zapíše `api` a `platform` a jejich `composed-of` do nového souboru a rodič si nechá stub `platform`, jehož `detailed-architecture` je relativní cesta.
- `connects` z `api` do `ledger`, kde `ledger` zůstane v rodiči, v rodiči zůstane a v novém souboru chybí.
- Cancel dialogu uložení soubor nevytvoří a text rodiče nezmění.
- Extract neotevře dialog na plátně pro cestu.
- Cestu mimo workspace host odmítne.
- Odmítnutí schématu na rodiči nevytvoří žádný soubor.
- Testy v `extract-subgraph.test.ts` a test hostu s paměťovým souborovým systémem pro kontrolu cesty.

## Závislosti

Dokument 14, aby se stub po extrakci poznal jako reference. Dokument 17 je volitelný pro zápis kanonické URL. Pravidlo slugu z dokumentu 04 se zkopíruje; na práci se vztahy v tom dokumentu to nečeká.
