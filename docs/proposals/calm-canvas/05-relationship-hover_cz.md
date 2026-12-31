# Zvýraznění vztahu při najetí

## Problém / motivace

CalmStudio rozsvítí vztah pod ukazatelem a oba uzly na jeho koncích, takže hustý diagram zůstane čitelný. Zvýraznění je jen kreslení. CALM Canvas při najetí změní tah čáry a ukáže tooltip. Koncové uzly se nemění a vztah options se zatím nekreslí jako samostatné čáry.

## Současné chování

### CalmStudio

Commit `86c38cc6c` (backlog V19).

| Položka | Umístění |
| --- | --- |
| Modrý rozmazaný tah na čáře (`#2563eb`, široké rozmazání a těsné rozmazání) | `calm-studio/apps/studio/src/lib/canvas/edges/RelationshipHoverGlow.svelte` |
| Stejný modrý drop-shadow na obou koncových uzlech (`calm-rel-hover`) | `relationshipHover.ts`, `relationshipHover.svelte.ts`, CSS na konci `CalmCanvas.svelte` |
| Odchod ukazatele zvýraznění smaže | `clearRelationshipHover` |
| Vztah options rozsvítí jen čáru pod ukazatelem a její dva konce | `OptionsEdge.svelte` |
| Skrytý containment vztah nemá čáru, takže se nerozsvítí | žádný cíl pro hover |

Výběr, uložená barva a dokument zůstanou, jak byly.

### CALM Canvas

`TooltipEdge.tsx` používá širokou průhlednou cestu pro hit testing. Hover nastaví tah na `theme.link`. Výběr nastaví `theme.focus` a šířku 3. Pro hover vztahu není žádná třída uzlu.

## Navrhované chování

Dokud je ukazatel na nakreslené čáře vztahu:

- Ta čára ukáže modrou záři (`#2563eb`) navíc ke svému uloženému tahu nebo tahu z packu.
- Oba koncové uzly ukážou stejný modrý vnější stín.
- Vztah options rozsvítí jeden segment a dva uzly toho segmentu ([03-custom-and-options-relationships_cz.md](03-custom-and-options-relationships_cz.md)).
- Odchod ukazatele z čáry záři odstraní ve stejném snímku.

Záře čáru nevybere, nezmění `metadata` a nepushne undo. Vybraná čára si nechá tah výběru; záře je extra stín. Containment vztah, který se nekreslí jako čára, nezáří. Drill jen pro čtení záři pořád ukáže.

## Plán implementace

1. Přidat stav `relationshipHover` v `src/webview/stores/canvas-store.ts`: `{ edgeId, sourceId, targetId } | null`. Je to stav pohledu. `changeDocument` a undo ho ignorují.
2. V `TooltipEdge.tsx` `onMouseEnter` nastaví ten stav ze zdroje, cíle a id hrany. `onMouseLeave` ho smaže, když uložené id hrany pořád sedí. Dětský tooltip stav smazat nesmí (zkontrolovat `relatedTarget`).
3. Přidat SVG cestu záře v hraně, vykreslenou jen když id hoveru sedí. Nenahrazovat tah, který vyřešil [01-relationship-appearance_cz.md](01-relationship-appearance_cz.md).
4. Přidat třídu `calm-rel-hover` na wrapper uzlu, když je id uzlu zdroj nebo cíl hoveru. Nastylovat ji v CSS webview drop-shadowem. Třída je dekorace `transformCanvas` z funkce `src/webview/features/relationship-hover/feature.ts`, nebo třída aplikovaná v `App.tsx`, kde se třídy uzlů už slučují. Dát přednost funkci, aby jádro plátna zůstalo bez kreslení. `transformCanvas` funkce vrací uzly a hrany se třídou a CALM nezapisuje.
5. Komponenta hrany pořád potřebuje mouse handlery. Předat setter store do dat hrany, nebo volat store z hrany. Hrany už čtou svá data v `TooltipEdge.tsx`; přímé volání store sedí s ostatními panely.
6. Až přijdou hrany options, každý segment má vlastní id React Flow a stejné `calmRelId`. Hover použije id React Flow, takže se rozsvítí jeden segment.

### Okrajové případy

- Ukazatel přejde z čáry na koncový uzel. Záře zmizí, protože uzel není čára. To sedí se Studiem.
- Dvě čáry sdílejí uzel. Rozsvítí se jen konce čáry pod ukazatelem. Sdílený uzel se rozsvítí jednou.
- Rychlý odchod během re-renderu nesmí nechat zaseknutou třídu. Třídu vázat na store, ne na lokální příznak v uzlu.

## Akceptační kritéria a testy

- Najetí na čáru connects přidá třídu záře té hraně a oběma id uzlů. Odchod ji odstraní.
- Text dokumentu se nezmění (ověřit `doc.text` v testu komponenty).
- Stav výběru se nezmění.
- Tečkovaná nebo barevná čára si pod září nechá dash i barvu.
- Unit test reduceru hoveru: enter, leave a enter na druhé hraně.
- React test na `TooltipEdge`, pokud harness hrany už vykresluje; jinak testovat store a funkci třídy.

## Závislosti

Žádné. Segmenty options použijí stejný hover, jakmile je dokument 03 nakreslí. Barvy vzhledu z dokumentu 01 musí zůstat viditelné pod září.
