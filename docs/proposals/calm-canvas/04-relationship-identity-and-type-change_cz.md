# Id vztahů a změny typu

## Problém / motivace

CalmStudio přidělí novému vztahu id z jeho konců a typu a odmítne uložit id, které vygenerovalo plátno. Změna typu v jednom kroku upraví `relationship-type`, kreslení a metadata, která k typu patří. Popis zůstane.

CALM Canvas přiděluje `rel-<timestamp>`. Výběr typu přepíná jen mezi `connects` a `interacts` a metadata vázaná na typ nenahrazuje. Čára, která ve starším souboru Studia začala jako id Svelte Flow `xy-edge`, zůstane, jak je, což je i to, co Studio při otevření dělá.

## Současné chování

### CalmStudio

Backlog V18. Helper id přibyl s prací na vztazích v `86c38cc6c`. Náhrada metadat vázaných na typ je `replaceTypeBoundMetadata` v `calm-studio/apps/studio/src/lib/relationships/relationshipTypeChoice.ts`.

| Položka | Umístění |
| --- | --- |
| Základní id slug `{source}-{type}-{target}`, pak `-2`, `-3`, … | `calm-studio/apps/studio/src/lib/relationships/relationshipId.ts` (`allocateRelationshipId`) |
| Pravidlo slugu | `calm-studio/apps/studio/src/lib/project/naming.ts` (`normalizeSlug`) |
| `xy-edge…` se neukládá; existující id se při otevření nepřejmenovávají | `storedRelationshipIdFromEdge`, `isFlowGeneratedEdgeId` |
| `naming.patterns` je šablona cesty k souboru, ne šablona id | komentář v `relationshipId.ts` |
| Změna typu přepíše typ, kreslení (čára nebo kontejner) a metadata vázaná na typ | handler typu v `EdgeProperties.svelte` a `changeEdgeType` v `CalmCanvas.svelte` |
| Popis a nesouvisející metadata zůstanou | `replaceTypeBoundMetadata` |

Klíče vázané na typ jsou `defaults.metadata` předchozího a dalšího typu z packu, klíče vzhledu, když se rovnají vizuální výchozí hodnotě předchozího typu, a marker packu (`metadata.<packId>.relationship`, `calm-core-variant`). Klíč, který měl jen předchozí typ, se odstraní. Uložená hodnota vzhledu, která se od předchozí výchozí hodnoty liší, zůstane, takže barva uživatele změnu typu přežije.

### CALM Canvas

| Položka | Umístění |
| --- | --- |
| Nové id `rel-${Date.now()}`, pak `-2`, … dokud se id vyskytuje v hranách nebo v textu souboru | `newRelationshipId` v `src/webview/transforms/relationship-type.ts` |
| Nová id musí sedět na `a-z`, `0-9` a `-` a musí být v souboru unikátní | `calm-plugins/vscode/AGENTS.md`, `src/core/ids.ts` |
| Změna typu | `changeType` v `relationship-type.ts`; `onEdgeUpdate` v `App.tsx`, když `field === 'calmVariant'` |
| Dialog join / swap u interacts | `RelationshipPrompt.tsx`, `combineCandidates` |
| Id containmentu | `containment-<containerId>` v `calm-editor-transformer.ts` |

## Navrhované chování

Vztah vytvořený tažením použije `allocateRelationshipId`: slug `{source}-{type}-{target}` malými písmeny, se znaky mimo `a-z`, `0-9` a `-` odstraněnými. Prázdný slug se stane `relationship`. Když už to id v dokumentu nebo na hraně je, připojit `-2`, `-3` a dál.

Tato id zůstanou, jak jsou uložená:

- jakékoli id už v souboru, včetně `rel-<timestamp>` a `xy-edge…`
- id containmentu, které už transformer vyrobil (`containment-…`)

`naming.patterns` z projektu CalmStudio se nečte.

Změna typu ve výběru vlastností nebo z kontextového menu na plátně udělá v jednom kroku undo všechno následující:

- zapíše `relationship-type` z [03-custom-and-options-relationships_cz.md](03-custom-and-options-relationships_cz.md)
- přepne kreslení mezi čárou a kontejnerem, když se core varianta změní na nebo z `composed-of` nebo `deployed-in`
- nahradí metadata vázaná na typ stejně jako CalmStudio
- nechá `description`
- zahodí `protocol`, když nový typ není `connects` ani `interacts`
- nezapíše klíče vzhledu, které byly jen výchozími hodnotami packu

Stávající prompt u interacts pořád běží, když je nový typ `interacts` a je možný join nebo swap. Po potvrzení uživatele se náhrada metadat spustí na vztahu, který zbude.

## Plán implementace

1. Nahradit tělo `newRelationshipId` alokátorem slugu. Vzít id zdroje, id cíle a id typu. Nechat kontrolu unikátnosti proti hranám a `documentText`. Přidat `relationship-id.test.ts`.
2. Volat to z `onConnect` a z každé cesty vytvoření v dokumentech 02 a 03. Nevolat to z parseru, aby otevření nepřejmenovávalo.
3. Přidat `replaceTypeBoundMetadata` v `relationship-type.ts`, přenesené z CalmStudio. Pokrýt: výměnu markeru, odstranění klíčů unikátních pro staré výchozí hodnoty, odstranění klíčů vzhledu rovných staré vizuální výchozí hodnotě, zachování popisu a ostatních klíčů.
4. `onEdgeUpdate` pro `calmVariant` sestaví další dokument přes `editedDocument` / `changeDocument`, když změna varianty mění i metadata nebo containment. Čisté přepnutí connects/interacts na jedné čáře může zůstat na cestě dat hrany, pokud `joinEdgeMetadata` pak zapíše patch metadat ve stejném `emitChange`.
5. Přepnutí na typ containmentu použije `makeContainment`, aby se čára odstranila a uzel dostal rodiče. Přepnutí pryč z containmentu použije cestu unparent v `src/webview/transforms/canvas-edits.ts` a pak vytvoří novou čáru. Jeden krok undo.
6. Kontextové menu: pravý klik na čáru otevře stejný seznam voleb jako výběr. Znovu použít builder. Klik na pozadí menu nezavře; Escape a výběr ano. CalmStudio toto menu zavírá klikem na pozadí; Canvas by se měl řídit pravidlem dialogu v [indexu](README_cz.md), aby menu sedělo s ostatními novými dialogy.
7. Nepřejmenovávat při `modelUpdated`. Test otevře soubor s `xy-edge__a` a ověří, že se id po změně layoutu jiného uzlu nezměnilo.

### Okrajové případy

- Id zdroje nebo cíle obsahuje znaky mimo sadu slugu. Odstraní se. Unikátnost pořád platí.
- Slug koliduje s id uzlu. Platí přípona `-2`. `src/core/ids.ts` bere každé `unique-id` v souboru jako obsazené; do obsazené sady předat i id uzlů.
- Změna typu na stejný typ je no-op a undo se nepushne.
- Odmítnutí schema guard nechá předchozí typ a metadata na místě a ukáže `rejectedEdit`.

## Akceptační kritéria a testy

- Nová čára connects z `payments-api` do `ledger` má id `payments-api-connects-ledger`. Druhá má id `payments-api-connects-ledger-2`.
- Otevření souboru s `unique-id` `xy-edge__ab` to id nezmění.
- Změna typu connects z packu na jiný typ z packu odstraní starý marker, zapíše nový marker a nechá `description`.
- Uložené `line-color`, které bylo jen starou výchozí hodnotou packu, zmizí a nová barva packu se kreslí, aniž by se zapsala. Uložené `line-color`, které uživatel zvolil, zůstane.
- `protocol` na zapsaném vztahu `composed-of` chybí.
- Combine u interacts pořád sloučí čáry a přepojí toky.
- Testy v `relationship-type.test.ts`, `App.relationships.test.tsx` a `canvas-output-schema.test.ts`.

## Závislosti

Dokumenty 01 a 03. Dokument 02 by měl volat alokátor z tohoto dokumentu. Přepnutí containmentu znovu použije [07-containment-alt-drop_cz.md](07-containment-alt-drop_cz.md), pokud už je hotový; jinak znovu použije dnešní `makeContainment`.
