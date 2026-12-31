# Containment Alt+tažením a vztah kontejneru

## Problém / motivace

CalmStudio vytváří a odstraňuje `composed-of` a `deployed-in` Alt+tažením uzlu a umí otevřít skrytý vztah z hlavičky kontejneru. CALM Canvas ty vztahy už kreslí jako vnoření a při zápisu už slučuje členy jednoho kontejneru a jednoho typu. Gesto a ovládací prvek v hlavičce chybí, takže uživatel zvyklý na plátno Studia nemůže uzel vnořit bez dropu a pak panelu vlastností.

## Současné chování

### CalmStudio

Backlog V6 a V7. Commit `0039d9335`. V18 opravilo Alt+tažení tak, že se vztah opravdu zapíše.

| Položka | Umístění |
| --- | --- |
| Při načtení jeden vztah na variantu a kontejner; první `unique-id` zůstane; `nodes` je sjednocení | `calm-studio/apps/studio/src/lib/stores/mergeContainmentRelationships.ts` |
| Na plátně skryté; rodič je kontejner | `calm-studio/apps/studio/src/lib/canvas/containment.ts` |
| Ikona v hlavičce vypíše vztahy a jeden vybere pro panel vlastností | `canvas/nodes/ContainerRelIcon.svelte` |
| Obyčejné tažení rodiče nenastaví | `CalmCanvas.svelte` vrátí automatické parentování Svelte Flow |
| Alt+tažení na uzel z něj udělá kontejner | `handleNodeDragStop`, `eventHasAlt` |
| První containment na tom rodiči se zeptá na `composed-of` nebo `deployed-in`; volba se pamatuje na kontejner | `ContainmentTypeDialog.svelte`, `containmentLastUsed.ts` |
| Pozdější Alt+drop přidá uzel do existujícího vztahu toho typu | `setContainmentMembers` |
| Alt+tažení ven uzel ze vztahu odstraní | `extractChildFromParent` |

### CALM Canvas

| Položka | Umístění |
| --- | --- |
| Parser nastaví rodiče každému členovi každého containment vztahu, takže dva vztahy pro jeden kontejner se už kreslí jako jeden kontejner | `calm-parser.ts` (smyčka, která plní `containments`) |
| Writer nechá každý existující vztah a členy, kteří v tom kontejneru pořád jsou. Dva vztahy `composed-of` pro stejný kontejner nesloučí do jednoho | `flowToCalm` v `calm-editor-transformer.ts` |
| Noví členové se připojí k prvnímu vztahu toho typu pro kontejner | `src/webview/transforms/containment-membership.ts` a smyčka `byVariant` v `flowToCalm` |
| Shift při tažení vybere druhý typ | `App.tsx` `handleNodeDrag` / `handleNodeDragStop` |
| Obyčejný uzel se může stát kontejnerem (aspoň 400 na 300) | `makeContainment` |
| Actory nejsou cíle; kontejner nebo uzel, který už má rodiče, se při dropu nestane dítětem | `handleNodeDragStop` |
| Odebrání z kontejneru | `MembershipField.tsx` a `unparentDrawing` v `canvas-edits.ts`. Webview uzel vyjme i na `Ctrl+Shift+U` / `Cmd+Shift+U` (`App.tsx`). Na Windows a macOS je ta zkratka Show Output. |
| Prázdný kontejner zapsaný na `_layout.container`, dokud nemá člena | `calm-editor-transformer.ts` |

Shift je zároveň klávesa vícenásobného výběru (`selectionKeyCode="Shift"`). Nedávat Shiftu třetí význam. `Ctrl+Shift+U` nevázat.

## Navrhované chování

Alt+tažení je extra gesto. Shift+tažení nechá dnešní přepnutí typu a dnešní výběr rámečkem.

- Alt+tažení uzlu na jiný uzel udělá z cíle kontejner. Když ten kontejner ještě nemá containment vztah, dialog se zeptá na `composed-of` nebo `deployed-in`. Dialog zůstane otevřený, dokud uživatel nevybere, nezruší, nebo nestiskne Escape. Cancel nechá oba uzly nevnořené. Volba se pro ten kontejner pamatuje po session (klíč `sessionStorage` `calm-canvas.containment.<containerId>`).
- Když ten kontejner už typ containmentu má, Alt+drop přidá uzel do toho vztahu. Znovu se neptá.
- Alt+tažení dítěte ven z rodiče ho z toho vztahu odstraní. Rodič zůstane kontejnerem, když zbývají další členové. Když to byl poslední člen, rodič se stane obyčejným uzlem, pokud ho `_layout` pořád neoznačuje jako kontejner, který uživatel nevyčistil.
- Výjimka z kontejneru zůstane na Alt+tažení ven a na poli Membership ve vlastnostech. Handler webview pro `Ctrl+Shift+U` sundat. Výchozí zkratku pro tu kombinaci nepřidávat.
- Drop bez Altu nechá dnešní chování parent-on-drop. Tento návrh drop-to-nest neodstraňuje. Studio obyčejné tažení s parentováním vypnulo, protože to Svelte Flow dělalo omylem. Canvas to dělá záměrně.
- Volba containmentu v paletě ([02-relationship-palette_cz.md](02-relationship-palette_cz.md)) pořád vnoří při obyčejném tažení a dialog Altu nepoužije.
- Hlavička kontejneru ukáže ovládací prvek, který vybere skrytý vztah a otevře pro něj `EdgeProperties`. Když existují obě varianty, ovládací prvek vypíše obě. Výběr jedné ukáže id, popis a metadata toho vztahu. Čára zůstane skrytá.

