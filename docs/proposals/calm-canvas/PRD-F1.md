# CALM Canvas F1 — PRD realizace

| | |
|---|---|
| **Owner / DRI** | Kamil Krninský |
| **Status** | Draft |
| **Version** | 0.4 |
| **Last updated** | 2026-12-30 |
| **Target release** | leden 2027 |
| **Reviewers** | TBD |
| **Links** | [Index návrhů](README.md) · [calm-plugins/vscode/AGENTS.md](../../../calm-plugins/vscode/AGENTS.md) · [BBR.MD](../../../calm-studio/docs/BBR.MD) |

> **TL;DR** — F1 přenese do CALM Canvas (`calm-plugins/vscode/`) první vlnu funkcí z forku CalmStudio a udělá z Canvas editor souboru. Architekt má v VS Code kreslit vztahy, containment, metadata, layout a reference stejně jako ve Studiu, bez odchodu do JSON u běžné práce. Hotovo je, až projdou akceptační kritéria F1. Dokument 11 v F1 dodá jen mřížku kontejneru; Radial se vynechá a ELK se do vscode nepřidá. F1 jde jako jedno PR, dokument 24 první. Cíl je leden 2027. Při rozporu platí anglické návrhy. Dokumenty F2, F3 a F5 do této vlny nepatří.

## Obsah

