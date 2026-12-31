# Vzhled vztahu z metadat a výchozích hodnot packu

## Problém / motivace

CalmStudio kreslí vztah stylem čáry, routingem, barvou tahu, barvou textu a volbou, kde sedí popis. Pack může ty hodnoty dodat, dokud je načtený. Do souboru se dostanou, až když je uživatel nastaví v panelu vlastností.

CALM Canvas už umí upravit styl čáry a routing. Nemá barvu čáry, barvu textu ani umístění popisu a nečte vizuální pole u typu vztahu z packu. Diagram, který v CalmStudio vypadá správně, se v Canvas otevře s výchozím tahem a popisem, který je vždy popisek.

## Současné chování

### CalmStudio

Commit `0d63adbe2` ukládá hodnoty uživatele. Commit `86c38cc6c` nechává styl čáry z packu mimo soubor a kreslí podle typu z packu.

| Položka | Umístění |
| --- | --- |
| Pořadí kreslení: uložená metadata, pak výchozí hodnota typu, pak solid / bezier / tooltip | `calm-studio/apps/studio/src/lib/relationships/relationshipAppearance.ts` (`resolveAppearance`) |
| Klíče | `line-style`, `routing`, `line-color`, `text-color`, `description-display` |
| Úprava uživatele zapíše klíč do `metadata` vztahu | `calm-studio/apps/studio/src/lib/properties/EdgeProperties.svelte` (`setAppearanceKey`) |
| Pole packu, při vytvoření se nezapisují | `extensions/calm-extension-pack.schema.json` (`relationshipTypeEntry`) a `calm-studio/packages/extensions/src/json/parsePack.ts` |
| Popis zůstává editovatelný, i když jsou vizuální ovládací prvky jen pro čtení | `7943dc975` odstranilo disabled binding na poli popisu |

Enumy: styl čáry `solid` \| `dashed` \| `dotted`; routing `bezier` \| `smoothstep` \| `straight`; zobrazení popisu `tooltip` \| `label`. Barvy jsou hex (`#rgb`, `#rrggbb` nebo `#rrggbbaa`).

### CALM Canvas

| Položka | Umístění |
| --- | --- |
| Styl čáry a routing, plus handle | `calm-plugins/vscode/src/webview/transforms/edge-metadata.ts` |
| Uloženo pod `metadata._style`, když hodnota není výchozí | `joinEdgeMetadata` |
| Starší soubory, které dávají `line-style` a `routing` vedle ostatních metadat, se pořád čtou | `splitEdgeMetadata` |
| Výběry ve vlastnostech | `calm-plugins/vscode/src/webview/panels/EdgeProperties.tsx` |
| Kreslení | `calm-plugins/vscode/src/webview/canvas/edges/TooltipEdge.tsx` |
| Parser packu končí po `typeId`, `label`, `description` a `calmCoreVariant` | `calm-plugins/vscode/src/packs/json/parsePack.ts` (`parseRelationship`) |
| Typ z packu nemá vizuální pole | `calm-diagram/src/packs/types.ts` (`RelationshipTypeEntry`) |

Canvas zapisuje `line-style` a `routing` pod `_style`, aby stejný soubor fungoval v CALM Hubu (issue Canvas, které `_style` zavedlo). CalmStudio zapisuje stejné názvy na začátek `metadata`. Kreslit se musí oba tvary.

## Navrhované chování

Uživatel nastaví styl čáry, routing, barvu čáry, barvu textu a zobrazení popisu na vybraném vztahu. Ovládací prvek ukazuje hodnotu, která se kreslí. Druhá nápověda ukazuje, jestli je ta hodnota uložená na vztahu, nebo pochází z packu.

Pořadí kreslení pro každý klíč:

1. Uložená hodnota na vztahu.
2. Odpovídající pole na povoleném typu vztahu z packu, když je pack načtený.
3. Solid, bezier a tooltip.

Nový vztah a změna typu tyto klíče nezapisují. Pack je kreslí, dokud uživatel jeden nenastaví. Vymazání pole odstraní uložený klíč a znovu se ukáže výchozí hodnota z packu.

`description-display: label` kreslí popis na čáru. `tooltip` ho kreslí jen když je ukazatel na čáře. Prázdný popis nekreslí nic.

Textové pole popisu zůstává zapnuté, kdykoli plátno umí editovat a uložený popis je řetězec nebo prázdný. Drill jen pro čtení vypne všechna pole, včetně popisu.

Barvy, které nesedí na hex vzor, se ignorují. Zůstane předchozí platná barva, barva z packu, nebo tah tématu.

## Plán implementace

Nechat `_style` jako hodnotu, kterou Canvas zapisuje. Ten tvar už Hub a Canvas sdílejí. Klíč CalmStudio na nejvyšší úrovni číst jako fallback; `splitEdgeMetadata` to už dělá pro `line-style` a `routing`.