Otevření souboru se dvěma vztahy `composed-of` pro stejný kontejner už ukáže každého člena (parser nastaví rodiče každému vypsanému dítěti). Soubor pořád drží oba vztahy. Soubor se nepřepíše, dokud uživatel nezmění členství toho kontejneru. Ta úprava zapíše jeden vztah, nechá první `unique-id`, sjednotí `nodes` a nechá popis, metadata a controls z prvního vztahu. Přesun nesouvisejícího uzlu nechá oba vztahy v souboru.

## Plán implementace

1. V `handleNodeDragStop`, když je nastavené `event.altKey`, přeskočit přepnutí typu Shiftem. Když uzel opustil rodiče, zavolat `unparentDrawing`. Když je ukazatel nad legálním cílem, zavolat `makeContainment` se zvoleným typem.
2. Přidat `ContainmentTypeDialog` jako povrch `modal` na funkci `containment-gestures`, nebo jako malou komponentu vykreslenou z `App.tsx` vedle `RelationshipPrompt`. Dát přednost funkci. Dialog má dvě tlačítka a Cancel. Klik na pozadí nic neudělá.
3. Poslední typ na id kontejneru pamatovat v `sessionStorage`. Když už vztah existuje, dialog přeskočit a použít ten typ.
4. Přidat tlačítko v hlavičce na komponentu uzlu kontejneru (renderer kontejneru React Flow pod `src/webview/canvas/nodes/`). Nastaví `selectedEdgeId` na syntetický výběr `{ calmRelId, variant }` uložený ve store plátna a smaže `selectedNodeId`. `EdgeProperties` už klíčuje podle vybrané hrany; sestavit dočasnou hranu ze vztahu, když hrana React Flow neexistuje. Úpravy jdou přes `onEdgeUpdate` a `flowToCalm`.
5. Parser už nastaví rodiče každému členovi. Nepřidávat druhé sloučení pohledu. V `flowToCalm`, když uživatel upraví členství toho kontejneru, zapsat sloučený vztah (první id, sjednocení uzlů, ostatní pole prvního vztahu) a pozdější id vynechat. Do té úpravy nechat oba vztahy v souboru. Přidat regresní test, že přesun nesouvisejícího uzlu nesloučí a nezmění pole vztahů v souboru.
6. Znovu použít `containment-membership.ts` pro „který vztah tohoto člena přijme“.
7. Sundat handler `Ctrl+Shift+U` v `App.tsx`. Membership a Alt+tažení ven zůstanou.

### Okrajové případy

- Alt+tažení na actor, na potomka, nebo na druhé kreslení stejného uzlu: odmítnout, stejně jako dnes.
- Alt+tažení kontejneru do jiného kontejneru: odmítnout, v souladu s dnešním pravidlem, že se kontejner při dropu nestane dítětem.
- Dialog se otevře a uživatel stiskne Ctrl+Z. Tažení ještě není commitnuté, takže undo se nemění.
- Obě varianty už uzel vypisují (`both` v `containment-membership.ts`). Alt+tažení ven ho odstraní z varianty, která se kreslí. Pole členství ve vlastnostech zůstává cestou, jak opustit druhou variantu.
- Drill jen pro čtení Alt ignoruje.

## Akceptační kritéria a testy

- Alt+tažení `worker` na `platform` bez existujícího containmentu otevře dialog. Volba `composed-of` zapíše jeden vztah, jehož `nodes` je `["worker"]`.
- Druhé Alt+tažení na ten kontejner uzel přidá a dialog neotevře.
- Alt+tažení posledního dítěte ven vztah odstraní.
- `Ctrl+Shift+U` na canvasu uzel z kontejneru nevyjme. Show Output zůstane dostupné.
- Shift+tažení pořád přepne typ a pořád vybírá rámečkem. Test drží Shift bez Altu a ověří starou třídu `calm-drop-composed-of` / `calm-drop-deployed-in`.
- Dva uložené vztahy `composed-of` pro jeden kontejner vykreslí každého člena. Uložení po změně členství zapíše jeden vztah a první id. Uložení po přesunu jiného uzlu nechá oba vztahy v souboru.
- Ovládací prvek v hlavičce otevře vlastnosti skrytého vztahu a úprava jeho popisu projde round-trip.
- Testy v `containment-membership.test.ts`, test tažení v `App` a `canvas-output-schema.test.ts`.

## Závislosti

Pro gesto žádné. Editor vlastností z hlavičky je užitečnější po [08-schema-metadata-editor_cz.md](08-schema-metadata-editor_cz.md). Vnoření z palety v dokumentu 02 tento dialog otevírat nesmí.
