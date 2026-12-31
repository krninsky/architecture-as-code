# Typ vztahu v paletě

## Problém / motivace

V CalmStudio uživatel vybere typ vztahu v paletě. Další tažení z uzlu na uzel vytvoří ten typ, včetně typu containmentu, který cíl vnoří. CALM Canvas vždy vytvoří `connects`, nebo `interacts`, když je zdroj actor. Seznam vztahů z packu se načte a nikdy se nenabídne.

## Současné chování

### CalmStudio

Commit `86c38cc6c`. Backlog V20 v `calm-studio/docs/BBR.MD`.

| Položka | Umístění |
| --- | --- |
| Sekce palety **Relationships**, jedna skupina na každý povolený pack, který má typy vztahů | `calm-studio/apps/studio/src/lib/palette/NodePalette.svelte` |
| Výběr v rámci session | `calm-studio/apps/studio/src/lib/palette/drawRelationshipType.svelte.ts` |
| Výchozí hodnota, když nic není vybrané | `connects` (`canvas/edgeTypes.ts`, `DEFAULT_EDGE_TYPE`) |
| Tažení vytvoří vybraný typ | `handleConnect` v `calm-studio/apps/studio/src/lib/canvas/CalmCanvas.svelte` |
| `composed-of` nebo `deployed-in` vnoří a schová čáru | stejný handler, s `canvas/containment.ts` |
| Vnoření Alt+tažením výběr v paletě nemění | `handleNodeDragStop` |

Volba platí po celou session. Do souboru se nezapisuje. Nadpis sekce ukazuje vybraný popisek.

### CALM Canvas

| Položka | Umístění |
| --- | --- |
| Paleta vypisuje jen kontejnery a uzly z packu | `calm-plugins/vscode/src/webview/panels/NodePalette.tsx` |
| Nová čára | `onConnect` v `calm-plugins/vscode/src/webview/App.tsx` |
| Varianta | `interacts`, když `isActor(source)`, jinak `connects` |
| Vztahy z packu se parsují a při kreslení se nepoužijí | `PackDefinition.relationships` z `parsePack.ts` |
| `relationshipDefaults.metadata` z packu se naparsuje na pack a na novou čáru se nikdy nezkopíruje | `parsePack.ts` (`relationshipDefaults`); `onConnect` v `App.tsx` |
| Přetažený uzel z packu už kopíruje `defaults.metadata` | drop handler v `App.tsx` (`resolvePackNode`) |
| Slot funkce palety | hodnota `CanvasFeatureSlot` `palette`; `NodePalette` vykresluje `renderFeatureContent` |

## Navrhované chování

Pod sekcemi uzlů paleta ukáže **Relationships**. Každý povolený pack, který má aspoň jeden typ vztahu, je skupina. Pack bez nich se vynechá. Skupina použije popisek a barvu packu na řádku, stejně jako sekce uzlů.

Klik vybere ten typ do konce session webview. Nadpis sekce ukáže jeho popisek. Dokud uživatel neklikne, tažení kreslí `connects`, s výjimkou stávajícího pravidla pro actor: tažení z actoru pořád kreslí `interacts`, když je v paletě vybraný výchozí `connects`. Explicitní klik na `connects` nebo `interacts` tu výchozí hodnotu pro další tažení přebije.

Další tažení z uzlu na uzel:

- Nakreslí čáru vybrané core varianty (`connects` nebo `interacts`), s vizuálními výchozími hodnotami z packu podle [01-relationship-appearance_cz.md](01-relationship-appearance_cz.md) jen v paměti.
- U `composed-of` nebo `deployed-in` vnoří cíl do zdroje stejným zápisem containmentu jako drop do kontejneru. Čára se neuloží. Alt+tažení z [07-containment-alt-drop_cz.md](07-containment-alt-drop_cz.md) zůstává, jak je tam popsané, a tento výběr nečte.
- U typu z packu se řídí [03-custom-and-options-relationships_cz.md](03-custom-and-options-relationships_cz.md).

Hledání v paletě filtruje řádky vztahů stejným dotazem jako uzly. Drill jen pro čtení sekci schová, nebo klik a tažení ignoruje. Výběr přežije reload souboru ve stejném panelu a smaže se, když se panel zavře.

