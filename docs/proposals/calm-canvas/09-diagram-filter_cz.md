# Filtr diagramu

## Problém / motivace

Na velké architektuře uživatel potřebuje vidět uzly vázané na výběr, nebo uzly, které sdílejí hodnotu metadat nebo typ, aniž by cokoli mazal. CalmStudio zbytek diagramu na session ztlumí. CALM Canvas umí hledat ve stromu modelu a přizpůsobit pohled shodě. Ostatní uzly netlumí.

## Současné chování

### CalmStudio

Backlog V5 a V6. Commit `6f867869b` přidal filtr. Režim platí jen pro session a do `.calmrj` se nezapisuje.

| Položka | Umístění |
| --- | --- |
| Režimy: vypnuto, sousedé zaostřeného uzlu, klíč a hodnota metadat, typ uzlu | `calm-studio/apps/studio/src/lib/filter/diagramFilter.ts` |
| Množina shod | `computeFogMatchSet`, `computeFocusNeighborMatch`, `computeMetadataMatch`, `computeNodeTypeMatch` |
| Neshody dostanou třídu `diagram-fogged` | `applyFogClasses`, `DiagramFilterBar.svelte` |

Klíče metadat pocházejí ze schémat v hlavičce dokumentu. Hodnoty a typy uzlů jsou ty, které na diagramu jsou, ne celý enum schématu.

### CALM Canvas

`ModelPane.tsx` filtruje strom podle textu a volá `fitView`. Nic nenastavuje opacity na neshodných uzlech. `transformCanvas` na funkci může uzly dekorovat, aniž by zapisoval CALM (`src/webview/features/types.ts`).

## Navrhované chování

Lišta filtru na plátně nabídne:

- **Off**
- **Neighbors** zaostřeného uzlu (vybraný uzel, nebo dva konce vybrané hrany)
- **Metadata**: výběr klíče a výběr hodnoty
- **Node type**: výběr typu

Shody zůstanou v plné opacity, včetně hran mezi dvěma shodami. Všechno ostatní dostane třídu `calm-fogged` (snížená opacity, žádná změna ukazatele vůči datům). Uživatel pořád může vybrat ztlumený uzel. Jeho výběr filtr nesmaže.

Filtr je stav session. Do souboru se nezapisuje, neundouje se a po zavření panelu se neobnoví. Reload stejného souboru ve stejném panelu ho nechá.

Klíče metadat jsou klíče přítomné na uzlech v otevřeném dokumentu, bez `_layout`, `_style`, `standard-node-style` a `building-block-style`. Hodnoty jsou odlišné primitivní hodnoty zvoleného klíče na tomto diagramu. Typy uzlů jsou odlišné hodnoty `node-type` na tomto diagramu. Když je načtené schéma, výběr klíče obsahuje i názvy vlastností schématu, které se aspoň jednou objeví; nepoužité klíče schématu nevypisuje.

Sousedé znamenají uzel, který s fokusem sdílí nakreslený vztah nebo containment vztah. Samotný fokus zůstane jasný. Když nic není vybrané, režim Neighbors ztlumí každý uzel a lišta řekne, ať se vybere uzel.

## Plán implementace

1. Funkce `src/webview/features/diagram-filter/feature.ts` s povrchem `overlay` pro lištu a `transformCanvas`, který přidá `calm-fogged` uzlům a hranám mimo množinu shod.
2. Režim a zvolený klíč, hodnotu a typ uložit ve vlastním stavu funkce nebo v `canvas-store` jako stav pohledu. Nepředávat je do `changeDocument`.
3. Převést `computeFogMatchSet` do `src/webview/features/diagram-filter/match.ts`. Containment se počítá jako vztah: dítě se shoduje se zaostřeným kontejnerem a kontejner se shoduje se zaostřeným dítětem.
4. CSS ve webview: `.calm-fogged { opacity: 0.2 }`. Vybrané ztlumené uzly zůstanou vybratelné (výběrový kroužek React Flow zůstane).
5. Žádná zpráva hostu.

### Okrajové případy

- Hodnota metadat, která je objekt nebo pole, se z výběru hodnot vynechá.
- Zvolená hodnota zmizí, protože uživatel upravil metadata. Filtr zůstane zapnutý a množina shod se vyprázdní; lišta chybějící hodnotu nechá viditelnou, aby uživatel mohl přepnout na Off.
- Vztahy options (dokument 03) počítají svá id uzlů jako sousedy, když ty hrany existují. Do té doby se počítají jen parsované vztahy.
- Drill jen pro čtení filtr použít může.

## Akceptační kritéria a testy

- Režim Neighbors s vybraným `api` nechá `api` a jeho napojené uzly jasné a ostatní ztlumí. Text dokumentu je identický.
- Režim Metadata `tier = 1` nechá jasné jen uzly, jejichž metadata tu dvojici obsahují.
- Režim typu uzlu `database` nechá jasné jen databáze.
- Off odstraní `calm-fogged` z každého uzlu.
- Undo po přesunu filtr nesmaže.
- Testy v `match.test.ts` pro každý režim, včetně containmentu a prázdného výběru.

## Závislosti

Žádné. Dokument 03 zviditelní sousedy options. Dokument 14 filtr na referenčních uzlech neblokuje.
