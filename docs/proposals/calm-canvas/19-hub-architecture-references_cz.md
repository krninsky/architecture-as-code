# Prohlížeč architektur z Hubu

## Problém / motivace

CalmStudio ukáže strom Hubu vedle palety. Uživatel rozbalí namespace, otevře architekturu jen pro čtení, nebo přetáhne uzel do aktuálního diagramu jako referenci. CALM Canvas se k Hubu připojuje kvůli standards, patterns a controls. Architektury neprochází a metody ADR na Hub clientu se nepoužívají (ty jsou [15-adr-preview_cz.md](15-adr-preview_cz.md)). Sdílenou architekturu na Hubu nejde stáhnout na plátno, aniž by uživatel opustil VS Code.

## Současné chování

### CalmStudio

Backlog V8.1, V10 a V11. UI stromu rostlo přes `600c63268`, `c812a21a5` a práci na file-stamp v `86c38cc6c`.

| Položka | Umístění |
| --- | --- |
| Záložka sidebaru nejdřív načte namespaces; rozbalení načte architektury, verze, pak uzly | `calm-studio/apps/studio/src/lib/hub/HubTreePanel.svelte` |
| Refresh znovu načte rozbalené úrovně a obnoví scroll; chybějící řádek se zahodí; neuložený editor se nedotkne | `refreshTree` |
| Hub se nepolluje | V18 v `BBR.MD` |
| Payload tažení sedí s referencí uzlu ze stromu souborů | `CALM_NODE_REF_MIME`, `dragNode` |
| `detailed-architecture` je URL verze z Hubu, nebo vlastní href uzlu, když už je uzel reference | `hubNodeInsertHref` v `explorer/definingHref.ts` |
| Otevřená architektura je `readonly` | `+page.svelte` `openHubArchitectureTab` |
| Žádné dropy, žádné nové hrany, žádné úpravy JSON, mutace vlastností vypnuté | `tabs/tabManager.ts`, `mousePanSelect.ts` |

Origin Hubu ve Studiu pochází z `.calmrj` `hub.url`. Canvas už má `calm.hub.url`.

### CALM Canvas

Příkazy `calm.connectToHub`, `calm.disconnectFromHub` a `calm.refreshFromHub`. Služby `hub-client.ts`, `hub-auth-service.ts` a `hub-asset-service.ts` načítají standards a patterns. `HubClient` už má `getNamespaces`, `getResources(namespace, type)`, `getVersions` a `getResourceAtVersion`. `hub-asset-service.ts` volá `getResources` jen pro `standards` a `patterns`. Testy v `hub-client.test.ts` volají stejné metody s typem `architectures`. Žádný povrch plátna nevypisuje architektury, verze ani uzly. Zprávy pro controls a patterns jsou vypsané v `calm-plugins/vscode/AGENTS.md`. Webview s Hubem sám nemluví. Režim jen pro čtení existuje pro drill standardního uzlu (`readonlyMode` ve store). `drillIntoFile` nahradí `currentDocument` u obyčejné architektury. Otevření z Hubu to dělat nesmí.

## Navrhované chování

Tree View **CALM Hub** v postranním panelu vypíše namespaces z připojeného Hubu. Rozbalení načte jen další úroveň: architektury, pak verze, pak uzly. Akce refresh v titulku pohledu znovu načte rozbalené úrovně, nechá množinu rozbalených a zahodí řádek, který už neexistuje. Neuložené úpravy plátna nenahradí. Časovač není. Paleta canvasu druhý strom Hubu nedostane.

Přetažení uzlu na plátno vloží referenci:

- `unique-id`, `name`, `node-type` a `description` pocházejí z uzlu na Hubu
- `details.detailed-architecture` je URL Hubu verze, která uzel definuje
- když je ten uzel sám reference, sledovat až 32 skoků a uložit definující URL ([14-reference-nodes_cz.md](14-reference-nodes_cz.md))