Po uložení a znovuotevření ovládací prvek typu ve vlastnostech ukáže uložený typ, včetně typu z packu zapsaného jako `metadata.<packId>.relationship`. Samotný výběr v paletě se ze souboru neobnoví.

## Plán implementace

1. Přidat `drawRelationshipTypeId: string | null` do `useCanvasStore` v `src/webview/stores/canvas-store.ts`. `null` znamená výchozí hodnotu. Nedávat to do dokumentu ani do historie undo.
2. Přidat funkci `src/webview/features/relationship-draw/feature.ts` s povrchem `palette`. Povrch čte `getAllPacks()` po změně `packRevision`, přeskočí packy s prázdným seznamem `relationships` a při kliku zapíše store. `calm.packs.enabled` dodržet stejně jako `NodePalette`.
3. V `App.tsx` `onConnect` přečíst store dřív, než se zvolí `interacts` nebo `connects`.
   - Vybraný core typ čáry: předat tu variantu do stávajícího volání `drawn(...)`. Nechat kontrolu duplicitního konce a self-check u interacts.
   - Vybrané `composed-of` nebo `deployed-in`: nevolat `addEdge`. Zavolat cestu containmentu, kterou už používá `makeContainment` / `handleNodeDragStop`, se zdrojem jako kontejnerem a cílem jako členem. Když je cíl actor, odmítnout, stejně jako se dnes odmítá drop na actor.
   - Vybraný typ z packu: předat builderu z dokumentu 03. Dokud ten dokument není hotový, typ z packu s `calmCoreVariant` `connects` nebo `interacts` kreslí tu core variantu a id packu nezapisuje.
4. Zkopírovat nevizuální `relationshipDefaults.metadata` a `defaults.metadata` typu na nový vztah. Loader packu už `relationshipDefaults` ukládá (`parsePack.ts`). Znovu to nekopírovat ze souboru packu. Přeskočit pět klíčů vzhledu. Pravidlo ke zkopírování je `scaffoldRelationshipMetadata` v `calm-studio/packages/extensions/src/metadata/scaffoldMetadata.ts`. Cesta dropu uzlu už kopíruje `defaults.metadata` uzlu; tu myšlenku znovu použít a drop uzlu neměnit.
5. `<select>` vlastností v `EdgeProperties.tsx` vypíše stejné volby jako paleta, plus typ už uložený, když v seznamu není. Jeho změna je dokument 04. Tento dokument jen naplní seznam, aby paleta a panel seděly.
6. Žádná nová zpráva rozšíření. Packy už přicházejí se `packsLoaded`.

### Okrajové případy

- Druhá čára mezi stejnými handle se u typů čáry pořád odmítá.
- Výběr containmentu, jehož cíl už je v tom kontejneru, nepřidá druhé členství.
- Kontejner se nemůže stát potomkem vlastního potomka. Znovu použít kontrolu v `handleNodeDragStop`.
- Pack `internal` zůstává skrytý.

## Akceptační kritéria a testy

- Bez výběru tažení mezi dvěma systémy zapíše `relationship-type.connects`. Tažení z actoru zapíše `interacts`.
- Po kliku na variantu `connects` z packu další tažení zapíše `connects`, i když je zdroj actor.
- Klik na `composed-of` a následné tažení vnoří cíl a zapíše jeden vztah `composed-of`. Soubor nemá navíc id hrany.
- Uložený soubor neobsahuje `line-color` ani ostatní klíče vzhledu, když je uživatel nenastavil.
- Reload packů výběr nesmaže, pokud to id typu nezmizelo. Chybějící typ spadne na výchozí hodnotu.
- Testy v `App.relationships.test.tsx` a test funkce pro povrch palety. Rozšířit `canvas-output-schema.test.ts` o vytvoření containmentu a vytvoření čáry.

## Závislosti

Dokument 01 kvůli kreslení z packu. Dokument 03 kvůli typům z packu, které nejsou core čára. Dokument 04 kvůli tomu, co zapisuje výběr ve vlastnostech. Dokument 07 musí dál fungovat, když je v paletě vybraný typ containmentu: Alt+tažení výběr v paletě ignoruje.
