# Vlastní typy vztahů a options

## Problém / motivace

CalmStudio umí nakreslit typ vztahu z extension packu a umí nakreslit vztah `options` jako jednu čáru na každé rozhodnutí. Typ, který plátno nepozná, v souboru zůstane. CALM Canvas nakreslí vlastní typ jen když JSON už má zdrojový uzel a cílový uzel. Vztah `options` se zachová a nikdy se nenakreslí. Uživatel z plátna nevytvoří ani jedno.

## Současné chování

### CalmStudio

Commity `0d63adbe2` a `86c38cc6c`. Backlog V17.

| Položka | Umístění |
| --- | --- |
| Seznam voleb: core varianty plus každý povolený vztah z packu, plus neznámý uložený klíč | `calm-studio/apps/studio/src/lib/relationships/relationshipTypeChoice.ts` |
| Typ z packu, jehož `calmCoreVariant` je `options`, nebo který variantu nemá, uložený jako tělo ve tvaru options pod tím type id | `optionsRelationship.ts`, `relationshipTypeForChoice` |
| Typ z packu s jinou core variantou uložený jako to core tělo, s `metadata.<packId>.relationship` nastaveným na type id | `relationshipVariantSync.ts` (`metadataForRelationshipChoice`) |
| Marker ArchiMate | `metadata.archimate.relationship` a `calm-core-variant` |
| Tělo options kreslené jako jedna čára z prvního uzlu do každého dalšího uzlu | `optionsPairs` |
| Tělo ve tvaru options se kreslí, i když klíč není `options` | `canvasVariantForRelationshipType` |
| Vztah, který plátno neumí nakreslit, v dokumentu zůstane | `isUndrawableRelationship`, `stores/projection.ts` |

### CALM Canvas

| Položka | Umístění |
| --- | --- |
| Vztah se kreslí, když je containment, interacts, nebo pár zdroj/cíl | `isDrawnOnCanvas` v `src/webview/transforms/calm-editor-transformer.ts` |
| Neznámý klíč zdroj/cíl se drží jako `calmVariant` | fallback v `src/webview/transforms/calm-parser.ts` |
| `options` se nekreslí; `flowToCalm` ho zkopíruje dál | `calm-editor-transformer.ts` |
| Výběr typu nabízí jen `connects`, `interacts` a aktuální typ | `EdgeProperties.tsx` |
| Napojení čáry na rozhodnutí options je zablokované | `isDecisionTarget` v `relationship-type.ts` |
| Schema guard odmítne zápis, po kterém platný dokument přestane platit | `src/webview/stores/schema-guard.ts` |

Publikované CALM meta-schéma povoluje jeden známý klíč uvnitř `relationship-type`. Klíč z packu je platný jen když ho schéma dokumentu povolí (standard packu, nebo schéma, které dovolí extra klíče). Canvas nesmí zapsat klíč, který `acceptEdit` odmítne, a nesmí zahodit klíč, který už v souboru je.

## Navrhované chování

Paleta ([02-relationship-palette_cz.md](02-relationship-palette_cz.md)) a výběr typu ve vlastnostech vypíšou:

- `connects`, `interacts`, `composed-of`, `deployed-in`, `options`
- každý typ vztahu každého povoleného packu
- klíč uložený na tomto vztahu, když v seznamu není

Vytvoření typu z packu:

- Když je `calmCoreVariant` `connects`, `interacts`, `composed-of` nebo `deployed-in`, zapsat ten core tvar. Nastavit `metadata.<packId>.relationship` na `typeId` z packu. Zkopírovat nevizuální `defaults.metadata` typu.
- Když je `calmCoreVariant` `options` nebo chybí, zapsat tělo ve tvaru options: jedno rozhodnutí, jehož `nodes` jsou zdroj a cíl. Dát přednost core klíči `options`, když schéma dokumentu klíč z packu odmítne. Když schéma klíč z packu přijme, zapsat klíč z packu, stejně jako CalmStudio.
- Nekopírovat `protocol` ani seznam členů na typ, jehož tvar takové pole nemá.

Kreslení:

- Hodnota ve tvaru options nakreslí jednu hranu React Flow na každý pár (první id do každého dalšího id). Hrany sdílejí `calmRelId`.
- Vlastní klíč zdroj/cíl nakreslí jednu hranu, stejně jako dnes.
- Containment se pořád kreslí jako kontejner, ne jako čára.
- Vztah, který se pořád nedá nakreslit, `flowToCalm` zkopíruje beze změny.

Změna typu je popsaná v [04-relationship-identity-and-type-change_cz.md](04-relationship-identity-and-type-change_cz.md). Tento dokument definuje uložený tvar a kreslení.

## Plán implementace

1. Přidat `relationshipTypeChoices(packs, currentKey)` v `src/webview/transforms/relationship-type.ts`, podle `relationshipTypeChoices` v CalmStudio. Seznam otestovat unit testem.
2. Vedle toho přidat `buildRelationshipTypeForVariant`. Vrací objekt `relationship-type` a patch metadat (`metadata.<packId>.relationship` a odstranění předchozího markeru packu).
3. Před `changeDocument` prohnat kandidátní dokument přes `acceptEdit`. Když se klíč z packu odmítne a core klíč se přijme, zapsat core klíč a nechat marker v metadatech. Když se odmítnou oba, nechat dokument beze změny a nastavit `rejectedEdit`.
4. Naučit `calm-parser.ts` rozbalit vztah ve tvaru options na hrany. Zapsat index rozhodnutí do dat hrany, aby pozdější zápis uměl pole znovu sestavit. Naučit `flowToCalm` to pole z těch hran znovu sestavit a zachovat pole rozhodnutí, která plátno needituje (`relationships` uvnitř rozhodnutí, extra vlastnosti rozhodnutí).
5. `isDrawnOnCanvas` vrací true pro vztah ve tvaru options, aby `flowToCalm` nezkopíroval originál znovu a neduplikoval ho.
6. `EdgeProperties.tsx` použije sdílený seznam voleb. Výběr typu zavolá builder z dokumentu 04.
7. Nechat `isDecisionTarget`, aby se čára connects nesloučila do rozhodnutí options stávajícím dialogem combine pro interacts/connects.

### Okrajové případy

- Options s jedním uzlem, nebo s id uzlu, které v dokumentu není, pro ten pár nic nenakreslí a JSON pořád projde round-trip.
- Dvě rozhodnutí v jednom vztahu nakreslí dvě sady čar. Hover ([05-relationship-hover_cz.md](05-relationship-hover_cz.md)) rozsvítí jednu čáru.
- Smazání jedné nakreslené čáry odstraní ten cíl z `nodes`, když zbývají víc než dvě id. Smazání poslední čáry odstraní vztah. Toky přepojit stávajícím helperem `repointFlows`, když id vztahu zmizí.
- Pole `metadata` dostane marker packu na první objekt, stejně jako dnes `CustomMetadata` přidává pole. Pole nepřevádět na objekt.
- Dokument, který už schématu nevyhovuje, si vlastní klíč nechá i při nesouvisející úpravě (`acceptEdit` už úpravy neplatného dokumentu povoluje).

## Akceptační kritéria a testy

- Typ z packu s `calmCoreVariant: connects` vytvoří `relationship-type.connects` a `metadata.<packId>.relationship`.
- Typ z packu s `calmCoreVariant: options` vytvoří tělo options. Proti stock meta-schématu je klíč `options`. Proti fixture schématu, které klíč z packu povolí, je klíč id packu.
- Vztah options s uzly `[a, b, c]` ukáže dvě čáry, `a→b` a `a→c`, a uložení zapíše stejná tři id.
- Vlastní vztah zdroj/cíl, který byl v souboru, v souboru zůstane i po přesunu nesouvisejícího uzlu.
- Výběr typu obsahuje neznámý uložený klíč.
- Testy v `relationship-type.test.ts`, `calm-parser.test.ts`, `relationship-roundtrip.test.ts` a `canvas-output-schema.test.ts`.

## Závislosti

Dokument 01 (vzhled se tady nezapisuje). Dokument 02 (paleta volá tento builder). Dokument 04 (změna typu a id) by měl přijít ve stejné změně nebo hned potom, protože výběr a cesta vytvoření sdílejí builder.