Dvojklik na verzi otevře tu architekturu na plátně jen pro čtení: žádné dropy, žádné nové vztahy, žádné zápisy vlastností, žádné zápisy JSON z plátna. Banner řekne, že dokument je z Hubu. **Drill up** vrátí předchozí dokument workspace. Otevření z Hubu nepřepíše soubor workspace.

Když je Hub odpojený, pohled řekne, ať se spustí **CALM: Connect to Hub**.

`calm.refreshFromHub` dál obnovuje standards a patterns. Refresh stromu je akce v titulku pohledu.

## Plán implementace

1. Tree Data Provider volá stávající `HubClient.getNamespaces`, `getResources(namespace, 'architectures')`, `getVersions` a `getResourceAtVersion`. Nepřidávat druhý HTTP client a nedávat webview token Hubu ani base URL. Požadavky na seznam zprávy webview nepotřebují.
2. Open pořád jde přes host canvasu po `afterCanvasWrite` (`requestHubArchitecture`). Požadavek na seznam na zápis plátna nečeká.
3. Zaregistrovat `TreeDataProvider` a pohled `calm.hubArchitectures` v `contributes.views`. Stav rozbalení je stav pohledu. Povrch palety pro tento strom nepřidávat.
4. Tažení použije `TreeDragAndDropController` s typem `application/calm-hub-node`. `onDrop` na canvasu ten typ zabere před jádrovým dropem uzlu. Drop zavolá `changeDocument`, aby přidal referenční uzel. Pozice pochází z `screenToFlowPosition`.
5. Open nastaví příznak store `hubReadonlyDocument` a načte architekturu stávající cestou `modelUpdated` se `source: 'import'` nebo novým source `'hub'`. `readonlyMode` se stane true. `canvasChanged` se ignoruje, dokud je příznak nastavený. Drill up obnoví předchozí text dokumentu z hostu, který pořád drží workspace `TextDocument`, protože otevření z Hubu nesmí volat nahrazení `currentDocument`. Dokument workspace odložit v `CanvasPanel` (pole `suspendedDocument`) a při drill up ho obnovit. Drill souboru po dokumentu 14 otevře cíl jako vlastní editor a rodiče nenahradí. Otevření z Hubu pořád není `TextDocument` workspace.
6. Refresh `modelUpdated` neposílá.

### Okrajové případy

- Verze, která se nenačte, ukáže chybu na tom řádku a dokument plátna nechá, jak byl.
- Drop, když je otevřený dokument dokument z Hubu, se ignoruje.
- Stejné `unique-id` už na plátně existuje. Drop odmítnout a říct, že id už v souboru je. Lokální uzel nepřepisovat.
- Vybrané namespaces (`calm.hub.selectedNamespaces`) filtrují strom stejně, jako filtrují paletu standards.
- Chyby autentizace použijí stávající Hub auth service. Pohled ukáže stejný stav jako status bar.

## Akceptační kritéria a testy

- S falešným Hub clientem rozbalení namespace požádá jen o tu úroveň.
- Refresh nechá rozbalené id, které pořád existuje, a zahodí to, které ne, a text otevřeného dokumentu se nezmění.
- Drop vloží referenci, jejíž `detailed-architecture` je URL verze, a druhý drop mezilehlé reference uloží definující URL.
- Open je jen pro čtení: gesto connect a úprava vlastnosti text nezmění. Drill up obnoví bajty dokumentu workspace.
- Odpojený Hub ukáže nápovědu k připojení a client nezavolá.
- Strom Hubu je pohled v postranním panelu. Paleta canvasu architektury z Hubu nevypíše.
- Testy tree provideru, transformace dropu a suspend/restore panelu s mockovaným Hub clientem.

## Závislosti

Dokument 14 kvůli tvaru reference a limitu skoků. Dokument 15 je nezávislý (URL ADR). Dokument 17 na URL s originem Hubu neplatí; ty zůstanou na `HubClient`.