1. Přidat volitelné `lineStyle`, `routing`, `lineColor`, `textColor` a `descriptionDisplay` do `RelationshipTypeEntry` v `calm-diagram/src/packs/types.ts`. Zkopírovat je v `parseRelationship` (`calm-plugins/vscode/src/packs/json/parsePack.ts`). Špatný enum nebo špatnou barvu odmítnout stávajícím seznamem chyb packu. Tyto klíče nedávat do `defaults.metadata`. Text schématu to už říká.
2. Rozšířit `STYLE_KEYS` v `edge-metadata.ts` o `line-color`, `text-color` a `description-display`. `splitEdgeMetadata` čte nejdřív `_style` a starší klíče na nejvyšší úrovni až potom. `joinEdgeMetadata` zapisuje jen klíče, které uživatel nastavil, a vynechává solid, bezier a tooltip. Když zapíše klíč do `_style`, smaže stejný klíč z nejvyšší úrovně, aby soubor z CalmStudio nedržel zastaralý override.
3. Přidat `resolveRelationshipAppearance` vedle `edge-metadata.ts`. Vstup jsou rozdělená pole a typ z packu. Výstup je pět kreslených hodnot a příznak u každého klíče „stored“ nebo „pack“.
4. Typ z packu párovat podle uloženého klíče typu vztahu, pak podle `metadata.<packId>.relationship` (viz [03-custom-and-options-relationships_cz.md](03-custom-and-options-relationships_cz.md)). Dokud ten marker neexistuje, párovat `calmVariant` na `typeId` nebo `calmCoreVariant`.
5. `TooltipEdge.tsx` použije vyřešený tah, dash array, druh cesty a viditelnost popisku. Chybějící barva nechá dnešní tah (`#94a3b8` pro interacts a vlastní typy, tah tématu pro connects).
6. `EdgeProperties.tsx` přidá vstupy barev a výběr description-display. Každý ovládací prvek volá `onEdgeUpdate` s uloženými poli. Prázdný řetězec klíč smaže. Textarea popisu se nemění.
7. `onConnect` v `App.tsx` pořád začíná v paměti od solid a bezier. Vizuální pole packu nekopíruje na data hrany, která `joinEdgeMetadata` zapíše.

Metadata ve tvaru pole zůstanou polem. Nová barva se zapisuje do objektu `_style`, stejně jako dnes styl čáry. Položka seznamu, která držela jen staré `line-style` na nejvyšší úrovni, zůstane díky současnému pravidlu prázdné položky.

`acceptEdit` (`src/webview/stores/schema-guard.ts`) musí přijmout dokument, jehož jediná nová data jsou `_style`. Přidat případ do `src/webview/transforms/canvas-output-schema.test.ts`.

### Okrajové případy

- Pack je vypnutý nebo chybí. Krok kreslení 2 se přeskočí. Uložené hodnoty pořád platí.
- Uživatel nastavil barvu stejnou jako barva packu. Uložit ji. Soubor barvu drží i po odebrání packu.
- `metadata` je seznam. Styl zůstane v `_style` na položce, která ho už drží, nebo na položce stylu, kterou writer už používá. Ostatní položky se nemění.
- Drill jen pro čtení. Ovládací prvky ukážou efektivní hodnoty a `onEdgeUpdate` nevolají.

## Akceptační kritéria a testy

- Vztah bez klíčů stylu a typ z packu `line-color: #a9e22c` kreslí tu barvu. Uložený soubor `line-color` nemá.
- Nastavení barvy ve vlastnostech zapíše `metadata._style.line-color` a soubor projde round-trip.
- Soubor z CalmStudio s `line-style: dotted` a `line-color` na nejvyšší úrovni kreslí obojí. Po změně routingu má soubor `_style` a nemá `line-style` ani `routing` na nejvyšší úrovni.
- `description-display: tooltip` schová popisek na plátně a popis ukáže při najetí. `label` ho ukáže na čáře.
- Text popisu jde upravit, dokud je dokument editovatelný.
- Neplatná barva v souboru nevyhodí výjimku a nenahradí platnou barvu z packu.
- Testy v `parsePack.test.ts`, `edge-metadata.test.ts`, test resolveru, render test `EdgeProperties` a `canvas-output-schema.test.ts`.

## Závislosti

Žádný dřívější návrh není potřeba. [02-relationship-palette_cz.md](02-relationship-palette_cz.md) a [04-relationship-identity-and-type-change_cz.md](04-relationship-identity-and-type-change_cz.md) na tomto pořadí kreslení závisí, aby zvolený typ mohl ukázat styl z packu, aniž by ho zapsal.
