# Zarovnání vícenásobného výběru

## Problém / motivace

CalmStudio umí srovnat několik vybraných uzlů, dát jim stejnou velikost a rozmístit je rovnoměrně. CALM Canvas umí vybrat několik uzlů se Shiftem a umí je přesunout. Nástroje zarovnání nemá, takže ručně uspořádaný diagram zůstane nerovný, pokud uživatel nespustí celý auto-layout, který přesune každý uzel.

## Současné chování

### CalmStudio

Backlog V10 a V11. `calm-studio/apps/studio/src/lib/canvas/selectionAlign.ts` (`alignBoxes`) a toolbar v `CalmCanvas.svelte`.

Při dvou a více vybraných uzlech může uživatel zarovnat vlevo, vpravo, na střed vodorovně, nahoru, dolů nebo na střed svisle; rozmístit vodorovně nebo svisle; a nastavit stejnou šířku, stejnou výšku, nebo obojí. Vybraný kontejner se dá uspořádat i jako tabulka. Ta akce je popsaná v [11-radial-and-grid-layout_cz.md](11-radial-and-grid-layout_cz.md).

Samotný výběr: tažení na prázdném plátně panuje; tažení vybraného uzlu přesune skupinu; Shift+klik a Shift+rámeček přepínají členství. Přepínač Select/Pan není.

### CALM Canvas

`App.tsx` nastavuje `selectionKeyCode="Shift"`. Panel vlastností sleduje jeden uzel nebo jednu hranu. Copy a paste kopírují jeden uzel (`pastedNode` v `canvas-edits.ts`). Pozice se ukládají přes `metadata._layout`, když se pohne jakýkoli uzel (`applyCanvasEdit`).

Shift při tažení uzlu je zároveň přepnutí typu containmentu ([07-containment-alt-drop_cz.md](07-containment-alt-drop_cz.md)). Zarovnání Shift brát nesmí.

## Navrhované chování

Když jsou vybrané dva a více uzlů, toolbar ukáže akce zarovnání:

| Akce | Výsledek |
| --- | --- |
| Zarovnat vlevo, vpravo, nahoru, dolů | Společná hrana |
| Na střed vodorovně, na střed svisle | Společný střed |
| Rozmístit vodorovně, rozmístit svisle | Stejné mezery mezi vnější dvojicí; potřebuje tři a více uzlů |
| Stejná šířka, stejná výška, stejná velikost | Použít velikost prvního vybraného uzlu |

Uživatel může zarovnat i z výběru. Jeden krok undo aktualizuje pozice a velikosti, a tím i `_layout`. Uzly uvnitř kontejneru se hýbou v souřadnicích rodiče, aby v tom rodiči zůstaly. Výběr, který míchá kontejner a uzel mimo něj, zarovná jen boxy na nejvyšší úrovni; děti se hýbou s rodičem.

Distribute je vypnuté pro méně než tři uzly. Same-size je vypnuté při drillu jen pro čtení. Jeden vybraný uzel akce neukáže.

Arrange-to-table zůstává v dokumentu 11, aby algoritmy layoutu žily na jednom místě.

## Plán implementace

1. Funkce `src/webview/features/align-selection/feature.ts` s akcemi toolbaru (`group: 'layout'`, `order` za stávajícími tlačítky layoutu). `visibleWhen` kontroluje `selectedNodeIds.length >= 2`. React Flow ukládá vícenásobný výběr na uzlech (`node.selected`). Funkce čte `runtime.nodes`, ne `runtime.selectedNode`, protože to pole je jeden uzel.
2. Dát `alignBoxes` do `src/webview/features/align-selection/align.ts`, čistá funkce `{ id, x, y, width, height }`. Převést případy z `selectionAlign.ts`.
3. Výsledek aplikovat přes `runtime.setNodes`, pak `runtime.emitChange(true)`, aby jeden `canvasChanged` zapsal `_layout`. Nevolat `handleLayout`.
4. Když výběr obsahuje uzly s různými rodiči, zarovnat jen uzly, které sdílejí rodiče prvního vybraného uzlu, a ostatní nechat na místě. Ukázat to v title tlačítka.
5. Stejná šířka a výška aktualizují `style.width` a `style.height` uzlu, které plátno už ukládá do `_layout.w` a `_layout.h`.

### Okrajové případy

- Připnutý nebo zamčený uzel Canvas nezná. Všechny vybrané uzly se pohnou.
- Distribute s překrývajícími se uzly pořád běží; neodmítá.
- Schéma, které `_layout` odmítne, použije stávající cestu `unchecked-layout.ts`. Zarovnání pořád změní pozice v paměti a nastaví `layoutNotSaved`.
- Drill jen pro čtení akce schová.

## Akceptační kritéria a testy

- Tři uzly na různých pozicích x se zarovnají na levé x prvního a nechají si y.
- Distribute vodorovně na třech uzlech dá stejné mezery a nechá vnější hrany.
- Same size zkopíruje šířku a výšku z prvního uzlu.
- Zapsané `_layout` sedí s novými boxy a jedno undo obnoví předchozí boxy.
- Výběr jednoho uzlu akce neukáže.
- Testy v `align.test.ts` pro každou akci, včetně smíšených rodičů.

## Závislosti

Žádné. Dokument 11 přidá akci tabulky vedle těchto tlačítek. Dokument 07 musí nechat Shift+tažení jako přepnutí containmentu; zarovnání modifikátor nepoužívá.