- [1. Problém a kontext](#1-problém-a-kontext)
- [2. Cíle, mimo rozsah a metriky](#2-cíle-mimo-rozsah-a-metriky)
- [3. Uživatelé a scénáře](#3-uživatelé-a-scénáře)
- [4. Navržené řešení](#4-navržené-řešení)
- [5. Požadavky](#5-požadavky)
- [6. UX a design](#6-ux-a-design)
- [7. Technická omezení](#7-technická-omezení)
- [8. Kritéria vydání](#8-kritéria-vydání)
- [9. Otevřené otázky a rizika](#9-otevřené-otázky-a-rizika)
- [10. Pořadí implementace, DoD a change log](#10-pořadí-implementace-dod-a-change-log)

## 1. Problém a kontext

Architekt, který modeluje CALM v CalmStudio, má paletu typů vztahů, vzhled čar z packu, Alt+drag containment, editor metadat podle schématu, filtr diagramu, zarovnání výběru, radiální layout, duplikaci uzlu, referenční uzly, ADR, export Mermaid, `url-mapping.json`, hledání sousedů a použití, extract do nového souboru, šablony a úpravu patternu. CALM Canvas ve VS Code už umí kreslit architekturu, containment jako vnoření, Drill, Hub connect, patterny, SVG export a validaci. Audit v [README.md](README.md) říká, že žádný z 24 návrhů není hotový celý.

**Proč teď.** Návrhy F1 jsou sepsané a srovnané s aktuálním Canvas kódem (drag `planDrop`, rename id, fit view). Bez F1 zůstane Canvas vedle Studia jako chudší editor: pack vztahy se nenačtou do kreslení, Studio soubor se otevře s jiným vzhledem, a běžná práce (reference, ADR, Mermaid, JSON ve stejné záložce) pořád končí v textu nebo v druhém nástroji.

**Současný stav Canvas (výběr):**

| Oblast | Dnes |
|---|---|
| Nová čára | vždy `connects`, nebo `interacts` z aktora |
| Vzhled vztahu | line style a routing v `_style`; barva, text a umístění popisu chybí |
| Pack `relationships[]` | parser je načte, kreslení je ignoruje |
| Id nového vztahu | `rel-<timestamp>` |
| Containment | drop/`planDrop`; chybí Alt+drag a hlavička skrytého vztahu; `Ctrl+Shift+U` koliduje se Show Output |
| Metadata | jen ploché klíče; objekt a pole jsou `[object]` / `[list]` |
| Editor | webview vedle JSON, `ViewColumn.Beside`; undo je 50 kroků ve webview |
| Reference | double-click drill; stub vypadá jako běžný uzel a jde editovat |

Zdroj chování: `calm-studio/docs/BBR.MD` (V1–V20) a jednotlivé návrhy. Anglické soubory `NN-*.md` jsou specifikace. České `*_cz.md` jsou překlad; při rozporu platí angličtina. U dokumentu 07 platí anglický text po merge (nová pravidla `planDrop` a Container checkbox).

## 2. Cíle, mimo rozsah a metriky

**Cíle**

- Uživatel Canvas ve VS Code provede F1 scénáře ze Studia bez ručního JSON, pokud to návrh dovoluje.
- Soubor zůstane čitelný ve Studiu, Hubu i CLI: Canvas zapisuje `_style`, nesahá na výchozí hodnoty packu a při otevření nepřejmenovává existující id.
- Canvas se chová jako editor VS Code: stejná záložka, `TextDocument` undo, zkratky, které VS Code už používá, zůstanou.

**Mimo rozsah / Non-goals**

- Dokumenty mimo F1: [06](06-node-style-round-trip.md) (F5), [12](12-container-aware-edge-routing.md) (F2), [19](19-hub-architecture-references.md) (F2), [22](22-spectral-rulesets.md) (F3).
- Položky z tabulky Intentionally excluded v [README.md](README.md): strom souborů Studia, `.calmrj`, Vxx namespace-root mapping, Mermaid import, C4 overlay, Studio MCP a podobně.
- Přepis existujících `xy-edge` / `rel-<timestamp>` id při otevření.
- Fetch nemapované `https` URL. Síť jen přes existující Hub client, kde to návrh říká.
- Změna CALM meta-schématu v tomto repozitáři.
- Radiální layout z dokumentu 11. Tlačítko Radial, ELK a `elkjs` ve vscode. ↓ Layout a → Layout zůstanou na Dagre. Mřížka kontejneru z dokumentu 11 v F1 zůstává.

**Metriky úspěchu**

| Metrika | Baseline | Cíl | Kdy |
|---|---|---|---|
| Dokumenty F1 s nesplněnou akceptací | 20 / 20 (audit: nic není hotové celé) | 0 / 20; u dokumentu 11 jen mřížka, bez Radial | leden 2027 |
| Akceptační testy uvedené v návrzích F1 | chybí nebo nepokrývají návrh | všechny zelené v `npm test --workspace calm-plugins/vscode` | leden 2027 |
| Round-trip Studio → Canvas → uložení | Studio vzhled a pack typ se v Canvas ztratí nebo se zapíšou defaulty | soubor po otevření a uložení bez uživatelské změny stylu nezapíše pack defaulty; existující id zůstanou | leden 2027 |

Produktové metriky typu adoption Canvas vs Studio v návrzích nejsou. Nepřidávat je sem, dokud je owner nedoplní.

## 3. Uživatelé a scénáře

- **Primární persona:** architekt, který edituje CALM JSON ve VS Code přes CALM Canvas.
- **Sekundární:** člověk, který stejný soubor otevře ve CalmStudio nebo v Hubu a čeká stejný vzhled a stejná id.
- **Není pro:** úpravu CalmStudio SPA, Hub UI, CLI, ani Docusaurus embed.

**Klíčové scénáře**

1. Otevřít `*.architecture.json` a kreslit na canvasu; `Ctrl+Shift+V` přepne JSON ve stejné záložce.
2. Vybrat typ vztahu v paletě, nakreslit pack typ nebo `options`, změnit typ a nechat popis.
3. Alt+drag vnořit uzel; z hlavičky kontejneru otevřít skrytý `composed-of` / `deployed-in`.
4. Upravit enum, pole a vnořená metadata podle schématu.
5. Filtrovat diagram, zarovnat výběr, srovnat děti kontejneru do mřížky.
6. Ctrl+drag zkopírovat uzel, volitelně i vztahy v tomto souboru.
7. Označit referenci, F12 otevřít cíl, vlastnosti stubu needitovat.
8. Vypsat ADR, lokální Markdown otevřít v editoru VS Code, Hub ADR ukázat na canvasu.
9. Exportovat Mermaid do `.mmd` / `.md`, schránky nebo untitled editoru.
10. Přeložit kanonickou URL přes `url-mapping.json` bez síťového fetch.
11. Najít sousedy v Quick Pick, Find All References, vložit uzel z Tree View workspace příkazem Insert on Canvas, extract uzlu do nového souboru.
12. Načíst šablonu ze složky workspace, u patternu s volbami se zeptat, `.pattern.json` upravit na canvasu.

## 4. Navržené řešení

F1 je sada 20 samostatných změn v `calm-plugins/vscode/`. Každý dokument F1 je jeden požadavek. Index [README.md](README.md) drží pořadí a společná pravidla: volitelné UI do `src/webview/features/<id>/feature.ts`, host I/O přes `messages.ts` a `canvas-panel.ts`, zápis přes `changeDocument`.

Společná pravidla chování:

- Dialog se zavře na OK, Cancel, Close nebo Escape. Klik na backdrop ho nezavře.
- Kde VS Code už má plochu, použít ji: custom editor, Problems, References, Tree View, Quick Pick, open/save dialog, Markdown editor.
- Nová výchozí zkratka nesmí vzít chord, který VS Code už používá (`Ctrl+Shift+U` = Show Output, `Ctrl+Shift+K` = Delete Line, `Ctrl+Shift+V` = toggle Canvas/JSON).
- Session stav (filtr, paleta typu, poslední containment typ) se nezapisuje do souboru.
- Pack vizuální defaulty se kreslí, do souboru jdou až po editaci uživatele.

Alternativa „dodělat jen vztahy 01–05“ by nechala Canvas bez editoru souboru, referencí a workspace práce. F1 je proto celá množina s `phase = F1` v indexu.

## 5. Požadavky

Každý řádek je P0 pro vydání F1. Detail akceptace je v odkazovaném návrhu; tady je jen kontrakt.

| ID | User story | Priorita | Akceptace (shrnutí) | Návrh |
|---|---|---|---|---|
| R1 | Jako architekt chci kreslit styl, routing, barvy a umístění popisu ze stored metadata a z packu, aniž by se pack defaulty zapsaly. | P0 | Pack `line-color` se kreslí a v souboru není, dokud ho uživatel nenastaví. Studio top-level klíče se čtou. | [01](01-relationship-appearance.md) |
| R2 | Jako architekt chci v paletě vybrat typ vztahu a další drag ho nakreslit. | P0 | Bez výběru platí `connects` / actor `interacts`. `composed-of` vnoří a nezaloží čáru. | [02](02-relationship-palette.md) |
| R3 | Jako architekt chci kreslit pack typy a `options` a po uložení typ udržet. | P0 | Pack `connects` zapíše core tvar + `metadata.<packId>.relationship`. `options` `[a,b,c]` ukáže dvě čáry. | [03](03-custom-and-options-relationships.md) |
| R4 | Jako architekt chci novému vztahu stabilní slug id a při změně typu přepsat metadata vázaná na typ. | P0 | `payments-api-connects-ledger`. Otevření `xy-edge…` id nezmění. Popis zůstane. | [04](04-relationship-identity-and-type-change.md) |
| R5 | Jako architekt chci při hoveru zvýraznit čáru a oba koncové uzly, beze změny dokumentu. | P0 | Glow `#2563eb`; `doc.text` se nemění. | [05](05-relationship-hover.md) |
| R6 | Jako architekt chci Alt+drag vnořit nebo vyjmout uzel a z kontejneru otevřít skrytý vztah. `Ctrl+Shift+U` uzel nevyjme. | P0 | Dialog typu při prvním containmentu. Poslední dítě ven nechá kontejner. Show Output zůstane. | [07](07-containment-alt-drop.md) |
| R7 | Jako architekt chci editovat enum, pole a vnořená metadata podle schématu. | P0 | Enum je select. Klíč mimo schéma Save nezmění. `_style` v dialogu není. | [08](08-schema-metadata-editor.md) |
| R8 | Jako architekt chci ztlumit uzly mimo fokus, metadata nebo typ, beze změny souboru. | P0 | Neighbors / metadata / node type / Off. Filtr není undo. | [09](09-diagram-filter.md) |
| R9 | Jako architekt chci zarovnat, rozmístit a sjednotit velikost multi-výběru. | P0 | Align left srovná x. Jeden undo. Jeden uzel akce neukáže. | [10](10-multi-select-align.md) |
| R10 | Jako architekt chci čtvercovou mřížku dětí v kontejneru. Dagre ↓/→ zůstane. Radial v F1 není. | P0 | 5 dětí → 3 sloupce. Dagre snapshoty zůstanou zelené. Toolbar nemá Radial. | [11](11-radial-and-grid-layout.md) |
| R11 | Jako architekt chci Ctrl/Cmd+drag zkopírovat uzel a volitelně jeho vztahy v tomto souboru. | P0 | Cancel soubor nezmění. Paste dál kopíruje jen uzel. | [13](13-duplicate-node-with-relationships.md) |
| R12 | Jako architekt chci referenční uzel poznat, needitovat jeho vlastnosti, F12 otevřít cíl a neshodit undo rodiče. | P0 | Glasses ikona. Edit jména stubu nezapíše. Cíl je vlastní záložka. | [14](14-reference-nodes.md) |
| R13 | Jako architekt chci seznam ADR. Lokální Markdown otevřít v editoru VS Code. Hub ADR náhled na canvasu. | P0 | View `.md` neotevře canvas overlay. Duplicitní řetězec se odmítne. | [15](15-adr-preview.md) |
| R14 | Jako architekt chci exportovat otevřenou architekturu jako Mermaid. | P0 | Containment je subgraph, ne hrana. Copy a untitled editor. Žádný import. | [16](16-mermaid-export.md) |
| R15 | Jako architekt chci kanonickou URL přeložit přes `url-mapping.json` dřív, než se cokoli čte ze sítě. | P0 | Mapovaný drill otevře soubor. `../` se odmítne. Nemapované `https` `$schema` je diagnostika, ne fetch. | [17](17-url-mapping.md) |
| R16 | Jako architekt chci najít sousedy v Quick Pick a vložit reference. Použití hledat přes Find All References. | P0 | Insert zapíše stub a vztah. Druhý soubor se nemění. Canvas usage dialog není. | [18](18-find-neighbors-and-usage.md) |
| R17 | Jako architekt chci uzel a jeho obsah přesunout do nového souboru ze save dialogu a nechat referenci. | P0 | Hraniční `connects` zůstane v rodiči. Cancel nic nezapíše. Cesta mimo workspace se odmítne. | [20](20-extract-node-to-diagram.md) |
| R18 | Jako architekt chci šablony ze složek workspace, patterny z lokálního scanu a Hubu, a pattern upravit na canvasu. | P0 | Extra `calm.patterns.folders` se nepřidá. Pattern s volbou počká na odpověď. | [21](21-workspace-templates-and-patterns.md) |
| R19 | Jako architekt chci z Tree View workspace vložit uzel na canvas jako referenční stub příkazem Insert on Canvas. | P0 | Stub má defining path. Kolize `unique-id` nic nezapíše. Paleta druhý strom souborů nedostane. | [23](23-workspace-node-reference.md) |
| R20 | Jako architekt chci Canvas jako editor souboru a JSON ve stejné záložce přes `Ctrl+Shift+V`, se stejným fokusem a `TextDocument` undo. | P0 | Otevření `*.architecture.json` nerozdělí okno. `Ctrl+Z` na canvasu undo poslední edit dokumentu. | [24](24-canvas-json-editor-toggle.md) |

**Předpoklady**

- Implementace běží na této větvi proti aktuálnímu `calm-plugins/vscode/`.
- Pack JSON a Hub client už v Canvas jsou.
- Node 26 a příkazy z root `AGENTS.md`.
- F1 se dodá jako jedno PR. Uvnitř PR platí pořadí v sekci 10.
- Specifikace je anglický `NN-*.md`. České `*_cz.md` jsou překlad. Při rozporu platí angličtina, včetně dokumentu 07 a indexu.
- Rizika 7–10 v sekci 9 jsou akceptovaná: `TextDocument` undo, fallback pack klíče, extract undo bez smazání nového souboru, cap a skip `node_modules` při scanu.

## 6. UX a design

Samostatné wireframy nejsou. Chování je v návrzích. Společné toky:

```mermaid
flowchart LR
  openFile[Otevrit CALM soubor] --> canvasTab[Canvas custom editor]
  canvasTab --> jsonToggle[Ctrl+Shift+V JSON]
  jsonToggle --> canvasTab
  canvasTab --> palette[Paleta typu vztahu]
  palette --> draw[Drag uzlu na uzel]
  canvasTab --> drill[F12 reference]
  drill --> targetTab[Cilova zalozka Canvas]
```

- Read-only drill: prohlížení ano, zápis ne (filtr, hover, export, View ADR zůstanou).
- Properties: jeden uzel nebo jeden vztah; ADR seznam jen když nic není vybrané.
- Nové zkratky jen tam, kde je návrh jmenuje.

## 7. Technická omezení

Omezení, ne implementační návod. Detaily jsou v návrzích a v `calm-plugins/vscode/AGENTS.md`.

- Zápis dokumentu: `changeDocument` / `WorkspaceEdit`, schema guard `acceptEdit`, jeden undo krok.
- Canvas nezapisuje pack defaulty vzhledu. `_style` zůstává tvar, který Hub a Canvas už sdílejí.
- Webview nečte disk a nevolá `fetch` pro mapping, ADR ani scan workspace. Host ano.
- Layout F1 zůstává na `@dagrejs/dagre`. ELK / `elkjs` se do `calm-plugins/vscode` nepřidává.
- Nové npm závislosti jen podle root `DEPENDENCIES.md`. Test nesmí potřebovat internet.
- Dokument 24 mění published docs: `calm-plugins/vscode/README.md`, `docs/docs/calm-canvas/canvas-basics.md`, `calm-plugins/vscode/AGENTS.md`.
- Volitelné funkce jdou vypnout přes `calm.canvas.enabledFeatures`, pokud návrh feature id zavádí. Vypnutí nesmí zahodit data v souboru.

Závislosti mezi dokumenty F1 (z návrhů):

| Dokument | Potřebuje dřív |
|---|---|
| 01 | nic |
| 02 | 01 pro paint; 03 pro ne-core pack typ; 04 pro zápis selectu |
| 03 | 01; 04 ve stejné změně nebo hned potom |
| 04 | 01 a 03 |
| 05 | nic; options segmenty až po 03; barvy z 01 musí zůstat vidět |
| 07 | nic pro gesto; 02 nesmí otevírat Alt dialog |
| 08 | nic; Save vypnout po 14 u reference |
| 09 | nic; options sousedé po 03 |
| 10 | nic; Shift zůstává flip z 07 |
| 11 | nic; toolbar vedle 10 |
| 13 | 04 pro id vztahů (do té doby `newRelationshipId`); 07: Ctrl+Alt = duplicate |
| 14 | nic pro ikonu; 17 pro `https`; 24 pro `openWith` |
| 15 | nic; 17 volitelně pro cizí `https` ADR |
| 16 | nic; options hrany lepší po 03 |
| 17 | nic |
| 18 | 14; 17 když je hop URL; 24 pro otevření hitu |
| 20 | 14; 17 volitelně; slug z 04 se kopíruje |
| 21 | 17 když pattern `$schema` je URL |
| 23 | 14; 17 když je hop URL |
| 24 | nic z 01–23 |

## 8. Kritéria vydání

- [ ] R1–R20: akceptace v odkazovaném návrhu splněná
- [ ] `npm test --workspace calm-plugins/vscode` zelené, včetně nových testů z návrhů
- [ ] `npm run lint --workspace calm-plugins/vscode` bez error
- [ ] `npm run build --workspace calm-plugins/vscode` (a závislosti podle root AGENTS.md)
- [ ] Žádný test nevolá síť
- [ ] Dokument 24: published Canvas docs aktualizované ve stejné změně
- [ ] Existující chování z tabulky Already in CALM Canvas v [README.md](README.md) zůstane
- [ ] F2/F3/F5 dokumenty nejsou v F1 diffu jako „hotovo napůl“ bez zadání

F1 je jedno PR. Rollout: rozšíření VS Code, cíl leden 2027. Feature flag jen tam, kde už existuje `calm.canvas.enabledFeatures`. Rollback = předchozí VSIX / revert commitu. Canvas po 24 otevírá custom editor; `workbench.editorAssociations` může vrátit text editor jako default.

## 9. Otevřené otázky a rizika

| # | Otázka / riziko | Závažnost | Owner | Status |
|---|---|---|---|---|
| 1 | DRI je Kamil Krninský. Cílový release F1 je leden 2027. | High | Kamil Krninský | Resolved |
| 2 | F1 jde jako jedno PR. | High | Kamil Krninský | Resolved |
| 3 | Dokument 24 landuje první. | High | Kamil Krninský | Resolved |
| 4 | Při rozporu platí anglický `07-containment-alt-drop.md`. Česká kopie se při implementaci nebere jako zdroj. | Medium | Kamil Krninský | Resolved |
| 5 | Při rozporu platí anglický `README.md`. Česká kopie se při implementaci nebere jako zdroj. | Low | Kamil Krninský | Resolved |
| 6 | Radial v F1 vynechat. ELK se do vscode nepřidá. Dagre ↓/→ zůstane. Mřížka z dokumentu 11 zůstane. | Medium | Kamil Krninský | Resolved |
| 7 | Document 24 mění undo z webview 50 kroků na `TextDocument`. Riziko regrese SyncCoordinator. | High | Kamil Krninský | Accepted |
| 8 | Schema guard může odmítnout pack klíč vztahu. Návrh 03 má fallback na core klíč + marker. | Medium | Kamil Krninský | Accepted |
| 9 | Extract undo nevrátí nový soubor. Uživatel musí vědět, že soubor zůstane. | Medium | Kamil Krninský | Accepted |
| 10 | Scan workspace (18, 23) musí mít cap a skip `node_modules`. | Medium | Kamil Krninský | Accepted |

## 10. Pořadí implementace, DoD a change log

F1 je jedno PR. Pořadí práce uvnitř PR: dokument 24 první, pak vztahy, pak zbytek podle závislostí.

1. **Vlna editoru:** 24 — custom editor, JSON toggle, `TextDocument` undo, drill jako vlastní záložka.
2. **Vlna vztahů:** 01 → 03 → 04 → 02 → 05 → 07.
3. **Vlna canvas editace:** 08 → 09 → 10 → 11 → 13.
4. **Vlna referencí a workspace:** 17 → 14 → 18 → 23 → 20.
5. **Vlna dokumentace a šablon:** 15 → 16 → 21.

14 otevírá cíl přes `openWith` z dokumentu 24. Dočasná cesta přes `vscode.open` se v F1 nepoužije.

**Definition of Done**

- [ ] Akceptace každého P0 řádku R1–R20
- [ ] Testy jmenované v návrzích F1
- [ ] Lint a build vscode workspace
- [ ] Žádná změna dokumentů F2/F3/F5, pokud to není nutné sdílené API
- [ ] Žádný fetch nemapované URL
- [ ] Žádná nová zkratka na obsazeném VS Code chordu

**Constraints / do not change**

- Neměnit CALM schema v `calm/` tohoto repozitáře.
- Nepřejmenovávat existující relationship id při otevření.
- Nezapisovat pack visual defaults při create ani při type change, pokud hodnota není uživatelská.
- Nepřidávat `.calmrj`, `calm.patterns.folders`, Mermaid import, canvas ADR overlay pro lokální `.md`.
- Drop-to-nest bez Alt zůstává. Studio plain-drag parenting sem nepatří.
- Alt+drag z 07 ignoruje výběr palety z 02.
- Ctrl+drag z 13 vyhraje nad Alt containmentem, když jsou obě klávesy.
- Držet `calm-plugins/vscode/AGENTS.md`.
- Při rozporu mezi `NN-*.md` a `*_cz.md` platí anglický soubor.
- F1 neměnit undo extractu tak, aby mazal nový soubor. Hláška po extractu říká, že soubor zůstane.
- Scan v dokumentech 18 a 23 má cap a přeskočí `node_modules`.
- V F1 nepřidávat Radial ani závislost `elkjs` do vscode.

**Change log**

| Date | Version | Author | Change |
|---|---|---|---|
| 2026-12-30 | 0.1 | TBD | První draft realizačního PRD pro fázi F1 |
| 2026-12-30 | 0.2 | TBD | Rozhodnutí: leden 2027, jedno PR, dokument 24 první, přednost angličtiny, akceptovaná rizika 7–10 |
| 2026-12-30 | 0.3 | Kamil Krninský | DRI je Kamil Krninský |
| 2026-12-30 | 0.4 | Kamil Krninský | Radial v F1 vynechán; ELK se do vscode nepřidá; mřížka kontejneru zůstává |
