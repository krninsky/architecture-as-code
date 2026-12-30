# Radiální layout a mřížka kontejneru

## Problém / motivace

CalmStudio umí rozložit diagram kolem zvoleného středu a umí děti kontejneru naskládat do skoro čtvercové mřížky. CALM Canvas rozkládá celý diagram Dagre, shora dolů nebo zleva doprava. Děti kontejneru zůstanou tam, kam je dal uživatel nebo Dagre. Radiální layout ani akce „uspořádat tento kontejner“ nejsou.

## Současné chování

### CalmStudio

Backlog V6, V8 a V10. Commity `ed031f2a9` a `0039d9335`.

| Položka | Umístění |
| --- | --- |
| Menu layoutu obsahuje Radial | `calm-studio/apps/studio/src/lib/layout/elkLayout.ts` |
| ELK `elk.algorithm: radial`; vybraný uzel se stane `elk.radial.centerId`, zvednutý na svůj kontejner nejvyšší úrovně | `layoutCalm`, `resolveRadialCenterId` |
| Ostatní směry zůstanou layered (`DOWN`, `RIGHT`, `UP`) | stejný soubor |
| Děti naskládané ELK `rectpacking` a `elk.aspectRatio: 1` | `elkLayout.ts` |
| Arrange to table použije `ceil(sqrt(n))` sloupců, pokud uživatel nenastaví řádky nebo sloupce | `layout/containerGrid.ts` (`squareGridDimensions`, `packChildrenInSquareGrid`, `containerSizeForChildren`) |
| Kontejner naroste, aby se vešel | `containerSizeForChildren` |

### CALM Canvas

`applyDagreLayout` v `src/webview/transforms/calm-parser.ts` používá `@dagrejs/dagre`. Rank separation je 120, node separation 80, edge separation 40. Tlačítka toolbaru volají `handleLayout` v `App.tsx` s `DOWN` nebo `RIGHT`. Kontejnery jsou compound nodes. Pozice se zapisují do `metadata._layout`. V rozšíření není závislost na ELK.

## Navrhované chování

Ovládání layoutu nechá **↓ Layout** a **→ Layout** na Dagre, se stejným rozestupem jako dnes.

Přidá **Radial**. Když je vybraný uzel, ten uzel je střed. Když uzel sedí uvnitř kontejneru, střed je kontejner nejvyšší úrovně, který ho drží, stejně jako Studio, aby se prstenec kreslil kolem systému, ne kolem vnitřního boxu. Když nic není vybrané, implementace může zvolit uzel s nejvíc vztahy. Uživatel může radial spustit znovu po výběru středu.

Přidá **Arrange in grid**, když je vybraný kontejner. Děti se přesunou do čtvercové mřížky. Počet sloupců je ve výchozím stavu `ceil(sqrt(n))`. Malý popover přijme volitelný počet řádků nebo sloupců. Šířka a výška kontejneru narostou, aby se děti vešly, včetně současného paddingu. Pořadí dětí je pořadí `nodes` na containment vztahu, pak každé dítě, které záznam nemá. Jeden krok undo zapíše `_layout` pro kontejner a děti.

Radial a mřížka nemění JSON vztahů jinak než přes `_layout`. Uzly nepřidávají ani neodebírají.

## Plán implementace

1. Přidat ELK (`elkjs`) jako závislost `calm-plugins/vscode` jen když malá radiální funkce nestačí. Pro radial dát přednost ELK, aby výsledek seděl se Studiem, a Dagre nechat pro dvě stávající tlačítka. ELK načíst z bundle webview. Graf neposílat do extension hostu.
2. Funkce `src/webview/features/layout-extra/feature.ts` přidá akce toolbaru. Volají sdílené `relayout(nodes, edges, mode)`, které vrátí další uzly. `App.tsx` `handleLayout` zůstane cestou Dagre. Funkce pak `setNodes` a `emitChange(true)`.
3. Převést `resolveRadialCenterId` a `packChildrenInSquareGrid` do složky funkce. Matematika mřížky ELK nepotřebuje.
4. Po radial spustit stávající logiku velikosti rodiče, aby kontejner pořád obklopoval děti. Když ELK vrátí pozici dítěte, nechat ji.
5. Popover mřížky je `modal` nebo menu, které se zavře na Apply, Cancel nebo Escape. Klik na pozadí neaplikuje.
6. Schéma patternu, které `_layout` odmítne, použije `unchecked-layout.ts`. Plátno pořád ukáže nové pozice a nastaví `layoutNotSaved`.

### Okrajové případy

- Jedno dítě: mřížka je jedna buňka a kontejner naroste na to dítě plus padding.
- Kontejner bez dětí: Arrange in grid je vypnuté.
- Radial na grafu, který ELK odmítne: nechat pozice beze změny a chybu ukázat na stávajícím rejected-edit nebo stavu toolbaru. Částečný layout nezapisovat.
- Drill jen pro čtení obě akce schová.
- Testy layoutu dolů a doprava, které už snapshotují pozice Dagre, musí zůstat zelené. Ta tlačítka přes ELK nevést.

## Akceptační kritéria a testy

- ↓ Layout a → Layout pořád volají Dagre. Fixture test porovná pozice se současným algoritmem.
- Radial s vybraným uzlem ten uzel (nebo jeho horní kontejner) umístí do středu a ostatní mimo ten bod. Test může ověřit, že souřadnice středového uzlu se rovnají průměru ostatních v rámci tolerance, nebo ověřit, že se `centerId` předalo do mockovaného ELK.
- Arrange in grid na 5 dětech použije 3 sloupce (`ceil(sqrt(5))`). Při sloupcích nastavených na 2 použije 2 sloupce. Šířka kontejneru je aspoň šířka mřížky.
- Jedno undo obnoví předchozí `_layout`.
- Testy v `container-grid.test.ts` a test id středu radial. ELK v testu webview mockovat.

## Závislosti

Žádné. Toolbar sedí s akcemi zarovnání z [10-multi-select-align_cz.md](10-multi-select-align_cz.md). Pořadí je libovolné.
