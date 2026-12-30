# Duplikace uzlu se vztahy

## Problém / motivace

CalmStudio zkopíruje uzel, když ho uživatel táhne s Ctrl nebo Cmd. Dialog se zeptá na název a jestli zkopírovat vztahy uvnitř aktuálního souboru. CALM Canvas zkopíruje jeden uzel přes schránku a přidělí nové id. Gesto tažení ani volbu vztahů nenabízí, takže zkopírovat uzel a jeho čáry znamená několik ručních kroků.

## Současné chování

### CalmStudio

Backlog V3. Oprava zamrznutí dialogu je pokrytá `calm-studio/apps/studio/src/tests/canvas/ctrlDuplicateFreeze.test.ts`.

| Položka | Umístění |
| --- | --- |
| Ctrl/Cmd+tažení vrátí originál a otevře dialog | `CalmCanvas.svelte` |
| Pole názvu a checkbox „duplicate relationships“ | `canvas/DuplicateNodeDialog.svelte` |
| Checkbox je ve výchozím stavu vypnutý a pamatuje se | klíč `sessionStorage` `calm-studio.duplicateRelationships` |
| Vztahy se kopírují jen uvnitř aktuálního souboru; druhý konec se neklonuje | `canvas/duplicateRelationships.ts` |
| Kopie dostane nové id | stejný helper |

### CALM Canvas

`pastedNode` v `src/webview/transforms/canvas-edits.ts` zkopíruje jeden vybraný uzel, přidělí nové id a posune ho. Paste je Ctrl+V nebo Cmd+V. Handler Ctrl+tažení není. Nová id vztahů budou následovat [04-relationship-identity-and-type-change_cz.md](04-relationship-identity-and-type-change_cz.md), až to přijde; do té doby používají `newRelationshipId`.

## Navrhované chování

Ctrl+tažení nebo Cmd+tažení uzlu:

- nechá originál tam, kde tažení začalo
- otevře dialog pro název kopie a checkbox **Duplicate relationships**
- checkbox je ve výchozím stavu vypnutý a poslední volbu si pamatuje v `sessionStorage` (`calm-canvas.duplicateRelationships`)
- OK umístí kopii na bod dropu s novým `unique-id` a zadaným názvem
- když je checkbox zapnutý, každý vztah v tomto dokumentu, který se dotýká originálu, se zkopíruje na nové id; druhý konec zůstane původní druhý konec; zkopírovaný vztah dostane nové id
- Cancel nechá dokument beze změny

Dialog se zavře na OK, Cancel nebo Escape. Klik na pozadí ho nezavře. Pole názvu zůstane editovatelné po celou dobu, kdy je dialog otevřený.

Paste ze schránky zůstane, jak je, a vztahy nekopíruje.

Vztahy v jiných souborech se nekopírují. Containment se počítá: když je originál dítě, kopie se stane členem stejného kontejneru; když je originál kontejner, jeho seznam členů se neklonuje, pokud ti členové nebyli součástí tažení (nejsou). Kopírování kontejneru nekopíruje jeho děti.

## Plán implementace

1. V `handleNodeDragStart`, když je nastavené `event.ctrlKey` nebo `event.metaKey`, zaznamenat startovní pozici a nastavit příznak. V `handleNodeDragStop` vrátit originální uzel zpátky a pak otevřít dialog. Pro dočasný přesun nevolat `emitChange`.
2. Funkce `src/webview/features/duplicate-node/feature.ts` vlastní `modal`. Handler tažení v `App.tsx` nastaví stav store `{ sourceId, position, defaultName }`, který funkce čte. Funkce nemůže nahradit `handleNodeDragStop`; jádrový handler detekuje modifikátor a předá to dál. Tu výjimku zdokumentovat v komentáři funkce, stejně jako `onConnect` zůstává v `App.tsx` kvůli dokumentu 02.
3. Převést `duplicateRelationships` do `src/webview/transforms/duplicate-node.ts`. Vrací další uzly a hrany. Id vztahů jdou přes `newRelationshipId`. Id uzlů jdou přes stávající helper id v `src/core/ids.ts`.
4. OK zavolá `setNodes` / `setEdges` a `emitChange(true)` jednou. Schema guard běží na tom zápisu. Odmítnutí nic nezavře a ukáže `rejectedEdit`; originál je pořád na startovní pozici.
5. Checkbox pamatovat v `sessionStorage`. Když storage vyhodí výjimku, výchozí hodnota zůstane vypnutá.

### Okrajové případy

- Ctrl+tažení při drillu jen pro čtení nic neudělá.
- Název je prázdný. OK je vypnuté. Id se pořád vygeneruje z názvu, až bude OK k dispozici; prázdný název se k alokátoru nikdy nedostane.
- Originál má referenci `detailed-architecture`. Kopie si ten href nechá. Uživatel duplikuje stub, ne druhý soubor.
- Ctrl+tažení, když je zároveň držený Alt. Alt vyhraje jen když Ctrl chybí. Když jsou držené oba, vyhraje duplikace a containment se nezmění. Zdokumentovat to, aby [07-containment-alt-drop_cz.md](07-containment-alt-drop_cz.md) a toto gesto neběžely obě.
- Dialog musí přijmout psaní hned (zamrznutí Studia). Dialog nepřestavovat na každý tick store plátna. Draft nechat ve vlastním stavu dialogu.

## Akceptační kritéria a testy

- Ctrl+tažení ukáže dialog a originální uzel je zpátky na startu. Cancel soubor nezmění.
- OK s vypnutým checkboxem přidá jeden uzel, žádné nové vztahy a nové id.
- OK se zapnutým checkboxem zkopíruje každý vztah v dokumentu a vzdálený uzel nechá na místě. Connects z `a` do `b`, duplikovaný z `a`, zapíše connects z `a-copy` do `b`.
- Druhá duplikace si pamatuje zaškrtnutý box.
- Paste pořád zkopíruje jeden uzel a žádné vztahy.
- Testy v `duplicate-node.test.ts` a render test dialogu, který napíše název a ověří, že pole text drží.

## Závislosti

Dokument 04 kvůli id vztahů. Duplikace může volat `newRelationshipId` před tou změnou. Dokument 07: Ctrl a Alt nesmí mutovat oba najednou.
